import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ROLE_NAME_VALUES, RoleName } from '../../common/constants/app.constants';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

export interface JwtPayload {
  sub: number;
  role: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      algorithms: ['HS256'],
    });
  }

  /** Stateless: trusts the signed payload (max 15 minutes old). */
  validate(payload: JwtPayload): AuthenticatedUser {
    if (!payload?.sub || !ROLE_NAME_VALUES.includes(payload.role as RoleName)) {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    return { userId: payload.sub, role: payload.role as RoleName };
  }
}
