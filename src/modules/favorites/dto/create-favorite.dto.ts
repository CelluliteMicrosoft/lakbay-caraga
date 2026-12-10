import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class CreateFavoriteDto {
  @ApiProperty({ example: 1, description: 'Id of an active destination' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  destinationId!: number;
}
