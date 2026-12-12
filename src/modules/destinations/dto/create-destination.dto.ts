import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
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
import { CreateFeeDto } from './fee.dto';
import { CreateHighlightTipDto } from './highlight-tip.dto';
import { OpeningHourDto } from './opening-hours.dto';

export class CreateDestinationDto {
  @ApiPropertyOptional({
    example: 'tinuy-an-falls',
    description: 'URL slug (lowercase letters, digits, hyphens). Generated from name when omitted.',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug must be lowercase letters, digits, and single hyphens' })
  slug?: string;

  @ApiProperty({ example: 1, description: 'Host municipality id (the province is derived from it)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  municipalityId!: number;

  @ApiProperty({ example: 'Tinuy-an Falls', maxLength: 120 })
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

  @ApiPropertyOptional({ example: 'March to June', maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  bestTime?: string;

  @ApiPropertyOptional({ description: 'Directions and transport notes' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  gettingThere?: string;

  @ApiProperty({ example: '/images/destinations/tinuy-an-falls.jpg', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  imageUrl!: string;

  @ApiProperty({ example: 'Wide curtain of Tinuy-an Falls', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  imageAlt!: string;

  @ApiPropertyOptional({ default: 100, minimum: 1, description: 'Daily guest capacity' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  capacity?: number;

  @ApiPropertyOptional({ example: 8.2103, minimum: -90, maximum: 90 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({ example: 126.3175, minimum: -180, maximum: 180 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ type: [Number], example: [2, 3] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  categoryIds?: number[];

  @ApiPropertyOptional({ type: [CreateFeeDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => CreateFeeDto)
  fees?: CreateFeeDto[];

  @ApiPropertyOptional({ type: [OpeningHourDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(14)
  @ValidateNested({ each: true })
  @Type(() => OpeningHourDto)
  openingHours?: OpeningHourDto[];

  @ApiPropertyOptional({ type: [CreateHighlightTipDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => CreateHighlightTipDto)
  highlightTips?: CreateHighlightTipDto[];
}

/** Body of PUT /api/destinations/:id/categories (replaces the whole set; [] clears it). */
export class ReplaceCategoriesDto {
  @ApiProperty({ type: [Number], example: [1, 2] })
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  categoryIds!: number[];
}
