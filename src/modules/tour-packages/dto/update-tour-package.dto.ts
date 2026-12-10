import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { SpotStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { CreateTourPackageDto } from './create-tour-package.dto';

/**
 * Metadata, pricing, capacity (min/max group size), and inclusions.
 * When `inclusions` is sent it REPLACES the whole list. The itinerary has its own PUT endpoint.
 * `status: "active"` restores a soft-deleted package.
 */
export class UpdateTourPackageDto extends PartialType(OmitType(CreateTourPackageDto, ['destinations'] as const)) {
  @ApiPropertyOptional({ enum: SpotStatus })
  @IsOptional()
  @IsEnum(SpotStatus)
  status?: SpotStatus;
}
