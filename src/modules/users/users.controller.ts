import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ROLE_NAMES } from '../../common/constants/app.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // NOTE: the /me routes MUST stay above the /:id routes.

  @Get('me')
  @ApiOperation({ summary: 'Get own profile and active session metadata' })
  getMe(@CurrentUser('userId') userId: number) {
    return this.usersService.getMe(userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update own name or password (currentPassword required for a password change)' })
  updateMe(@CurrentUser('userId') userId: number, @Body() dto: UpdateMeDto) {
    return this.usersService.updateMe(userId, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deactivate and anonymize own account (RA 10173 right to erasure)' })
  deleteMe(@CurrentUser('userId') userId: number): Promise<void> {
    return this.usersService.deleteMe(userId);
  }

  @Get()
  @Roles(ROLE_NAMES.ADMIN)
  @ApiOperation({ summary: 'List users (Staff / Admin). Filters: role, isActive' })
  findAll(@Query() query: QueryUsersDto) {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @Roles(ROLE_NAMES.ADMIN)
  @ApiOperation({ summary: 'Get one user (Staff / Admin)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Post()
  @Roles(ROLE_NAMES.ADMIN)
  @ApiOperation({ summary: 'Create a Registered User or Staff / Admin account (Staff / Admin)' })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Patch(':id')
  @Roles(ROLE_NAMES.ADMIN)
  @ApiOperation({ summary: 'Change role or activate/deactivate a user (Staff / Admin)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.update(id, dto, actor.userId);
  }

  @Delete(':id')
  @Roles(ROLE_NAMES.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a user and revoke sessions (Staff / Admin)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: AuthenticatedUser): Promise<void> {
    return this.usersService.remove(id, actor.userId);
  }
}
