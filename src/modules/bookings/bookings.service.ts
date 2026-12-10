import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingCategory, BookingStatus, Prisma, TourPackage, VerificationStatus } from '@prisma/client';
import { ROLE_NAMES } from '../../common/constants/app.constants';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { formatDateOnly, isValidIsoDate, todayInManila, toDateOnly, tourStartInstant } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { computePackageCapacity } from '../tour-packages/tour-package.capacity';
import { fromPrismaTourType } from '../tour-packages/tour-package.mapper';
import { BookingQueryDto } from './dto/booking-query.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { CreateWalkInBookingDto } from './dto/create-walk-in-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';

const ACTIVE_STATUSES: BookingStatus[] = [BookingStatus.Pending, BookingStatus.Confirmed];

/** Cancellation window for standalone destination visits (packages use their own cutoff). */
const DEFAULT_CANCELLATION_HOURS = 10;

const CAPACITY_ERROR = 'Remaining daily capacity exceeded for this date';
const LATE_CANCELLATION_ERROR = 'Cancellation cutoff has passed; late cancellations are no longer permitted';

/** Allowed staff status transitions. Cancelled/Completed are final (re-opening would bypass the capacity check). */
const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.Pending]: [BookingStatus.Confirmed, BookingStatus.Cancelled],
  [BookingStatus.Confirmed]: [BookingStatus.Completed, BookingStatus.Cancelled],
  [BookingStatus.Completed]: [],
  [BookingStatus.Cancelled]: [],
};

const BOOKING_INCLUDE = {
  tourPackage: { select: { tourPackageId: true, slug: true, name: true, tourType: true } },
  destination: { select: { destinationId: true, slug: true, name: true } },
} satisfies Prisma.BookingInclude;

type BookingRow = Prisma.BookingGetPayload<{ include: typeof BOOKING_INCLUDE }>;

interface BookingInput {
  userId: number | null;
  tourPackageId?: number;
  destinationId?: number;
  bookingType: BookingCategory;
  visitDate: string;
  guests: number;
  includeFood: boolean;
  allergies?: string;
  initialStatus: BookingStatus;
  downPaymentPaid: boolean;
  walkIn?: { name: string; contact?: string; verificationStatus: VerificationStatus; staffId: number };
}

export function toBookingResponse(row: BookingRow) {
  const total = row.totalAmount;
  const down = row.downPaymentAmount;
  const now = new Date();
  const open = ACTIVE_STATUSES.includes(row.status);

  return {
    id: row.bookingId,
    userId: row.userId,
    bookingType: row.bookingCategory,
    status: row.status,
    target: row.tourPackage
      ? {
          type: 'tourPackage' as const,
          id: row.tourPackage.tourPackageId,
          slug: row.tourPackage.slug,
          name: row.tourPackage.name,
          tourType: fromPrismaTourType(row.tourPackage.tourType),
        }
      : row.destination
        ? {
            type: 'destination' as const,
            id: row.destination.destinationId,
            slug: row.destination.slug,
            name: row.destination.name,
          }
        : null,
    tourPackageId: row.tourPackageId,
    destinationId: row.destinationId,
    tourScheduleId: row.tourScheduleId,
    visitDate: formatDateOnly(row.visitDate),
    guests: row.guests,
    includeFood: row.includeFood,
    allergies: row.allergies,
    pricing: {
      currency: 'PHP',
      unitPrice: total !== null && row.guests > 0 ? Number(total.div(row.guests).toDecimalPlaces(2)) : null,
      totalAmount: total === null ? null : Number(total),
      downPaymentAmount: Number(down),
      downPaymentPaid: row.downPaymentPaid,
      downPaymentPaidAt: row.downPaymentPaidAt,
      balanceDue: total === null ? null : Number(total.minus(row.downPaymentPaid ? down : 0)),
    },
    isWalkIn: row.isWalkIn,
    walkIn: row.isWalkIn
      ? {
          name: row.walkInName,
          contact: row.walkInContact,
          verificationStatus: row.verificationStatus,
          verifiedAt: row.verifiedAt,
        }
      : null,
    cancellationDeadline: row.cancellationDeadline,
    canCancel: open && row.cancellationDeadline !== null && now < row.cancellationDeadline,
    cancelledAt: row.cancelledAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================== create

  async create(user: AuthenticatedUser, dto: CreateBookingDto) {
    const bookingId = await this.createBooking({
      userId: user.userId,
      tourPackageId: dto.tourPackageId,
      destinationId: dto.destinationId,
      bookingType: dto.bookingType,
      visitDate: dto.visitDate,
      guests: dto.guests,
      includeFood: dto.includeFood ?? false,
      allergies: dto.allergies,
      initialStatus: BookingStatus.Pending,
      downPaymentPaid: false, // online bookings pay the down payment afterwards; staff marks it received
    });
    return this.findDetail(bookingId);
  }

  async createWalkIn(staff: AuthenticatedUser, dto: CreateWalkInBookingDto) {
    const bookingId = await this.createBooking({
      userId: null,
      tourPackageId: dto.tourPackageId,
      destinationId: dto.destinationId,
      bookingType: dto.bookingType,
      visitDate: dto.visitDate,
      guests: dto.guests,
      includeFood: dto.includeFood ?? false,
      allergies: dto.allergies,
      initialStatus: BookingStatus.Confirmed, // the guest is physically present
      downPaymentPaid: dto.downPaymentPaid ?? false,
      walkIn: {
        name: dto.walkInName,
        contact: dto.walkInContact,
        verificationStatus: dto.verificationStatus ?? VerificationStatus.Verified,
        staffId: staff.userId,
      },
    });
    return this.findDetail(bookingId);
  }

  // =========================================================== read

  async findAll(user: AuthenticatedUser, query: BookingQueryDto): Promise<PaginatedResult<ReturnType<typeof toBookingResponse>>> {
    const where: Prisma.BookingWhereInput = {};

    // Strict customer isolation: non-staff callers are ALWAYS scoped to their own user_id
    if (user.role !== ROLE_NAMES.ADMIN) where.userId = user.userId;

    if (query.status) where.status = query.status;
    if (query.bookingType) where.bookingCategory = query.bookingType;
    if (query.tourPackageId !== undefined) where.tourPackageId = query.tourPackageId;
    if (query.destinationId !== undefined) where.destinationId = query.destinationId;
    if (query.isWalkIn !== undefined) where.isWalkIn = query.isWalkIn;
    if (query.visitDate !== undefined) {
      if (!isValidIsoDate(query.visitDate)) throw new BadRequestException('visitDate must be a valid date (YYYY-MM-DD).');
      where.visitDate = toDateOnly(query.visitDate);
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: BOOKING_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { bookingId: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return paginate(rows.map(toBookingResponse), total, query.page, query.limit);
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const row = await this.prisma.booking.findUnique({ where: { bookingId: id }, include: BOOKING_INCLUDE });
    if (!row) throw new NotFoundException('Booking not found.');
    if (user.role !== ROLE_NAMES.ADMIN && row.userId !== user.userId) {
      throw new ForbiddenException('You can only view your own bookings.');
    }
    return toBookingResponse(row);
  }

  // =========================================================== status transitions

  async updateStatus(user: AuthenticatedUser, id: string, dto: UpdateBookingStatusDto) {
    const booking = await this.prisma.booking.findUnique({ where: { bookingId: id } });
    if (!booking) throw new NotFoundException('Booking not found.');

    const data: Prisma.BookingUncheckedUpdateManyInput = {};

    if (user.role !== ROLE_NAMES.ADMIN) {
      // ---- Registered User: owner only, and only to cancel before the cutoff
      if (booking.userId !== user.userId) throw new ForbiddenException('You can only manage your own bookings.');
      if (dto.downPaymentPaid !== undefined) {
        throw new ForbiddenException('Only tourism staff can update payment status.');
      }
      if (dto.status === undefined) throw new BadRequestException('Provide the status to change to.');
      if (dto.status !== BookingStatus.Cancelled) throw new ForbiddenException('You may only cancel your own booking.');
      if (booking.status === BookingStatus.Cancelled) throw new BadRequestException('This booking is already cancelled.');
      if (booking.status === BookingStatus.Completed) throw new BadRequestException('Completed bookings cannot be cancelled.');
      if (booking.cancellationDeadline && new Date() >= booking.cancellationDeadline) {
        throw new BadRequestException(LATE_CANCELLATION_ERROR);
      }
      data.status = BookingStatus.Cancelled;
      data.cancelledAt = new Date();
    } else {
      // ---- Tourism Staff / Admin
      if (dto.status === undefined && dto.downPaymentPaid === undefined) {
        throw new BadRequestException('Provide status and/or downPaymentPaid.');
      }
      if (dto.status !== undefined && dto.status !== booking.status) {
        if (!TRANSITIONS[booking.status].includes(dto.status)) {
          throw new BadRequestException(`Cannot change a ${booking.status} booking to ${dto.status}.`);
        }
        if (dto.status === BookingStatus.Completed && formatDateOnly(booking.visitDate) > todayInManila()) {
          throw new BadRequestException('A booking cannot be completed before its visit date.');
        }
        data.status = dto.status;
        if (dto.status === BookingStatus.Cancelled) data.cancelledAt = new Date();
      }
      if (dto.downPaymentPaid !== undefined) {
        data.downPaymentPaid = dto.downPaymentPaid;
        data.downPaymentPaidAt = dto.downPaymentPaid ? new Date() : null;
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // Optimistic check: the row must still be in the status we validated against
      const result = await tx.booking.updateMany({ where: { bookingId: id, status: booking.status }, data });
      if (result.count !== 1) throw new ConflictException('This booking was just modified. Please reload and try again.');

      if (booking.tourPackageId !== null && data.status !== undefined) {
        const pkg = await tx.tourPackage.findUnique({
          where: { tourPackageId: booking.tourPackageId },
          select: { tourPackageId: true, maxGroupSize: true },
        });
        if (pkg) await this.refreshScheduleStatus(tx, pkg, booking.visitDate);
      }
    });

    return this.findDetail(id);
  }

  // =========================================================== booking core (atomic)

  private async createBooking(input: BookingInput): Promise<string> {
    if ((input.tourPackageId === undefined) === (input.destinationId === undefined)) {
      throw new BadRequestException('Provide exactly one of tourPackageId or destinationId.');
    }
    this.assertVisitDate(input.visitDate);

    return this.prisma.$transaction((tx) =>
      input.tourPackageId !== undefined ? this.bookPackage(tx, input, input.tourPackageId) : this.bookDestination(tx, input, input.destinationId as number),
    );
  }

  private async bookPackage(tx: Prisma.TransactionClient, input: BookingInput, packageId: number): Promise<string> {
    // Serialize concurrent bookings of this package: later transactions wait here until the earlier
    // one commits, then re-read the booked total, so two requests can never both take the last seats.
    await tx.$queryRaw`SELECT tour_package_id FROM tour_packages WHERE tour_package_id = ${packageId} FOR UPDATE`;

    const pkg = await tx.tourPackage.findFirst({ where: { tourPackageId: packageId, status: 'active' } });
    if (!pkg) throw new NotFoundException('Tour package not found.');

    this.assertPartySize(pkg, input.bookingType, input.guests);

    const visitDate = toDateOnly(input.visitDate);
    const capacity = await computePackageCapacity(tx, pkg, visitDate);
    const schedule = capacity.schedule;

    if (schedule?.status === 'Cancelled') {
      throw new BadRequestException('The scheduled departure on this date has been cancelled.');
    }
    if (input.bookingType === BookingCategory.Joiner && (!schedule || !schedule.openForJoiners)) {
      throw new BadRequestException('There is no open scheduled group departure for joiners on this date.');
    }
    if (input.guests > capacity.remainingSlots) throw new BadRequestException(CAPACITY_ERROR);

    // Pricing: per-head rate (with or without food) x guests; down payment = package % of the total
    const unitPrice = input.includeFood ? pkg.priceWithFood : pkg.priceWithoutFood;
    const totalAmount = unitPrice.mul(input.guests).toDecimalPlaces(2);
    const downPaymentAmount = totalAmount.mul(pkg.downPaymentPercent).div(100).toDecimalPlaces(2);

    const cancellationDeadline = input.walkIn
      ? null
      : new Date(tourStartInstant(input.visitDate).getTime() - pkg.cancellationCutoffHrs * 3_600_000);

    const booking = await tx.booking.create({
      data: {
        ...this.commonData(input),
        tourPackageId: pkg.tourPackageId,
        tourScheduleId: schedule?.scheduleId ?? null,
        totalAmount,
        downPaymentAmount,
        cancellationDeadline,
      },
      select: { bookingId: true },
    });

    await this.refreshScheduleStatus(tx, pkg, visitDate);
    return booking.bookingId;
  }

  private async bookDestination(tx: Prisma.TransactionClient, input: BookingInput, destinationId: number): Promise<string> {
    await tx.$queryRaw`SELECT destination_id FROM destinations WHERE destination_id = ${destinationId} FOR UPDATE`;

    const destination = await tx.destination.findFirst({
      where: { destinationId, status: 'active' },
      select: { destinationId: true, capacity: true },
    });
    if (!destination) throw new NotFoundException('Destination not found.');

    if (input.bookingType === BookingCategory.Joiner) {
      throw new BadRequestException('Joiner bookings are only available for scheduled tour packages.');
    }
    if (input.bookingType === BookingCategory.Solo && input.guests !== 1) {
      throw new BadRequestException('A Solo booking is for exactly 1 guest.');
    }
    if (input.includeFood) throw new BadRequestException('Food options apply to tour packages only.');

    const visitDate = toDateOnly(input.visitDate);
    const booked = await tx.booking.aggregate({
      _sum: { guests: true },
      where: { destinationId, visitDate, status: { in: ACTIVE_STATUSES } },
    });
    const remaining = destination.capacity - (booked._sum.guests ?? 0);
    if (input.guests > remaining) throw new BadRequestException(CAPACITY_ERROR);

    const cancellationDeadline = input.walkIn
      ? null
      : new Date(tourStartInstant(input.visitDate).getTime() - DEFAULT_CANCELLATION_HOURS * 3_600_000);

    // Entrance fees are settled on-site (no payment gateway), so no total or down payment is stored.
    const booking = await tx.booking.create({
      data: {
        ...this.commonData(input),
        destinationId: destination.destinationId,
        totalAmount: null,
        downPaymentAmount: 0,
        cancellationDeadline,
      },
      select: { bookingId: true },
    });
    return booking.bookingId;
  }

  /** Columns shared by package and destination bookings. */
  private commonData(input: BookingInput) {
    const walkIn = input.walkIn;
    const reviewed = walkIn !== undefined && walkIn.verificationStatus !== VerificationStatus.Pending;
    return {
      userId: input.userId,
      bookingCategory: input.bookingType,
      visitDate: toDateOnly(input.visitDate),
      guests: input.guests,
      includeFood: input.includeFood,
      allergies: input.allergies ? input.allergies : null,
      status: input.initialStatus,
      downPaymentPaid: input.downPaymentPaid,
      downPaymentPaidAt: input.downPaymentPaid ? new Date() : null,
      isWalkIn: walkIn !== undefined,
      walkInName: walkIn?.name ?? null,
      walkInContact: walkIn?.contact ? walkIn.contact : null,
      verificationStatus: walkIn?.verificationStatus ?? VerificationStatus.Pending,
      verifiedById: reviewed ? (walkIn?.staffId ?? null) : null,
      verifiedAt: reviewed ? new Date() : null,
    };
  }

  // =========================================================== rules & helpers

  /** visitDate must be a real date, today or later (Asia/Manila). */
  private assertVisitDate(visitDate: string): void {
    if (!isValidIsoDate(visitDate)) throw new BadRequestException('visitDate must be a valid date (YYYY-MM-DD).');
    if (visitDate < todayInManila()) throw new BadRequestException('visitDate must be today or a future date.');
  }

  /**
   *  Solo   = exactly 1 traveler.
   *  Group  = a private party that shares the total expense; must meet the package's min/max group size.
   *  Joiner = travelers joining an existing scheduled departure; limited only by remaining seats.
   */
  private assertPartySize(pkg: TourPackage, type: BookingCategory, guests: number): void {
    if (type === BookingCategory.Solo && guests !== 1) {
      throw new BadRequestException('A Solo booking is for exactly 1 guest.');
    }
    if (type === BookingCategory.Group) {
      if (guests < pkg.minGroupSize) {
        throw new BadRequestException(`A Group booking for this package needs at least ${pkg.minGroupSize} guests.`);
      }
      if (guests > pkg.maxGroupSize) {
        throw new BadRequestException(`A Group booking for this package allows at most ${pkg.maxGroupSize} guests.`);
      }
    }
  }

  /** Keeps a scheduled departure's Open/Full status in sync with its remaining seats. */
  private async refreshScheduleStatus(
    tx: Prisma.TransactionClient,
    pkg: { tourPackageId: number; maxGroupSize: number },
    visitDate: Date,
  ): Promise<void> {
    const capacity = await computePackageCapacity(tx, pkg, visitDate);
    const schedule = capacity.schedule;
    if (!schedule || (schedule.status !== 'Open' && schedule.status !== 'Full')) return;

    const next = capacity.remainingSlots === 0 ? 'Full' : 'Open';
    if (next !== schedule.status) {
      await tx.tourSchedule.update({ where: { scheduleId: schedule.scheduleId }, data: { status: next } });
    }
  }

  private async findDetail(id: string) {
    const row = await this.prisma.booking.findUnique({ where: { bookingId: id }, include: BOOKING_INCLUDE });
    if (!row) throw new NotFoundException('Booking not found.');
    return toBookingResponse(row);
  }
}
