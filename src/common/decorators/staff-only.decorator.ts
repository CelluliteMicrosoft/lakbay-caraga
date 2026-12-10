import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { ROLE_NAMES } from '../constants/app.constants';
import { Roles } from './roles.decorator';

/** @Roles('Tourism Staff / Admin') + @ApiBearerAuth() in one decorator. */
export const StaffOnly = () => applyDecorators(Roles(ROLE_NAMES.ADMIN), ApiBearerAuth());
