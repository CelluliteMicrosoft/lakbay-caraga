import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { formatDateOnly, isValidIsoDate, todayInManila, toDateOnly } from '../../common/utils/dates';
import { isUniqueViolation } from '../../common/utils/prisma-errors';
import { slugify } from '../../common/utils/slug';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTourPackageDto, PackageStopDto, ReplacePackageDestinationsDto } from './dto/create-tour-package.dto';
import { CreateTourScheduleDto } from './dto/create-tour-schedule.dto';
import { AvailabilityQueryDto, TourPackageQueryDto } from './dto/tour-package-query.dto';
import { UpdateTourPackageDto } from './dto/update-tour-package.dto';
import { computePackageCapacity } from './tour-package.capacity';
import {
  NO_RATING,
  PACKAGE_INCLUDE,
  PackageRow,
  RatingSummary,
  toPackageDetail,
  toPackageSummary,
  toPrismaTourType,
  toScheduleResponse,
} from './tour-package.mapper';

@Injectable()
export class TourPackagesService {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================== browse / detail

  async findAll(query: TourPackageQueryDto): Promise<PaginatedResult<ReturnType<typeof toPackageSummary>>> {
    const where: Prisma.TourPackageWhereInput = { status: 'active' };

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { summary: { contains: query.q, mode: 'insensitive' } },
        { slug: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.tourType) where.tourType = toPrismaTourType(query.tourType);
    // "Base price" = the per-person price without food
    if (query.maxBudget !== undefined) where.priceWithoutFood = { lte: query.maxBudget };
    if (query.provinceId !== undefined) {
      where.stops = { some: { destination: { municipality: { provinceId: query.provinceId } } } };
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.tourPackage.count({ where }),
      this.prisma.tourPackage.findMany({
        where,
        include: PACKAGE_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { tourPackageId: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    const ratings = await this.ratingMap(rows.map((r) => r.tourPackageId));
    const data = rows.map((r) => toPackageSummary(r, ratings.get(r.tourPackageId) ?? NO_RATING));
    return paginate(data, total, query.page, query.limit);
  }

  /** Public lookup: slug first, then numeric id. Active packages only. */
  async findOne(slugOrId: string) {
    let row: PackageRow | null = await this.prisma.tourPackage.findFirst({
      where: { slug: slugOrId, status: 'active' },
      include: PACKAGE_INCLUDE,
    });
    if (!row && /^\d{1,9}$/.test(slugOrId)) {
      row = await this.prisma.tourPackage.findFirst({
        where: { tourPackageId: Number(slugOrId), status: 'active' },
        include: PACKAGE_INCLUDE,
      });
    }
    if (!row) throw new NotFoundException('Tour package not found.');

    const ratings = await this.ratingMap([row.tourPackageId]);
    return toPackageDetail(row, ratings.get(row.tourPackageId) ?? NO_RATING);
  }

  async getAvailability(id: number, query: AvailabilityQueryDto) {
    if (!isValidIsoDate(query.visitDate)) throw new BadRequestException('visitDate must be a valid date (YYYY-MM-DD).');

    const pkg = await this.prisma.tourPackage.findFirst({
      where: { tourPackageId: id, status: 'active' },
      select: { tourPackageId: true, maxGroupSize: true },
    });
    if (!pkg) throw new NotFoundException('Tour package not found.');

    const capacity = await computePackageCapacity(this.prisma, pkg, toDateOnly(query.visitDate));
    const cancelled = capacity.schedule?.status === 'Cancelled';

    return {
      packageId: id,
      visitDate: query.visitDate,
      maxCapacity: capacity.maxCapacity,
      bookedGuests: capacity.bookedGuests,
      remainingSlots: capacity.remainingSlots,
      isAvailable: !cancelled && capacity.remainingSlots > 0,
      scheduleId: capacity.schedule?.scheduleId ?? null,
      openForJoiners: capacity.schedule ? capacity.schedule.openForJoiners && !cancelled : false,
    };
  }

  // =========================================================== schedules (departures)

  async listSchedules(packageId: number) {
    await this.assertActive(packageId);
    const schedules = await this.prisma.tourSchedule.findMany({
      where: { tourPackageId: packageId, departureDate: { gte: toDateOnly(todayInManila()) } },
      orderBy: { departureDate: 'asc' },
    });
    if (schedules.length === 0) return [];

    const booked = await this.prisma.booking.groupBy({
      by: ['visitDate'],
      where: {
        tourPackageId: packageId,
        status: { in: ['Pending', 'Confirmed'] },
        visitDate: { in: schedules.map((s) => s.departureDate) },
      },
      _sum: { guests: true },
    });
    const bookedByDate = new Map(booked.map((b) => [formatDateOnly(b.visitDate), b._sum.guests ?? 0]));
    return schedules.map((s) => toScheduleResponse(s, bookedByDate.get(formatDateOnly(s.departureDate)) ?? 0));
  }

  async createSchedule(packageId: number, dto: CreateTourScheduleDto) {
    await this.assertExists(packageId);
    if (!isValidIsoDate(dto.departureDate)) throw new BadRequestException('departureDate must be a valid date (YYYY-MM-DD).');
    if (dto.departureDate < todayInManila()) throw new BadRequestException('departureDate must be today or a future date.');

    try {
      const row = await this.prisma.tourSchedule.create({
        data: {
          tourPackageId: packageId,
          departureDate: toDateOnly(dto.departureDate),
          maxSlots: dto.maxSlots,
          openForJoiners: dto.openForJoiners,
        },
      });
      return toScheduleResponse(row, 0);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('This package already has a departure on that date.');
      throw error;
    }
  }

  // =========================================================== staff: CRUD

  async create(dto: CreateTourPackageDto) {
    this.assertGroupSizes(dto.minGroupSize ?? 1, dto.maxGroupSize);
    this.assertUniqueInclusions(dto.inclusions);
    await this.assertStops(dto.destinations);
    const slug = dto.slug ? await this.ensureSlugFree(dto.slug) : await this.generateUniqueSlug(dto.name);

    const id = await this.prisma.$transaction(async (tx) => {
      const pkg = await tx.tourPackage.create({
        data: {
          slug,
          name: dto.name,
          summary: dto.summary,
          description: dto.description ?? dto.summary,
          tourType: toPrismaTourType(dto.tourType),
          durationDays: dto.durationDays,
          priceWithFood: dto.priceWithFood,
          priceWithoutFood: dto.priceWithoutFood,
          minGroupSize: dto.minGroupSize,
          maxGroupSize: dto.maxGroupSize,
          cancellationCutoffHrs: dto.cancellationCutoffHours,
          downPaymentPercent: dto.downPaymentPercent,
          imageUrl: dto.imageUrl,
          imageAlt: dto.imageAlt,
        },
      });
      const tourPackageId = pkg.tourPackageId;

      await tx.packageDestination.createMany({
        data: dto.destinations.map((stop, index) => ({
          tourPackageId,
          destinationId: stop.destinationId,
          stopOrder: index + 1,
          dayNumber: stop.dayNumber ?? 1,
        })),
      });
      if (dto.inclusions?.length) {
        await tx.packageInclusion.createMany({
          data: dto.inclusions.map((i) => ({
            tourPackageId,
            item: i.item,
            isIncluded: i.isIncluded ?? true,
            notes: i.notes,
          })),
        });
      }
      return tourPackageId;
    });

    return this.getDetailById(id);
  }

  async update(id: number, dto: UpdateTourPackageDto) {
    const existing = await this.prisma.tourPackage.findUnique({ where: { tourPackageId: id } });
    if (!existing) throw new NotFoundException('Tour package not found.');

    this.assertGroupSizes(dto.minGroupSize ?? existing.minGroupSize, dto.maxGroupSize ?? existing.maxGroupSize);
    this.assertUniqueInclusions(dto.inclusions);
    if (dto.slug !== undefined) {
      const taken = await this.prisma.tourPackage.findFirst({
        where: { slug: dto.slug, NOT: { tourPackageId: id } },
        select: { tourPackageId: true },
      });
      if (taken) throw new ConflictException('Slug is already in use.');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tourPackage.update({
          where: { tourPackageId: id },
          data: {
            slug: dto.slug,
            name: dto.name,
            summary: dto.summary,
            description: dto.description,
            tourType: dto.tourType ? toPrismaTourType(dto.tourType) : undefined,
            durationDays: dto.durationDays,
            priceWithFood: dto.priceWithFood,
            priceWithoutFood: dto.priceWithoutFood,
            minGroupSize: dto.minGroupSize,
            maxGroupSize: dto.maxGroupSize,
            cancellationCutoffHrs: dto.cancellationCutoffHours,
            downPaymentPercent: dto.downPaymentPercent,
            imageUrl: dto.imageUrl,
            imageAlt: dto.imageAlt,
            status: dto.status,
          },
        });

        if (dto.inclusions !== undefined) {
          await tx.packageInclusion.deleteMany({ where: { tourPackageId: id } });
          await tx.packageInclusion.createMany({
            data: dto.inclusions.map((i) => ({
              tourPackageId: id,
              item: i.item,
              isIncluded: i.isIncluded ?? true,
              notes: i.notes,
            })),
          });
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Slug is already in use.');
      throw error;
    }
    return this.getDetailById(id);
  }

  async replaceDestinations(id: number, dto: ReplacePackageDestinationsDto) {
    await this.assertExists(id);
    await this.assertStops(dto.destinations);

    await this.prisma.$transaction([
      this.prisma.packageDestination.deleteMany({ where: { tourPackageId: id } }),
      this.prisma.packageDestination.createMany({
        data: dto.destinations.map((stop, index) => ({
          tourPackageId: id,
          destinationId: stop.destinationId,
          stopOrder: index + 1,
          dayNumber: stop.dayNumber ?? 1,
        })),
      }),
    ]);
    return this.getDetailById(id);
  }

  /** Soft delete: status = 'inactive'. Existing bookings keep their package reference. */
  async remove(id: number): Promise<void> {
    await this.assertExists(id);
    await this.prisma.tourPackage.update({ where: { tourPackageId: id }, data: { status: 'inactive' } });
  }

  // =========================================================== helpers

  private async getDetailById(id: number) {
    const row = await this.prisma.tourPackage.findUnique({ where: { tourPackageId: id }, include: PACKAGE_INCLUDE });
    if (!row) throw new NotFoundException('Tour package not found.');
    const ratings = await this.ratingMap([id]);
    return toPackageDetail(row, ratings.get(id) ?? NO_RATING);
  }

  private async ratingMap(ids: number[]): Promise<Map<number, RatingSummary>> {
    const map = new Map<number, RatingSummary>();
    if (ids.length === 0) return map;

    const groups = await this.prisma.review.groupBy({
      by: ['tourPackageId'],
      where: { tourPackageId: { in: ids } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    for (const g of groups) {
      if (g.tourPackageId === null) continue;
      map.set(g.tourPackageId, {
        avgRating: g._avg.rating === null ? null : Math.round(g._avg.rating * 10) / 10,
        reviewCount: g._count._all,
      });
    }
    return map;
  }

  private async assertExists(id: number): Promise<void> {
    const found = await this.prisma.tourPackage.findUnique({ where: { tourPackageId: id }, select: { tourPackageId: true } });
    if (!found) throw new NotFoundException('Tour package not found.');
  }

  private async assertActive(id: number): Promise<void> {
    const found = await this.prisma.tourPackage.findFirst({
      where: { tourPackageId: id, status: 'active' },
      select: { tourPackageId: true },
    });
    if (!found) throw new NotFoundException('Tour package not found.');
  }

  private assertGroupSizes(min: number, max: number): void {
    if (max < min) throw new BadRequestException('maxGroupSize must be greater than or equal to minGroupSize.');
  }

  private assertUniqueInclusions(inclusions?: { item: string }[]): void {
    if (!inclusions) return;
    const items = inclusions.map((i) => i.item.toLowerCase());
    if (new Set(items).size !== items.length) {
      throw new BadRequestException('Inclusion items must be unique within a package.');
    }
  }

  /** Every stop must be a distinct, active destination. */
  private async assertStops(stops: PackageStopDto[]): Promise<void> {
    const ids = stops.map((s) => s.destinationId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('A destination can appear only once in a package itinerary.');
    }
    const count = await this.prisma.destination.count({ where: { destinationId: { in: ids }, status: 'active' } });
    if (count !== ids.length) {
      throw new BadRequestException('Every destination in the itinerary must exist and be active.');
    }
  }

  private async ensureSlugFree(slug: string): Promise<string> {
    const taken = await this.prisma.tourPackage.findUnique({ where: { slug }, select: { tourPackageId: true } });
    if (taken) throw new ConflictException('Slug is already in use.');
    return slug;
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = slugify(name);
    if (!base) throw new BadRequestException('Could not generate a slug from the name; provide a slug.');

    const existing = await this.prisma.tourPackage.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    const used = new Set(existing.map((e) => e.slug));
    if (!used.has(base)) return base;

    let suffix = 2;
    while (used.has(`${base}-${suffix}`)) suffix++;
    return `${base}-${suffix}`;
  }
}
