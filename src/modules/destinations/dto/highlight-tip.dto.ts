import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, Length } from 'class-validator';
import { TipKind } from '@prisma/client';
import { trim } from '../../../common/utils/transforms';

export class CreateHighlightTipDto {
  @ApiProperty({ enum: TipKind, example: TipKind.tip })
  @IsEnum(TipKind)
  kind!: TipKind;

  @ApiProperty({ example: 'Bring water shoes; the rocks are slippery.', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  text!: string;
}
