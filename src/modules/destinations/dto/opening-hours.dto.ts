import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsString, Length, ValidateNested } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export class OpeningHourDto {
  @ApiProperty({ example: 'Mon-Sun', maxLength: 60 })
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  days!: string;

  @ApiProperty({ example: '7:00 AM - 5:00 PM', maxLength: 60 })
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  opensCloses!: string;
}

/** Body of PUT /api/destinations/:id/hours (replaces every row; an empty array clears them). */
export class ReplaceOpeningHoursDto {
  @ApiProperty({ type: [OpeningHourDto] })
  @IsArray()
  @ArrayMaxSize(14)
  @ValidateNested({ each: true })
  @Type(() => OpeningHourDto)
  hours!: OpeningHourDto[];
}
