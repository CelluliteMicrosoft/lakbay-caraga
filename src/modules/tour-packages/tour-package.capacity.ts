import { Prisma, TourSchedule } from '@prisma/client';

export interface PackageCapacity {
  /** The scheduled departure on that date, if one exists */
  schedule: TourSchedule | null;
  maxCapacity: number;
  bookedGuests: number;
  remainingSlots: number;
}

/**
 * Capacity of a tour package on one date.
 *  - A scheduled departure on that date: its max_slots is the cap.
 *  - Otherwise (private Solo/Group date): the package's max_group_size is the cap.
 * Only Pending + Confirmed bookings of ANY type count (they all occupy seats on that day).
 * Pass a transaction client when calling inside a booking transaction.
 */
export async function computePackageCapacity(
  client: Prisma.TransactionClient,
  pkg: { tourPackageId: number; maxGroupSize: number },
  visitDate: Date,
): Promise<PackageCapacity> {
  const [schedule, booked] = await Promise.all([
    client.tourSchedule.findUnique({
      where: { tourPackageId_departureDate: { tourPackageId: pkg.tourPackageId, departureDate: visitDate } },
    }),
    client.booking.aggregate({
      _sum: { guests: true },
      where: { tourPackageId: pkg.tourPackageId, visitDate, status: { in: ['Pending', 'Confirmed'] } },
    }),
  ]);

  const maxCapacity = schedule ? schedule.maxSlots : pkg.maxGroupSize;
  const bookedGuests = booked._sum.guests ?? 0;
  return { schedule, maxCapacity, bookedGuests, remainingSlots: Math.max(0, maxCapacity - bookedGuests) };
}
