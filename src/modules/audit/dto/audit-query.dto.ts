import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { trim } from '../../../common/utils/transforms';

export class AuditQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'reviews', description: 'Affected table / entity type (exact match)' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  entityType?: string;

  @ApiPropertyOptional({ example: 'REVIEW_DELETE', description: 'Action name (exact match)' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  action?: string;

  @ApiPropertyOptional({ description: 'Only entries made by this user id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;
}
