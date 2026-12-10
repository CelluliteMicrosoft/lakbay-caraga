import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { StaffOnly } from '../../common/decorators/staff-only.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { BookingsService } from './bookings.service';
import { BookingQueryDto } from './dto/booking-query.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { CreateWalkInBookingDto } from './dto/create-walk-in-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Book a tour package (or a destination visit) with an atomic capacity check' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(user, dto);
  }

  @StaffOnly()
  @Post('walk-in')
  @ApiOperation({ summary: 'Record an on-site walk-in booking (Staff / Admin)' })
  createWalkIn(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWalkInBookingDto) {
    return this.bookingsService.createWalkIn(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Own bookings (Registered User) or all bookings with filters (Staff / Admin)' })
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: BookingQueryDto) {
    return this.bookingsService.findAll(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One booking (owner, or Staff / Admin); 403 for another user\'s booking' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookingsService.findOne(user, id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Owner: cancel before the cutoff. Staff: change status and/or mark the down payment paid' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    return this.bookingsService.updateStatus(user, id, dto);
  }
}
