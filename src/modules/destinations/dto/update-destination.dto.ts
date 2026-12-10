import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { SpotStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { CreateDestinationDto } from './create-destination.dto';

/**
 * Core fields only. Categories, fees, hours, and tips have their own endpoints.
 * `status` lets staff restore a soft-deleted destination ('inactive' -> 'active').
 */
export class UpdateDestinationDto extends PartialType(
  OmitType(CreateDestinationDto, ['categoryIds', 'fees', 'openingHours', 'highlightTips'] as const),
) {
  @ApiPropertyOptional({ enum: SpotStatus })
  @IsOptional()
  @IsEnum(SpotStatus)
  status?: SpotStatus;
}
