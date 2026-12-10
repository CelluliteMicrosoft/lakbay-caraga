import { Fee, HighlightTip, OpeningHour, Prisma } from '@prisma/client';

export interface RatingSummary {
  /** Average star rating rounded to 1 decimal, or null when there are no reviews */
  avgRating: number | null;
  reviewCount: number;
}

export const NO_RATING: RatingSummary = { avgRating: null, reviewCount: 0 };

/** 3NF location chain + categories (shared by the destination list and favorites). */
export const DESTINATION_SUMMARY_INCLUDE = {
  municipality: { include: { province: true } },
  categories: { include: { category: true } },
} satisfies Prisma.DestinationInclude;

export const DESTINATION_DETAIL_INCLUDE = {
  ...DESTINATION_SUMMARY_INCLUDE,
  fees: { orderBy: { feeId: 'asc' } },
  openingHours: { orderBy: { hoursId: 'asc' } },
  tips: { orderBy: { tipId: 'asc' } },
} satisfies Prisma.DestinationInclude;

export type DestinationSummaryRow = Prisma.DestinationGetPayload<{ include: typeof DESTINATION_SUMMARY_INCLUDE }>;
export type DestinationDetailRow = Prisma.DestinationGetPayload<{ include: typeof DESTINATION_DETAIL_INCLUDE }>;

export function toFee(row: Fee) {
  return { id: row.feeId, label: row.label, amountPhp: Number(row.amountPhp) };
}

export function toOpeningHour(row: OpeningHour) {
  return { id: row.hoursId, days: row.days, opensCloses: row.opensCloses };
}

export function toHighlightTip(row: HighlightTip) {
  return { id: row.tipId, kind: row.kind, text: row.text };
}

export function toDestinationSummary(row: DestinationSummaryRow, rating?: RatingSummary) {
  return {
    id: row.destinationId,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    imageUrl: row.imageUrl,
    imageAlt: row.imageAlt,
    capacity: row.capacity,
    municipalityId: row.municipalityId,
    municipality: row.municipality.municipalityName,
    provinceId: row.municipality.provinceId,
    province: row.municipality.province.provinceName,
    categories: row.categories.map((c) => ({ id: c.category.categoryId, name: c.category.categoryName })),
    ...(rating ?? {}),
  };
}

export function toDestinationDetail(row: DestinationDetailRow, rating: RatingSummary) {
  return {
    ...toDestinationSummary(row, rating),
    description: row.description,
    bestTime: row.bestTime,
    gettingThere: row.gettingThere,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    fees: row.fees.map(toFee),
    openingHours: row.openingHours.map(toOpeningHour),
    highlightTips: row.tips.map(toHighlightTip),
  };
}
