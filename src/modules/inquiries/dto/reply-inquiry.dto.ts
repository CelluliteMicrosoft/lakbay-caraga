import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { trim } from '../../../common/utils/transforms';

export enum ReplyStatus {
  ANSWERED = 'Answered',
  CLOSED = 'Closed',
}

export class ReplyInquiryDto {
  @ApiProperty({ minLength: 5, maxLength: 1000, example: 'Yes. Groups of 10 or more get a discounted rate.' })
  @Transform(trim)
  @IsString()
  @Length(5, 1000)
  replyMessage!: string;

  @ApiPropertyOptional({ enum: ReplyStatus, default: ReplyStatus.ANSWERED })
  @IsOptional()
  @IsEnum(ReplyStatus)
  status?: ReplyStatus;
}
