import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { isUniqueViolation } from '../../common/utils/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DESTINATION_DETAIL_INCLUDE,
  DESTINATION_SUMMARY_INCLUDE,
  DestinationDetailRow,
  NO_RATING,
  RatingSummary,
  toDestinationDetail,
  toDestinationSummary,
  toFee,
  toHighlightTip,
  toOpeningHour,
} from './destination.mapper';
import { CreateDestinationDto, ReplaceCategoriesDto } from './dto/create-destination.dto';
import { DestinationQueryDto, DestinationSort } from './dto/destination-query.dto';
import { CreateFeeDto, UpdateFeeDto } from './dto/fee.dto';
import { CreateHighlightTipDto } from './dto/highlight-tip.dto';
import { ReplaceOpeningHoursDto } from './dto/opening-hours.dto';
import { UpdateDestinationDto } from './dto/update-destination.dto';

const FEE_LABEL_TAKEN = 'This destination already has a fee with that label.';

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '');
}

@Injectable()
export class DestinationsService {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================== browse / detail

  async findAll(query: DestinationQueryDto): Promise<PaginatedResult<ReturnType<typeof toDestinationSummary>>> {
    const where = this.buildWhere(query);
    const { page, limit } = query;
    const skip = (page - 1) * limit;

    if (query.sort === DestinationSort.RATING_DESC) {
      // Prisma cannot order by an aggregate of a relation, and Caraga's catalogue is small,
      // so rank the matching ids in memory and load full rows only for the requested page.
      const matches = await this.prisma.destination.findMany({
        where,
        select: { destinationId: true, name: true },
      });
      const ratings = await this.ratingMap(matches.map((m) => m.destinationId));
      const ranked = matches.sort((a, b) => {
        const ra = ratings.get(a.destinationId) ?? NO_RATING;
        const rb = ratings.get(b.destinationId) ?? NO_RATING;
        return (
          (rb.avgRating ?? -1) - (ra.avgRating ?? -1) ||
          rb.reviewCount - ra.reviewCount ||
          a.name.localeCompare(b.name)
        );
      });

      const pageIds = ranked.slice(skip, skip + limit).map((m) => m.destinationId);
      const rows = await this.prisma.destination.findMany({
        where: { destinationId: { in: pageIds } },
        include: DESTINATION_SUMMARY_INCLUDE,
      });
      const byId = new Map(rows.map((r) => [r.destinationId, r]));
      const data = pageIds.flatMap((id) => {
        const row = byId.get(id);
        return row ? [toDestinationSummary(row, ratings.get(id) ?? NO_RATING)] : [];
      });
      return paginate(data, ranked.length, page, limit);
    }

    const orderBy: Prisma.DestinationOrderByWithRelationInput[] =
      query.sort === DestinationSort.NAME_ASC
        ? [{ name: 'asc' }, { destinationId: 'asc' }]
        : [{ createdAt: 'desc' }, { destinationId: 'desc' }];

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.destination.count({ where }),
      this.prisma.destination.findMany({ where, include: DESTINATION_SUMMARY_INCLUDE, orderBy, skip, take: limit }),
    ]);
    const ratings = await this.ratingMap(rows.map((r) => r.destinationId));
    const data = rows.map((r) => toDestinationSummary(r, ratings.get(r.destinationId) ?? NO_RATING));
    return paginate(data, total, page, limit);
  }

  /** Public lookup: slug first, then numeric destination_id as a fallback. Active destinations only. */
  async findOne(slugOrId: string) {
    let row: DestinationDetailRow | null = await this.prisma.destination.findFirst({
      where: { slug: slugOrId, status: 'active' },
      include: DESTINATION_DETAIL_INCLUDE,
    });
    if (!row && /^\d{1,9}$/.test(slugOrId)) {
      row = await this.prisma.destination.findFirst({
        where: { destinationId: Number(slugOrId), status: 'active' },
        include: DESTINATION_DETAIL_INCLUDE,
      });
    }
    if (!row) throw new NotFoundException('Destination not found.');

    const ratings = await this.ratingMap([row.destinationId]);
    return toDestinationDetail(row, ratings.get(row.destinationId) ?? NO_RATING);
  }

  // =========================================================== staff: core CRUD

  async create(dto: CreateDestinationDto) {
    await this.assertMunicipality(dto.municipalityId);
    const categoryIds = [...new Set(dto.categoryIds ?? [])];
    await this.assertCategories(categoryIds);
    this.assertUniqueFeeLabels(dto.fees ?? []);
    const slug = dto.slug ? await this.ensureSlugFree(dto.slug) : await this.generateUniqueSlug(dto.name);

    const id = await this.prisma.$transaction(async (tx) => {
      const destination = await tx.destination.create({
        data: {
          slug,
          municipalityId: dto.municipalityId,
          name: dto.name,
          summary: dto.summary,
          description: dto.description ?? dto.summary,
          bestTime: dto.bestTime,
          gettingThere: dto.gettingThere,
          imageUrl: dto.imageUrl,
          imageAlt: dto.imageAlt,
          capacity: dto.capacity,
          latitude: dto.latitude,
          longitude: dto.longitude,
        },
      });
      const destinationId = destination.destinationId;

      if (categoryIds.length > 0) {
        await tx.destinationCategory.createMany({
          data: categoryIds.map((categoryId) => ({ destinationId, categoryId })),
        });
      }
      if (dto.fees?.length) {
        await tx.fee.createMany({
          data: dto.fees.map((f) => ({ destinationId, label: f.label, amountPhp: f.amountPhp })),
        });
      }
      if (dto.openingHours?.length) {
        await tx.openingHour.createMany({
          data: dto.openingHours.map((h) => ({ destinationId, days: h.days, opensCloses: h.opensCloses })),
        });
      }
      if (dto.highlightTips?.length) {
        await tx.highlightTip.createMany({
          data: dto.highlightTips.map((t) => ({ destinationId, kind: t.kind, text: t.text })),
        });
      }
      return destinationId;
    });

    return this.getDetailById(id);
  }

  async update(id: number, dto: UpdateDestinationDto) {
    await this.assertExists(id);
    if (dto.municipalityId !== undefined) await this.assertMunicipality(dto.municipalityId);
    if (dto.slug !== undefined) {
      const taken = await this.prisma.destination.findFirst({
        where: { slug: dto.slug, NOT: { destinationId: id } },
        select: { destinationId: true },
      });
      if (taken) throw new ConflictException('Slug is already in use.');
    }

    try {
      await this.prisma.destination.update({ where: { destinationId: id }, data: { ...dto } });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Slug is already in use.');
      throw error;
    }
    return this.getDetailById(id);
  }

  /** Soft delete: status = 'inactive' (hidden from public lists and lookups). Idempotent. */
  async remove(id: number): Promise<void> {
    await this.assertExists(id);
    await this.prisma.destination.update({ where: { destinationId: id }, data: { status: 'inactive' } });
  }

  // =========================================================== categories

  async replaceCategories(id: number, dto: ReplaceCategoriesDto) {
    await this.assertExists(id);
    const categoryIds = [...new Set(dto.categoryIds)];
    await this.assertCategories(categoryIds);

    await this.prisma.$transaction([
      this.prisma.destinationCategory.deleteMany({ where: { destinationId: id } }),
      this.prisma.destinationCategory.createMany({
        data: categoryIds.map((categoryId) => ({ destinationId: id, categoryId })),
      }),
    ]);

    const rows = await this.prisma.destinationCategory.findMany({
      where: { destinationId: id },
      include: { category: true },
      orderBy: { category: { categoryName: 'asc' } },
    });
    return rows.map((r) => ({ id: r.category.categoryId, name: r.category.categoryName }));
  }

  // =========================================================== fees

  async listFees(destinationId: number) {
    await this.assertActive(destinationId);
    const rows = await this.prisma.fee.findMany({ where: { destinationId }, orderBy: { feeId: 'asc' } });
    return rows.map(toFee);
  }

  async createFee(destinationId: number, dto: CreateFeeDto) {
    await this.assertExists(destinationId);
    try {
      const row = await this.prisma.fee.create({
        data: { destinationId, label: dto.label, amountPhp: dto.amountPhp },
      });
      return toFee(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(FEE_LABEL_TAKEN);
      throw error;
    }
  }

  async updateFee(destinationId: number, feeId: number, dto: UpdateFeeDto) {
    await this.assertFeeBelongs(destinationId, feeId);
    try {
      const row = await this.prisma.fee.update({
        where: { feeId },
        data: { label: dto.label, amountPhp: dto.amountPhp },
      });
      return toFee(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(FEE_LABEL_TAKEN);
      throw error;
    }
  }

  async removeFee(destinationId: number, feeId: number): Promise<void> {
    await this.assertFeeBelongs(destinationId, feeId);
    await this.prisma.fee.delete({ where: { feeId } });
  }

  // =========================================================== opening hours

  async listHours(destinationId: number) {
    await this.assertActive(destinationId);
    const rows = await this.prisma.openingHour.findMany({ where: { destinationId }, orderBy: { hoursId: 'asc' } });
    return rows.map(toOpeningHour);
  }

  async replaceHours(destinationId: number, dto: ReplaceOpeningHoursDto) {
    await this.assertExists(destinationId);
    await this.prisma.$transaction([
      this.prisma.openingHour.deleteMany({ where: { destinationId } }),
      this.prisma.openingHour.createMany({
        data: dto.hours.map((h) => ({ destinationId, days: h.days, opensCloses: h.opensCloses })),
      }),
    ]);
    const rows = await this.prisma.openingHour.findMany({ where: { destinationId }, orderBy: { hoursId: 'asc' } });
    return rows.map(toOpeningHour);
  }

  // =========================================================== highlights & tips

  async listHighlights(destinationId: number) {
    await this.assertActive(destinationId);
    const rows = await this.prisma.highlightTip.findMany({ where: { destinationId }, orderBy: { tipId: 'asc' } });
    return rows.map(toHighlightTip);
  }

  async createHighlight(destinationId: number, dto: CreateHighlightTipDto) {
    await this.assertExists(destinationId);
    const row = await this.prisma.highlightTip.create({
      data: { destinationId, kind: dto.kind, text: dto.text },
    });
    return toHighlightTip(row);
  }

  async removeHighlight(destinationId: number, tipId: number): Promise<void> {
    await this.assertExists(destinationId);
    const { count } = await this.prisma.highlightTip.deleteMany({ where: { tipId, destinationId } });
    if (count === 0) throw new NotFoundException('Highlight or tip not found for this destination.');
  }

  // =========================================================== helpers

  private buildWhere(query: DestinationQueryDto): Prisma.DestinationWhereInput {
    const where: Prisma.DestinationWhereInput = { status: 'active' };

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { summary: { contains: query.q, mode: 'insensitive' } },
        { municipality: { municipalityName: { contains: query.q, mode: 'insensitive' } } },
      ];
    }
    if (query.provinceId !== undefined) where.municipality = { provinceId: query.provinceId };
    if (query.municipalityId !== undefined) where.municipalityId = query.municipalityId;
    if (query.categoryId !== undefined) where.categories = { some: { categoryId: query.categoryId } };
    if (query.isFree === true) where.fees = { none: { amountPhp: { gt: 0 } } };
    if (query.isFree === false) where.fees = { some: { amountPhp: { gt: 0 } } };

    return where;
  }

  /** avgRating (1 decimal) and reviewCount per destination, computed from reviews on demand. */
  private async ratingMap(ids: number[]): Promise<Map<number, RatingSummary>> {
    const map = new Map<number, RatingSummary>();
    if (ids.length === 0) return map;

    const groups = await this.prisma.review.groupBy({
      by: ['destinationId'],
      where: { destinationId: { in: ids } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    for (const g of groups) {
      if (g.destinationId === null) continue;
      map.set(g.destinationId, {
        avgRating: g._avg.rating === null ? null : Math.round(g._avg.rating * 10) / 10,
        reviewCount: g._count._all,
      });
    }
    return map;
  }

  private async getDetailById(id: number) {
    const row = await this.prisma.destination.findUnique({
      where: { destinationId: id },
      include: DESTINATION_DETAIL_INCLUDE,
    });
    if (!row) throw new NotFoundException('Destination not found.');
    const ratings = await this.ratingMap([id]);
    return toDestinationDetail(row, ratings.get(id) ?? NO_RATING);
  }

  /** Any status: staff can manage (and restore) soft-deleted destinations. */
  private async assertExists(id: number): Promise<void> {
    const found = await this.prisma.destination.findUnique({ where: { destinationId: id }, select: { destinationId: true } });
    if (!found) throw new NotFoundException('Destination not found.');
  }

  /** Public reads: inactive destinations behave as if they do not exist. */
  private async assertActive(id: number): Promise<void> {
    const found = await this.prisma.destination.findFirst({
      where: { destinationId: id, status: 'active' },
      select: { destinationId: true },
    });
    if (!found) throw new NotFoundException('Destination not found.');
  }

  private async assertFeeBelongs(destinationId: number, feeId: number): Promise<void> {
    const fee = await this.prisma.fee.findFirst({ where: { feeId, destinationId }, select: { feeId: true } });
    if (!fee) throw new NotFoundException('Fee not found for this destination.');
  }

  private async assertMunicipality(municipalityId: number): Promise<void> {
    const found = await this.prisma.municipality.findUnique({ where: { municipalityId }, select: { municipalityId: true } });
    if (!found) throw new BadRequestException('municipalityId does not match an existing municipality.');
  }

  private async assertCategories(categoryIds: number[]): Promise<void> {
    if (categoryIds.length === 0) return;
    const count = await this.prisma.category.count({ where: { categoryId: { in: categoryIds } } });
    if (count !== categoryIds.length) {
      throw new BadRequestException('One or more categoryIds do not match an existing category.');
    }
  }

  private assertUniqueFeeLabels(fees: CreateFeeDto[]): void {
    const labels = fees.map((f) => f.label);
    if (new Set(labels).size !== labels.length) {
      throw new BadRequestException('Fee labels must be unique within a destination.');
    }
  }

  private async ensureSlugFree(slug: string): Promise<string> {
    const taken = await this.prisma.destination.findUnique({ where: { slug }, select: { destinationId: true } });
    if (taken) throw new ConflictException('Slug is already in use.');
    return slug;
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = slugify(name);
    if (!base) throw new BadRequestException('Could not generate a slug from the name; provide a slug.');

    const existing = await this.prisma.destination.findMany({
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
