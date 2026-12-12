import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { trim } from '../../../common/utils/transforms';
import { TourTypeLabel } from '../tour-package.mapper';

export class PackageStopDto {
  @ApiProperty({ example: 1, description: 'Id of an active destination' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  destinationId!: number;

  @ApiPropertyOptional({ default: 1, description: 'Day of the tour this stop belongs to' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  dayNumber?: number;
}

export class PackageInclusionDto {
  @ApiProperty({ example: 'Entrance and environmental fees', maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  item!: string;

  @ApiPropertyOptional({ default: true, description: 'false = explicitly NOT covered by the price' })
  @IsOptional()
  @IsBoolean()
  isIncluded?: boolean;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  notes?: string;
}

export class CreateTourPackageDto {
  @ApiPropertyOptional({ example: 'surigao-del-sur-land-loop', description: 'Generated from name when omitted' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug must be lowercase letters, digits, and single hyphens' })
  slug?: string;

  @ApiProperty({ maxLength: 120 })
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  summary!: string;

  @ApiPropertyOptional({ description: 'Long description. Defaults to the summary when omitted.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 10000)
  description?: string;

  @ApiProperty({ enum: TourTypeLabel, example: TourTypeLabel.LAND_TOUR })
  @IsEnum(TourTypeLabel)
  tourType!: TourTypeLabel;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  durationDays?: number;

  @ApiProperty({ example: 3200, description: 'Per-person price WITH food (PHP)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  priceWithFood!: number;

  @ApiProperty({ example: 2400, description: 'Per-person base price WITHOUT food (PHP)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  priceWithoutFood!: number;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  minGroupSize?: number;

  @ApiProperty({ example: 12, description: 'Largest group allowed; also the daily cap on dates with no scheduled departure' })
  @IsInt()
  @Min(1)
  @Max(10000)
  maxGroupSize!: number;

  @ApiPropertyOptional({ default: 48, description: 'Cancellation allowed until this many hours before the tour starts' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  cancellationCutoffHours?: number;

  @ApiPropertyOptional({ default: 30, minimum: 0, maximum: 100, description: 'Down payment as a % of the total' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  downPaymentPercent?: number;

  @ApiProperty({ example: '/images/packages/surigao-del-sur-land-loop.jpg', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  imageUrl!: string;

  @ApiProperty({ maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  imageAlt!: string;

  @ApiProperty({ type: [PackageStopDto], description: 'Ordered itinerary: array order = stop order' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PackageStopDto)
  destinations!: PackageStopDto[];

  @ApiPropertyOptional({ type: [PackageInclusionDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PackageInclusionDto)
  inclusions?: PackageInclusionDto[];
}

/** Body of PUT /api/tour-packages/:id/destinations (replaces the whole ordered itinerary). */
export class ReplacePackageDestinationsDto {
  @ApiProperty({ type: [PackageStopDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PackageStopDto)
  destinations!: PackageStopDto[];
}
