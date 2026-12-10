import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNumber, IsString, Length, Max, Min } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export class CreateFeeDto {
  @ApiProperty({ example: 'Adult', minLength: 1, maxLength: 60 })
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  label!: string;

  @ApiProperty({ example: 50, minimum: 0, description: 'Amount in PHP (0 = free)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999.99)
  amountPhp!: number;
}

export class UpdateFeeDto extends PartialType(CreateFeeDto) {}
