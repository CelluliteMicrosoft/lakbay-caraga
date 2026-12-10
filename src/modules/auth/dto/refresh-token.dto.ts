import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: '3f1c2d9e-6b1a-4c55-9f0e-8a7d5c2b1e44.9b1f...', description: '<session_id>.<secret>' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  refreshToken!: string;
}
