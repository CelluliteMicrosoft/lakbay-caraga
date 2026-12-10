import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes, randomUUID } from 'crypto';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  ARGON2_OPTIONS,
  REFRESH_TOKEN_TTL_MS,
  ROLE_NAMES,
} from '../../common/constants/app.constants';
import { PrismaService } from '../../prisma/prisma.service';
import { UserResponse } from '../users/user.select';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';

const INVALID_CREDENTIALS = 'Invalid email or password';
const INVALID_REFRESH = 'Invalid or expired refresh token';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_PATTERN = /^[0-9a-f]{64}$/;

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResponse extends TokenResponse {
  user: { id: number; name: string; email: string; role: string };
}

@Injectable()
export class AuthService implements OnModuleInit {
  /** Verified against when the email is unknown, so timing does not reveal which emails exist. */
  private dummyHash = '';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await argon2.hash(randomBytes(16).toString('hex'), ARGON2_OPTIONS);
  }

  // ------------------------------------------------------------ register

  register(dto: RegisterDto): Promise<UserResponse> {
    // No roleId -> the "Registered User" role is assigned
    return this.usersService.createUser({ name: dto.name, email: dto.email, password: dto.password });
  }

  // ------------------------------------------------------------ login

  async login(dto: LoginDto): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email }, include: { role: true } });

    const passwordValid = await argon2.verify(user?.passwordHash ?? this.dummyHash, dto.password).catch(() => false);
    if (!user || !passwordValid || !user.isActive) {
      throw new UnauthorizedException(INVALID_CREDENTIALS); // identical for all three failure modes
    }

    // Housekeeping: drop this user's expired sessions
    await this.prisma.session.deleteMany({ where: { userId: user.userId, expiresAt: { lt: new Date() } } });

    const refreshToken = await this.createSession(user.userId);
    const accessToken = await this.signAccessToken(user.userId, user.role.roleName);

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: { id: user.userId, name: user.name, email: user.email, role: user.role.roleName },
    };
  }

  // ------------------------------------------------------------ refresh (rotation)

  async refresh(dto: RefreshTokenDto): Promise<TokenResponse> {
    const { sessionId, secret } = this.parseRefreshToken(dto.refreshToken);

    const session = await this.prisma.session.findUnique({
      where: { sessionId },
      include: { user: { include: { role: true } } },
    });
    if (!session) throw new UnauthorizedException(INVALID_REFRESH);

    if (session.expiresAt <= new Date() || !session.user.isActive) {
      await this.revokeSession(sessionId);
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    // A previously rotated (stale) secret fails here, which also kills the session (reuse detection)
    const secretValid = await this.verifySecret(session.tokenHash, secret);
    if (!secretValid) {
      await this.revokeSession(sessionId);
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    const newSecret = this.generateSecret();
    const rotated = await this.prisma.session.updateMany({
      // Matching on the old hash makes concurrent refreshes with the same token fail safely
      where: { sessionId, tokenHash: session.tokenHash },
      data: { tokenHash: await this.hashSecret(newSecret), expiresAt: this.refreshExpiry() },
    });
    if (rotated.count !== 1) throw new UnauthorizedException(INVALID_REFRESH);

    return {
      accessToken: await this.signAccessToken(session.userId, session.user.role.roleName),
      refreshToken: `${sessionId}.${newSecret}`,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  // ------------------------------------------------------------ logout (revocation)

  /**
   * The access token carries no session id (payload is only { sub, role }), so the client
   * sends its refresh token. The row is deleted only if it belongs to the authenticated user.
   */
  async logout(userId: number, dto: RefreshTokenDto): Promise<void> {
    const { sessionId } = this.parseRefreshToken(dto.refreshToken);
    await this.prisma.session.deleteMany({ where: { sessionId, userId } });
  }

  // ------------------------------------------------------------ helpers

  private signAccessToken(userId: number, role: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, role },
      { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'), expiresIn: ACCESS_TOKEN_TTL_SECONDS },
    );
  }

  /** Creates a sessions row and returns "<session_id>.<secret>". */
  private async createSession(userId: number): Promise<string> {
    const sessionId = randomUUID();
    const secret = this.generateSecret();
    await this.prisma.session.create({
      data: { sessionId, userId, tokenHash: await this.hashSecret(secret), expiresAt: this.refreshExpiry() },
    });
    return `${sessionId}.${secret}`;
  }

  private parseRefreshToken(token: string): { sessionId: string; secret: string } {
    const parts = token.split('.');
    if (parts.length !== 2 || !UUID_PATTERN.test(parts[0]) || !SECRET_PATTERN.test(parts[1])) {
      throw new UnauthorizedException(INVALID_REFRESH);
    }
    return { sessionId: parts[0].toLowerCase(), secret: parts[1] };
  }

  private async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { sessionId } });
  }

  private generateSecret(): string {
    return randomBytes(32).toString('hex');
  }

  private refreshExpiry(): Date {
    return new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  }

  /** Argon2id with JWT_REFRESH_SECRET as a server-side pepper (never stored in the database). */
  private hashSecret(secret: string): Promise<string> {
    return argon2.hash(secret, { ...ARGON2_OPTIONS, secret: this.pepper() });
  }

  private verifySecret(hash: string, secret: string): Promise<boolean> {
    return argon2.verify(hash, secret, { secret: this.pepper() }).catch(() => false);
  }

  private pepper(): Buffer {
    return Buffer.from(this.config.getOrThrow<string>('JWT_REFRESH_SECRET'));
  }
}
