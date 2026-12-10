import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { isValidIsoDate, todayInManila, toDateOnly } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateInquiryDto } from './dto/create-inquiry.dto';
import { InquiryQueryDto } from './dto/inquiry-query.dto';
import { ReplyInquiryDto, ReplyStatus } from './dto/reply-inquiry.dto';
import {
  INQUIRY_INCLUDE,
  InquiryStatusLabel,
  fromPrismaStatus,
  toInquiryResponse,
  toPrismaStatus,
  toPrismaTopic,
} from './inquiry.mapper';

@Injectable()
export class InquiriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Guests (user = null/undefined) and logged-in users can both submit; a logged-in user's id is attached. */
  async create(user: AuthenticatedUser | null | undefined, dto: CreateInquiryDto) {
    if (dto.destinationId !== undefined) {
      const destination = await this.prisma.destination.findFirst({
        where: { destinationId: dto.destinationId, status: 'active' },
        select: { destinationId: true },
      });
      if (!destination) throw new NotFoundException('Destination not found.');
    }
    if (dto.visitDate !== undefined) {
      if (!isValidIsoDate(dto.visitDate)) throw new BadRequestException('visitDate must be a valid date (YYYY-MM-DD).');
      if (dto.visitDate < todayInManila()) throw new BadRequestException('visitDate must be today or a future date.');
    }

    const row = await this.prisma.inquiry.create({
      data: {
        userId: user?.userId ?? null,
        destinationId: dto.destinationId ?? null,
        name: dto.senderName,
        email: dto.senderEmail,
        topic: toPrismaTopic(dto.topic),
        visitDate: dto.visitDate ? toDateOnly(dto.visitDate) : null,
        message: dto.message,
      },
      include: INQUIRY_INCLUDE,
    });
    return toInquiryResponse(row, 'submitter');
  }

  /** Strict isolation: only inquiries linked to the caller's own account. */
  async findMine(userId: number) {
    const rows = await this.prisma.inquiry.findMany({
      where: { userId },
      include: INQUIRY_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { inquiryId: 'asc' }],
    });
    return rows.map((row) => toInquiryResponse(row, 'owner'));
  }

  async findAll(query: InquiryQueryDto): Promise<PaginatedResult<ReturnType<typeof toInquiryResponse>>> {
    const where: Prisma.InquiryWhereInput = {};
    if (query.status) where.status = toPrismaStatus(query.status);
    if (query.destinationId !== undefined) where.destinationId = query.destinationId;
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { email: { contains: query.q, mode: 'insensitive' } },
        { message: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.inquiry.count({ where }),
      this.prisma.inquiry.findMany({
        where,
        include: INQUIRY_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { inquiryId: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return paginate(rows.map((row) => toInquiryResponse(row, 'staff')), total, query.page, query.limit);
  }

  async findOne(id: string) {
    const row = await this.prisma.inquiry.findUnique({ where: { inquiryId: id }, include: INQUIRY_INCLUDE });
    if (!row) throw new NotFoundException('Inquiry not found.');
    return toInquiryResponse(row, 'staff');
  }

  async reply(staff: AuthenticatedUser, id: string, dto: ReplyInquiryDto, ipAddress?: string) {
    const existing = await this.prisma.inquiry.findUnique({ where: { inquiryId: id }, select: { status: true } });
    if (!existing) throw new NotFoundException('Inquiry not found.');
    if (fromPrismaStatus(existing.status) === InquiryStatusLabel.CLOSED) {
      throw new BadRequestException('This inquiry is already closed.');
    }

    const newStatus = dto.status === ReplyStatus.CLOSED ? InquiryStatusLabel.CLOSED : InquiryStatusLabel.ANSWERED;
    const row = await this.prisma.inquiry.update({
      where: { inquiryId: id },
      data: {
        response: dto.replyMessage,
        status: toPrismaStatus(newStatus),
        respondedAt: new Date(),
        respondedById: staff.userId,
      },
      include: INQUIRY_INCLUDE,
    });

    // Audit entry carries ids and the new status only (no message text or sender details)
    await this.audit.logAction({
      userId: staff.userId,
      action: 'INQUIRY_REPLY',
      entityType: 'inquiries',
      entityId: id,
      details: { status: newStatus },
      ipAddress,
    });

    return toInquiryResponse(row, 'staff');
  }
}
