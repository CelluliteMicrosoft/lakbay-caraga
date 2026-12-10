import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export class CreateTourScheduleDto {
  @ApiProperty({ example: '2027-02-06', description: 'Departure date, YYYY-MM-DD (today or later)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'departureDate must be in YYYY-MM-DD format' })
  departureDate!: string;

  @ApiProperty({ example: 12, description: 'Total seats on this departure' })
  @IsInt()
  @Min(1)
  @Max(10000)
  maxSlots!: number;

  @ApiPropertyOptional({ default: true, description: 'Allow Joiner bookings on this departure' })
  @IsOptional()
  @IsBoolean()
  openForJoiners?: boolean;
}
