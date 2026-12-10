import { ApiPropertyOptional } from '@nestjs/swagger';
import { BookingStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';

export class UpdateBookingStatusDto {
  @ApiPropertyOptional({
    enum: BookingStatus,
    description: 'Owners may only send "Cancelled". Staff: Pending -> Confirmed/Cancelled, Confirmed -> Completed/Cancelled.',
  })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ description: 'Staff only: mark the down payment as received (or not)' })
  @IsOptional()
  @IsBoolean()
  downPaymentPaid?: boolean;
}
