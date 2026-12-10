import { RoleName } from '../constants/app.constants';

/** Shape of `request.user` after JwtStrategy.validate() */
export interface AuthenticatedUser {
  userId: number;
  role: RoleName;
}
