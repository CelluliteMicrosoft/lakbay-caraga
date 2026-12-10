import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ROLE_NAMES } from '../../common/constants/app.constants';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesService } from './roles.service';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Roles(ROLE_NAMES.ADMIN)
  @ApiOperation({ summary: 'List all roles (Staff / Admin)' })
  findAll() {
    return this.rolesService.findAll();
  }
}
