import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Beach', minLength: 2, maxLength: 50 })
  @Transform(trim)
  @IsString()
  @Length(2, 50)
  name!: string;

  @ApiPropertyOptional({ example: 'Sandy shores, coves, and coastal swimming areas', maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  description?: string;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
