import { Prisma, TourType } from '@prisma/client';
import { formatDateOnly } from '../../common/utils/dates';

/** Public tour-type labels. The database enum keys are LandTour / IslandHopping / Combined. */
export enum TourTypeLabel {
  LAND_TOUR = 'Land Tour',
  ISLAND_HOPPING = 'Island Hopping',
  COMBINED = 'Combined',
}

const TO_PRISMA: Record<TourTypeLabel, TourType> = {
  [TourTypeLabel.LAND_TOUR]: TourType.LandTour,
  [TourTypeLabel.ISLAND_HOPPING]: TourType.IslandHopping,
  [TourTypeLabel.COMBINED]: TourType.Combined,
};

const FROM_PRISMA: Record<TourType, TourTypeLabel> = {
  [TourType.LandTour]: TourTypeLabel.LAND_TOUR,
  [TourType.IslandHopping]: TourTypeLabel.ISLAND_HOPPING,
  [TourType.Combined]: TourTypeLabel.COMBINED,
};

export const toPrismaTourType = (label: TourTypeLabel): TourType => TO_PRISMA[label];
export const fromPrismaTourType = (type: TourType): TourTypeLabel => FROM_PRISMA[type];

export interface RatingSummary {
  avgRating: number | null;
  reviewCount: number;
}
export const NO_RATING: RatingSummary = { avgRating: null, reviewCount: 0 };

export const PACKAGE_INCLUDE = {
  stops: {
    orderBy: { stopOrder: 'asc' },
    include: { destination: { include: { municipality: { include: { province: true } } } } },
  },
  inclusions: { orderBy: { inclusionId: 'asc' } },
} satisfies Prisma.TourPackageInclude;

export type PackageRow = Prisma.TourPackageGetPayload<{ include: typeof PACKAGE_INCLUDE }>;

export function toPackageSummary(row: PackageRow, rating: RatingSummary) {
  const percent = row.downPaymentPercent;
  const downPaymentOf = (price: Prisma.Decimal) => Number(price.mul(percent).div(100).toDecimalPlaces(2));

  return {
    id: row.tourPackageId,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    tourType: fromPrismaTourType(row.tourType),
    durationDays: row.durationDays,
    imageUrl: row.imageUrl,
    imageAlt: row.imageAlt,
    minGroupSize: row.minGroupSize,
    maxGroupSize: row.maxGroupSize,
    cancellationCutoffHours: row.cancellationCutoffHrs,
    pricing: {
      currency: 'PHP',
      perPerson: true,
      basePrice: Number(row.priceWithoutFood),
      foodIncludedPrice: Number(row.priceWithFood),
    },
    downPayment: {
      percent: Number(percent),
      perPersonBase: downPaymentOf(row.priceWithoutFood),
      perPersonFoodIncluded: downPaymentOf(row.priceWithFood),
    },
    stops: row.stops.map((stop) => ({
      order: stop.stopOrder,
      dayNumber: stop.dayNumber,
      destination: {
        id: stop.destination.destinationId,
        slug: stop.destination.slug,
        name: stop.destination.name,
        imageUrl: stop.destination.imageUrl,
        imageAlt: stop.destination.imageAlt,
        municipality: stop.destination.municipality.municipalityName,
        province: stop.destination.municipality.province.provinceName,
      },
    })),
    inclusions: row.inclusions.map((i) => ({
      id: i.inclusionId,
      item: i.item,
      isIncluded: i.isIncluded,
      notes: i.notes,
    })),
    ...rating,
  };
}

export function toPackageDetail(row: PackageRow, rating: RatingSummary) {
  return {
    ...toPackageSummary(row, rating),
    description: row.description,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toScheduleResponse(
  schedule: { scheduleId: number; tourPackageId: number; departureDate: Date; maxSlots: number; openForJoiners: boolean; status: string },
  bookedGuests: number,
) {
  return {
    id: schedule.scheduleId,
    packageId: schedule.tourPackageId,
    departureDate: formatDateOnly(schedule.departureDate),
    maxSlots: schedule.maxSlots,
    openForJoiners: schedule.openForJoiners,
    status: schedule.status,
    bookedGuests,
    remainingSlots: Math.max(0, schedule.maxSlots - bookedGuests),
  };
}
