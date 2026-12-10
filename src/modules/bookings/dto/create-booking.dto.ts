import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BookingCategory } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export class CreateBookingDto {
  @ApiPropertyOptional({ example: 1, description: 'Book a tour package (send this OR destinationId)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourPackageId?: number;

  @ApiPropertyOptional({ example: 1, description: 'Book a standalone destination visit (backward compatible)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  destinationId?: number;

  @ApiProperty({ enum: BookingCategory, example: BookingCategory.Group })
  @IsEnum(BookingCategory)
  bookingType!: BookingCategory;

  @ApiProperty({ example: '2027-01-23', description: 'YYYY-MM-DD, today or later (Philippine time)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'visitDate must be in YYYY-MM-DD format' })
  visitDate!: string;

  @ApiProperty({ example: 4, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(1000)
  guests!: number;

  @ApiPropertyOptional({ default: false, description: 'true = with-food pricing (tour packages only)' })
  @IsOptional()
  @IsBoolean()
  includeFood?: boolean;

  @ApiPropertyOptional({ example: 'Shrimp / Seafood', maxLength: 255, description: 'Food allergies for tour staff' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  allergies?: string;
}
