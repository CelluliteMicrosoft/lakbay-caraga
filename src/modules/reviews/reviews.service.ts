import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { ROLE_NAMES } from '../../common/constants/app.constants';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { isUniqueViolation } from '../../common/utils/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewQueryDto } from './dto/review-query.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

const REVIEW_INCLUDE = {
  user: { select: { name: true } }, // display name only: never email or password hash
  destination: { select: { destinationId: true, slug: true, name: true } },
  tourPackage: { select: { tourPackageId: true, slug: true, name: true } },
} satisfies Prisma.ReviewInclude;

type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof REVIEW_INCLUDE }>;

function toReviewResponse(row: ReviewRow, viewerId?: number | null) {
  return {
    id: row.reviewId,
    rating: row.rating,
    comment: row.comment,
    reviewer: { name: row.user.name },
    target: row.destination
      ? { type: 'destination' as const, id: row.destination.destinationId, slug: row.destination.slug, name: row.destination.name }
      : row.tourPackage
        ? { type: 'tourPackage' as const, id: row.tourPackage.tourPackageId, slug: row.tourPackage.slug, name: row.tourPackage.name }
        : null,
    isMine: viewerId !== undefined && viewerId !== null && row.userId === viewerId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // =========================================================== list (public)

  async findAll(
    query: ReviewQueryDto,
    viewerId?: number | null,
  ): Promise<PaginatedResult<ReturnType<typeof toReviewResponse>>> {
    if (query.destinationId !== undefined && query.tourPackageId !== undefined) {
      throw new BadRequestException('Filter by destinationId or tourPackageId, not both.');
    }

    const where: Prisma.ReviewWhereInput = {};
    if (query.destinationId !== undefined) {
      await this.assertDestinationActive(query.destinationId);
      where.destinationId = query.destinationId;
    } else if (query.tourPackageId !== undefined) {
      await this.assertPackageActive(query.tourPackageId);
      where.tourPackageId = query.tourPackageId;
    } else {
      // No filter: recent reviews of anything that is still publicly visible
      where.OR = [{ destination: { status: 'active' } }, { tourPackage: { status: 'active' } }];
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        include: REVIEW_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { reviewId: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return paginate(rows.map((row) => toReviewResponse(row, viewerId)), total, query.page, query.limit);
  }

  // =========================================================== create / update / delete

  async create(user: AuthenticatedUser, dto: CreateReviewDto) {
    if ((dto.destinationId === undefined) === (dto.tourPackageId === undefined)) {
      throw new BadRequestException('Provide exactly one of destinationId or tourPackageId.');
    }
    const comment = dto.comment ? dto.comment : null;

    let data: Prisma.ReviewUncheckedCreateInput;
    let targetName: string;

    if (dto.destinationId !== undefined) {
      await this.assertDestinationActive(dto.destinationId);
      targetName = 'destination';
      data = { userId: user.userId, destinationId: dto.destinationId, rating: dto.rating, comment };
    } else {
      const tourPackageId = dto.tourPackageId as number;
      await this.assertPackageActive(tourPackageId);

      // Tour-level feedback is only for travelers who actually completed the tour
      const completed = await this.prisma.booking.findFirst({
        where: { userId: user.userId, tourPackageId, status: BookingStatus.Completed },
        orderBy: { visitDate: 'desc' },
        select: { bookingId: true },
      });
      if (!completed) {
        throw new ForbiddenException('You can review a tour package only after completing a booking for it.');
      }
      targetName = 'tour package';
      data = { userId: user.userId, tourPackageId, bookingId: completed.bookingId, rating: dto.rating, comment };
    }

    try {
      const row = await this.prisma.review.create({ data, include: REVIEW_INCLUDE });
      return toReviewResponse(row, user.userId);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(`You have already reviewed this ${targetName}.`);
      throw error;
    }
  }

  async update(user: AuthenticatedUser, id: number, dto: UpdateReviewDto) {
    const review = await this.prisma.review.findUnique({ where: { reviewId: id }, select: { userId: true } });
    if (!review) throw new NotFoundException('Review not found.');
    if (review.userId !== user.userId) throw new ForbiddenException('You can only edit your own review.');
    if (dto.rating === undefined && dto.comment === undefined) {
      throw new BadRequestException('Provide a rating and/or a comment to update.');
    }

    const row = await this.prisma.review.update({
      where: { reviewId: id },
      data: {
        rating: dto.rating,
        comment: dto.comment === undefined ? undefined : dto.comment === '' ? null : dto.comment,
      },
      include: REVIEW_INCLUDE,
    });
    return toReviewResponse(row, user.userId);
  }

  /** Owner may delete their own review; Staff / Admin may delete any (moderation, audited). */
  async remove(user: AuthenticatedUser, id: number, ipAddress?: string): Promise<void> {
    const review = await this.prisma.review.findUnique({
      where: { reviewId: id },
      select: { reviewId: true, userId: true, destinationId: true, tourPackageId: true, rating: true },
    });
    if (!review) throw new NotFoundException('Review not found.');

    const isOwner = review.userId === user.userId;
    const isStaff = user.role === ROLE_NAMES.ADMIN;
    if (!isOwner && !isStaff) throw new ForbiddenException('You can only delete your own review.');

    await this.prisma.review.delete({ where: { reviewId: id } });

    if (isStaff) {
      await this.audit.logAction({
        userId: user.userId,
        action: 'REVIEW_DELETE',
        entityType: 'reviews',
        entityId: id,
        details: {
          destinationId: review.destinationId,
          tourPackageId: review.tourPackageId,
          rating: review.rating,
          authorId: review.userId,
          moderation: !isOwner,
        },
        ipAddress,
      });
    }
  }

  // =========================================================== helpers

  private async assertDestinationActive(destinationId: number): Promise<void> {
    const found = await this.prisma.destination.findFirst({
      where: { destinationId, status: 'active' },
      select: { destinationId: true },
    });
    if (!found) throw new NotFoundException('Destination not found.');
  }

  private async assertPackageActive(tourPackageId: number): Promise<void> {
    const found = await this.prisma.tourPackage.findFirst({
      where: { tourPackageId, status: 'active' },
      select: { tourPackageId: true },
    });
    if (!found) throw new NotFoundException('Tour package not found.');
  }
}
