import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ description: 'New role id from GET /api/roles', example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  roleId?: number;

  @ApiPropertyOptional({ description: 'false deactivates the account and revokes all sessions' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
