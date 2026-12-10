import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { trim } from '../../../common/utils/transforms';
import { TourTypeLabel } from '../tour-package.mapper';

export class TourPackageQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  override limit: number = 10;

  @ApiPropertyOptional({ description: 'Search name, summary, or slug' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: TourTypeLabel })
  @IsOptional()
  @IsEnum(TourTypeLabel)
  tourType?: TourTypeLabel;

  @ApiPropertyOptional({ description: 'Only packages whose base per-person price (without food) is <= this amount (PHP)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxBudget?: number;

  @ApiPropertyOptional({ description: 'Only packages with at least one stop in this province' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  provinceId?: number;
}

export class AvailabilityQueryDto {
  @ApiProperty({ example: '2027-01-23', description: 'Date to check, YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'visitDate must be in YYYY-MM-DD format' })
  visitDate!: string;
}
