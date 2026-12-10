import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'maria@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(100)
  email!: string;

  @ApiProperty({ example: 'Caraga2026', minLength: 8, maxLength: 72 })
  @IsString()
  @Length(8, 72)
  password!: string;
}
