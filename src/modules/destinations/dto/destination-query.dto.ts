import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { toBoolean, trim } from '../../../common/utils/transforms';

export enum DestinationSort {
  NEWEST = 'newest',
  NAME_ASC = 'name_asc',
  RATING_DESC = 'rating_desc',
}

export class DestinationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  override limit: number = 10;

  @ApiPropertyOptional({ description: 'Search name, summary, or municipality' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  provinceId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  municipalityId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'true = free entry (no fees or all fees are 0); false = has at least one paid fee',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isFree?: boolean;

  @ApiPropertyOptional({ enum: DestinationSort, default: DestinationSort.NEWEST })
  @IsOptional()
  @IsEnum(DestinationSort)
  sort: DestinationSort = DestinationSort.NEWEST;
}
