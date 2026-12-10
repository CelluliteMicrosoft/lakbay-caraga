import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsEnum, IsInt, IsOptional, IsString, Length, Matches, MaxLength, Min } from 'class-validator';
import { trim } from '../../../common/utils/transforms';
import { InquiryTopicLabel } from '../inquiry.mapper';

/** Mirrors the Nuxt 3 Contact / Inquiry form. */
export class CreateInquiryDto {
  @ApiProperty({ example: 'Maria Santos', minLength: 2, maxLength: 60 })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  senderName!: string;

  @ApiProperty({ example: 'maria@example.com', maxLength: 100 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(100)
  senderEmail!: string;

  @ApiPropertyOptional({ example: 1, description: 'Destination the question is about (must be active)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  destinationId?: number;

  @ApiProperty({ enum: InquiryTopicLabel, example: InquiryTopicLabel.TRIP_PLANNING })
  @IsEnum(InquiryTopicLabel)
  topic!: InquiryTopicLabel;

  @ApiPropertyOptional({ example: '2027-01-23', description: 'Planned visit date, YYYY-MM-DD (today or later)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'visitDate must be in YYYY-MM-DD format' })
  visitDate?: string;

  @ApiProperty({ example: 'Do you offer group rates for 15 people?', minLength: 10, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(10, 500)
  message!: string;
}
