import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VerificationStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { trim } from '../../../common/utils/transforms';
import { CreateBookingDto } from './create-booking.dto';

/** On-site booking recorded by staff. Inherits target, bookingType, visitDate, guests, includeFood, allergies. */
export class CreateWalkInBookingDto extends CreateBookingDto {
  @ApiProperty({ example: 'Juan Dela Cruz', minLength: 2, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  walkInName!: string;

  @ApiPropertyOptional({ example: '09171234567', maxLength: 100, description: 'Phone or email (optional, minimized per RA 10173)' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  walkInContact?: string;

  @ApiPropertyOptional({ enum: VerificationStatus, default: VerificationStatus.Verified })
  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  downPaymentPaid?: boolean;
}
