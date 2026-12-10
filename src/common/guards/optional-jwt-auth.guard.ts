import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';

/**
 * For @Public() routes that should still recognise a logged-in caller.
 * A valid Bearer token attaches request.user; a missing or invalid token is ignored (guest).
 * Use together with @Public():  @Public() @UseGuards(OptionalJwtAuthGuard)
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = AuthenticatedUser | null>(_err: unknown, user: TUser | false): TUser {
    // Never throw: no token, an expired token, or a bad token all simply mean "guest".
    return (user || null) as TUser;
  }
}
