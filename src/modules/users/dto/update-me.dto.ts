import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Length, Matches, ValidateIf } from 'class-validator';

export class UpdateMeDto {
  @ApiPropertyOptional({ example: 'Maria S. Santos', minLength: 2, maxLength: 100 })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 100)
  name?: string;

  @ApiPropertyOptional({ description: 'New password (8-72 chars, at least 1 letter and 1 number)' })
  @IsOptional()
  @IsString()
  @Length(8, 72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'password must contain at least one letter and one number' })
  password?: string;

  @ApiPropertyOptional({ description: 'Required when changing the password' })
  @ValidateIf((o: UpdateMeDto) => o.password !== undefined)
  @IsString()
  @IsNotEmpty()
  currentPassword?: string;
}
