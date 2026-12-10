import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

/** Review a destination OR a tour package (exactly one of destinationId / tourPackageId). */
export class CreateReviewDto {
  @ApiPropertyOptional({ example: 1, description: 'Destination being reviewed' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  destinationId?: number;

  @ApiPropertyOptional({ example: 1, description: 'Tour package being reviewed (you must have a Completed booking for it)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourPackageId?: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ maxLength: 1000, example: 'Beautiful falls, friendly guide.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
