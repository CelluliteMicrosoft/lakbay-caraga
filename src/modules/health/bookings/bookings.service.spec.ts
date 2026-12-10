import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingCategory, BookingStatus, Prisma } from '@prisma/client';
import { ROLE_NAMES } from '../../../common/constants/app.constants';
import { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../../../prisma/prisma.service';
import { BookingsService } from '../../bookings/bookings.service';

const NOW = new Date('2026-12-09T02:00:00.000Z'); // 10:00 in Manila
const VISIT_DATE = '2027-01-23';
// Tour starts 06:00 Manila on VISIT_DATE (= 2027-01-22T22:00Z); the package cutoff is 72 h before that
const DEADLINE = new Date('2027-01-19T22:00:00.000Z');
const BOOKING_ID = '3f1c2d9e-6b1a-4c55-9f0e-8a7d5c2b1e44';

const CAPACITY_ERROR = 'Remaining daily capacity exceeded for this date';
const LATE_CANCELLATION_ERROR = 'Cancellation cutoff has passed; late cancellations are no longer permitted';

// Fake only Date; leave timers/microtasks real so async code behaves normally
const KEEP_REAL = [
  'nextTick',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
  'queueMicrotask',
  'performance',
  'hrtime',
] as const;

const tourist: AuthenticatedUser = { userId: 1, role: ROLE_NAMES.USER };
const otherTourist: AuthenticatedUser = { userId: 2, role: ROLE_NAMES.USER };
const staff: AuthenticatedUser = { userId: 9, role: ROLE_NAMES.ADMIN };

const pkg = {
  tourPackageId: 1,
  status: 'active',
  priceWithFood: new Prisma.Decimal('3200'),
  priceWithoutFood: new Prisma.Decimal('2400'),
  downPaymentPercent: new Prisma.Decimal('30'),
  minGroupSize: 4,
  maxGroupSize: 12,
  cancellationCutoffHrs: 72,
};

const schedule = (overrides: Record<string, unknown> = {}) => ({
  scheduleId: 7,
  tourPackageId: 1,
  departureDate: new Date(`${VISIT_DATE}T00:00:00.000Z`),
  maxSlots: 12,
  openForJoiners: true,
  status: 'Open',
  ...overrides,
});

const bookingRow = (overrides: Record<string, unknown> = {}) => ({
  bookingId: BOOKING_ID,
  userId: 1,
  tourPackageId: 1,
  destinationId: null,
  tourScheduleId: 7,
  bookingCategory: 'Joiner',
  visitDate: new Date(`${VISIT_DATE}T00:00:00.000Z`),
  guests: 3,
  includeFood: true,
  allergies: 'Shrimp / Seafood',
  status: 'Pending',
  totalAmount: new Prisma.Decimal('9600'),
  downPaymentAmount: new Prisma.Decimal('2880'),
  downPaymentPaid: false,
  downPaymentPaidAt: null,
  isWalkIn: false,
  walkInName: null,
  walkInContact: null,
  verificationStatus: 'Pending',
  verifiedById: null,
  verifiedAt: null,
  cancellationDeadline: DEADLINE,
  cancelledAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  tourPackage: { tourPackageId: 1, slug: 'surigao-del-sur-land-loop', name: 'Surigao del Sur Loop', tourType: 'LandTour' },
  destination: null,
  ...overrides,
});

describe('BookingsService', () => {
  let service: BookingsService;
  let tx: ReturnType<typeof makeTx>;
  const prisma = { $transaction: jest.fn(), booking: { findUnique: jest.fn(), count: jest.fn(), findMany: jest.fn() } };

  /** A fake transaction client. `booked` = guests already holding seats on that date. */
  function makeTx(opts: { schedule?: ReturnType<typeof schedule> | null; booked?: number } = {}) {
    const sched = opts.schedule === undefined ? schedule() : opts.schedule;
    return {
      $queryRaw: jest.fn().mockResolvedValue([]), // the SELECT ... FOR UPDATE row lock
      tourPackage: {
        findFirst: jest.fn().mockResolvedValue(pkg),
        findUnique: jest.fn().mockResolvedValue({ tourPackageId: 1, maxGroupSize: 12 }),
      },
      destination: { findFirst: jest.fn().mockResolvedValue({ destinationId: 2, capacity: 50 }) },
      tourSchedule: { findUnique: jest.fn().mockResolvedValue(sched), update: jest.fn().mockResolvedValue({}) },
      booking: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { guests: opts.booked ?? 0 } }),
        create: jest.fn().mockResolvedValue({ bookingId: BOOKING_ID }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
  }

  function useTx(opts?: Parameters<typeof makeTx>[0]) {
    tx = makeTx(opts);
    prisma.$transaction.mockImplementation(async (arg: unknown) =>
      typeof arg === 'function' ? (arg as (client: typeof tx) => unknown)(tx) : Promise.all(arg as Promise<unknown>[]),
    );
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: [...KEEP_REAL] });
    prisma.$transaction.mockReset();
    prisma.booking.findUnique.mockReset().mockResolvedValue(bookingRow());
    prisma.booking.count.mockReset();
    prisma.booking.findMany.mockReset();
    service = new BookingsService(prisma as unknown as PrismaService);
    useTx();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const packageDto = (bookingType: BookingCategory, guests: number, includeFood: boolean) => ({
    tourPackageId: 1,
    bookingType,
    visitDate: VISIT_DATE,
    guests,
    includeFood,
  });

  // ------------------------------------------------------------------ pricing

  describe('pricing and down payment (package 3200 with food / 2400 without, 30% down payment)', () => {
    const cases: Array<[BookingCategory, number, boolean, number, number]> = [
      // type, guests, includeFood, expected total, expected down payment
      [BookingCategory.Solo, 1, true, 3200, 960],
      [BookingCategory.Solo, 1, false, 2400, 720],
      [BookingCategory.Group, 4, true, 12800, 3840],
      [BookingCategory.Group, 4, false, 9600, 2880],
      [BookingCategory.Joiner, 3, true, 9600, 2880],
      [BookingCategory.Joiner, 3, false, 7200, 2160],
    ];

    it.each(cases)('%s x%i guest(s), includeFood=%s -> total %i, down payment %i', async (type, guests, food, total, down) => {
      await service.create(tourist, packageDto(type, guests, food));

      const data = tx.booking.create.mock.calls[0][0].data;
      expect(Number(data.totalAmount)).toBe(total);
      expect(Number(data.downPaymentAmount)).toBe(down);
      expect(data.bookingCategory).toBe(type);
      expect(data.includeFood).toBe(food);
      expect(data.downPaymentPaid).toBe(false); // online bookings start unpaid
      expect(data.status).toBe(BookingStatus.Pending);
      expect(data.userId).toBe(tourist.userId);
      if (type === BookingCategory.Joiner) expect(data.tourScheduleId).toBe(7);
    });

    it('computes the cancellation deadline from the package cutoff and the 06:00 Manila tour start', async () => {
      await service.create(tourist, packageDto(BookingCategory.Joiner, 3, true));
      expect(tx.booking.create.mock.calls[0][0].data.cancellationDeadline).toEqual(DEADLINE);
    });

    it('returns the pricing breakdown, down payment, deadline, and Pending status', async () => {
      const result = await service.create(tourist, { ...packageDto(BookingCategory.Joiner, 3, true), allergies: 'Shrimp / Seafood' });

      expect(result.id).toBe(BOOKING_ID);
      expect(result.status).toBe(BookingStatus.Pending);
      expect(result.pricing).toMatchObject({
        currency: 'PHP',
        unitPrice: 3200,
        totalAmount: 9600,
        downPaymentAmount: 2880,
        downPaymentPaid: false,
        balanceDue: 9600,
      });
      expect(result.cancellationDeadline).toEqual(DEADLINE);
      expect(result.allergies).toBe('Shrimp / Seafood');
    });

    it('rejects a Solo booking for more than 1 guest and a Group below the minimum size', async () => {
      await expect(service.create(tourist, packageDto(BookingCategory.Solo, 2, false))).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.create(tourist, packageDto(BookingCategory.Group, 3, false))).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.booking.create).not.toHaveBeenCalled();
    });

    it('rejects a visit date in the past', async () => {
      await expect(
        service.create(tourist, { ...packageDto(BookingCategory.Solo, 1, false), visitDate: '2026-12-08' }),
      ).rejects.toThrow('visitDate must be today or a future date.');
    });
  });

  // ------------------------------------------------------------------ capacity

  describe('capacity enforcement inside $transaction', () => {
    it('locks the package row and rejects when bookedGuests + requested > capacity', async () => {
      useTx({ booked: 10 }); // 12 seats, 10 taken, 3 requested

      const attempt = service.create(tourist, packageDto(BookingCategory.Joiner, 3, true));
      await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
      await expect(attempt).rejects.toThrow(CAPACITY_ERROR);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.$queryRaw).toHaveBeenCalledTimes(1); // SELECT ... FOR UPDATE prevents the overbooking race
      expect(tx.booking.create).not.toHaveBeenCalled();
    });

    it('allows a booking that fills the departure exactly', async () => {
      useTx({ booked: 9 }); // 12 seats, 9 taken, 3 requested -> exactly full

      await expect(service.create(tourist, packageDto(BookingCategory.Joiner, 3, false))).resolves.toBeDefined();
      expect(tx.booking.create).toHaveBeenCalledTimes(1);
    });

    it('marks the scheduled departure Full once it has no seats left', async () => {
      useTx();
      // 1st aggregate (capacity check): 9 of 12 taken -> 3 seats free. 2nd (after the insert): 12 of 12.
      tx.booking.aggregate.mockResolvedValueOnce({ _sum: { guests: 9 } }).mockResolvedValue({ _sum: { guests: 12 } });

      await service.create(tourist, packageDto(BookingCategory.Joiner, 3, false));
      expect(tx.tourSchedule.update).toHaveBeenCalledWith({ where: { scheduleId: 7 }, data: { status: 'Full' } });
    });

    it('uses max group size as the cap on dates with no scheduled departure', async () => {
      useTx({ schedule: null, booked: 10 }); // cap 12, 10 taken, group of 4 requested

      await expect(service.create(tourist, packageDto(BookingCategory.Group, 4, false))).rejects.toThrow(CAPACITY_ERROR);
      expect(tx.booking.create).not.toHaveBeenCalled();
    });

    it('rejects a Joiner booking when there is no open scheduled departure', async () => {
      useTx({ schedule: null });
      await expect(service.create(tourist, packageDto(BookingCategory.Joiner, 2, false))).rejects.toThrow(
        'There is no open scheduled group departure for joiners on this date.',
      );

      useTx({ schedule: schedule({ openForJoiners: false }) });
      await expect(service.create(tourist, packageDto(BookingCategory.Joiner, 2, false))).rejects.toBeInstanceOf(BadRequestException);
    });

    it('applies the same atomic check to standalone destination bookings', async () => {
      useTx({ booked: 48 }); // destination capacity 50, 48 taken, 3 requested

      const attempt = service.create(tourist, {
        destinationId: 2,
        bookingType: BookingCategory.Group,
        visitDate: VISIT_DATE,
        guests: 3,
      });
      await expect(attempt).rejects.toThrow(CAPACITY_ERROR);
      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
      expect(tx.booking.create).not.toHaveBeenCalled();
    });

    it('rejects when neither or both targets are supplied', async () => {
      await expect(
        service.create(tourist, { bookingType: BookingCategory.Solo, visitDate: VISIT_DATE, guests: 1 }),
      ).rejects.toThrow('Provide exactly one of tourPackageId or destinationId.');
      await expect(
        service.create(tourist, { tourPackageId: 1, destinationId: 2, bookingType: BookingCategory.Solo, visitDate: VISIT_DATE, guests: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ------------------------------------------------------------------ ownership

  describe('strict customer ownership', () => {
    it('forbids a Registered User from viewing another user\'s booking', async () => {
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ userId: 1 }));

      await expect(service.findOne(otherTourist, BOOKING_ID)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('lets the owner and Staff / Admin view it', async () => {
      await expect(service.findOne(tourist, BOOKING_ID)).resolves.toMatchObject({ id: BOOKING_ID });
      await expect(service.findOne(staff, BOOKING_ID)).resolves.toMatchObject({ id: BOOKING_ID });
    });

    it('forbids a Registered User from cancelling another user\'s booking', async () => {
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ userId: 1 }));

      await expect(
        service.updateStatus(otherTourist, BOOKING_ID, { status: BookingStatus.Cancelled }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('lets owners only cancel (never confirm or change payment status)', async () => {
      await expect(
        service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Confirmed }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.updateStatus(tourist, BOOKING_ID, { downPaymentPaid: true }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('forces user_id = caller on the booking list for Registered Users but not for staff', async () => {
      prisma.booking.count.mockResolvedValue(0);
      prisma.booking.findMany.mockResolvedValue([]);
      const query = { page: 1, limit: 10 };

      await service.findAll(tourist, query);
      expect(prisma.booking.findMany.mock.calls[0][0].where).toMatchObject({ userId: tourist.userId });

      prisma.booking.findMany.mockClear();
      await service.findAll(staff, query);
      expect(prisma.booking.findMany.mock.calls[0][0].where).not.toHaveProperty('userId');
    });
  });

  // ------------------------------------------------------------------ cancellation cutoff

  describe('cancellation cutoff', () => {
    it('allows the owner to cancel before the cancellationDeadline', async () => {
      await expect(service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Cancelled })).resolves.toBeDefined();

      const call = tx.booking.updateMany.mock.calls[0][0];
      expect(call.where).toEqual({ bookingId: BOOKING_ID, status: BookingStatus.Pending });
      expect(call.data.status).toBe(BookingStatus.Cancelled);
      expect(call.data.cancelledAt).toBeInstanceOf(Date);
    });

    it('throws BadRequestException once the deadline has passed', async () => {
      jest.setSystemTime(new Date('2027-01-20T00:00:00.000Z')); // 2 h after the cutoff

      const attempt = service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Cancelled });
      await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
      await expect(attempt).rejects.toThrow(LATE_CANCELLATION_ERROR);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('treats the exact deadline instant as too late (allowed only while now < deadline)', async () => {
      jest.setSystemTime(DEADLINE);
      await expect(
        service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Cancelled }),
      ).rejects.toThrow(LATE_CANCELLATION_ERROR);

      jest.setSystemTime(new Date(DEADLINE.getTime() - 1));
      await expect(
        service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Cancelled }),
      ).resolves.toBeDefined();
    });

    it('does not apply the cutoff to Staff / Admin', async () => {
      jest.setSystemTime(new Date('2027-01-21T00:00:00.000Z'));

      await expect(service.updateStatus(staff, BOOKING_ID, { status: BookingStatus.Cancelled })).resolves.toBeDefined();
    });

    it('rejects cancelling a booking that is already cancelled or completed', async () => {
      prisma.booking.findUnique.mockResolvedValue(bookingRow({ status: 'Cancelled' }));
      await expect(service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Cancelled })).rejects.toThrow(
        'This booking is already cancelled.',
      );

      prisma.booking.findUnique.mockResolvedValue(bookingRow({ status: 'Completed' }));
      await expect(service.updateStatus(tourist, BOOKING_ID, { status: BookingStatus.Cancelled })).rejects.toThrow(
        'Completed bookings cannot be cancelled.',
      );
    });
  });
});
