import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export class CreateProvinceDto {
  @ApiProperty({ example: 'Surigao del Sur', minLength: 2, maxLength: 60 })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  name!: string;
}

export class UpdateProvinceDto extends PartialType(CreateProvinceDto) {}
