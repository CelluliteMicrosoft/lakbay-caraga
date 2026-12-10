import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export class CreateMunicipalityDto {
  @ApiProperty({ example: 1, description: 'Parent province id' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  provinceId!: number;

  @ApiProperty({ example: 'Bislig City', minLength: 2, maxLength: 80 })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  name!: string;
}

export class UpdateMunicipalityDto extends PartialType(CreateMunicipalityDto) {}

export class MunicipalityQueryDto {
  @ApiPropertyOptional({ description: 'Only municipalities of this province' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  provinceId?: number;
}
