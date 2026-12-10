import { SetMetadata } from '@nestjs/common';
import { RoleName } from '../constants/app.constants';

export const ROLES_KEY = 'roles';

/** Restricts a route (or controller) to the listed roles. */
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);
