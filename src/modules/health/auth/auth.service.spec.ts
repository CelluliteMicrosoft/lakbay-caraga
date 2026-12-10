import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { ACCESS_TOKEN_TTL_SECONDS, ARGON2_OPTIONS, ROLE_NAMES } from '../../../common/constants/app.constants';
import { PrismaService } from '../../../prisma/prisma.service';
import { UsersService } from '../../users/users.service';
import { AuthService } from '../../auth/auth.service';

const ACCESS_SECRET = 'a'.repeat(40);
const REFRESH_SECRET = 'b'.repeat(40);
const PASSWORD = 'Caraga2026';
const EMAIL = 'maria@example.com';

const INVALID_CREDENTIALS = 'Invalid email or password';
const INVALID_REFRESH = 'Invalid or expired refresh token';

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;
  let passwordHash: string;

  const prisma = {
    user: { findUnique: jest.fn() },
    session: { create: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn(), deleteMany: jest.fn() },
  };
  const env: Record<string, string> = { JWT_ACCESS_SECRET: ACCESS_SECRET, JWT_REFRESH_SECRET: REFRESH_SECRET };
  const config = { getOrThrow: (key: string) => env[key] };

  const userRow = (overrides: Record<string, unknown> = {}) => ({
    userId: 1,
    name: 'Maria Santos',
    email: EMAIL,
    passwordHash,
    isActive: true,
    role: { roleId: 1, roleName: ROLE_NAMES.USER },
    ...overrides,
  });

  beforeAll(async () => {
    passwordHash = await argon2.hash(PASSWORD, ARGON2_OPTIONS);
    jwt = new JwtService({});

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: config },
        { provide: UsersService, useValue: { createUser: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
    await service.onModuleInit(); // builds the dummy hash used for unknown emails
  });

  beforeEach(() => {
    [prisma.user.findUnique, ...Object.values(prisma.session)].forEach((fn) => fn.mockReset());
    prisma.session.create.mockResolvedValue({});
    prisma.session.deleteMany.mockResolvedValue({ count: 0 });
  });

  /** Logs in once and returns the session id, secret, and stored hash for refresh tests. */
  async function loginAndCaptureSession() {
    prisma.user.findUnique.mockResolvedValue(userRow());
    const result = await service.login({ email: EMAIL, password: PASSWORD });
    const [sessionId, secret] = result.refreshToken.split('.');
    const storedHash: string = prisma.session.create.mock.calls[0][0].data.tokenHash;
    return { result, sessionId, secret, storedHash };
  }

  const sessionRow = (sessionId: string, tokenHash: string, overrides: Record<string, unknown> = {}) => ({
    sessionId,
    userId: 1,
    tokenHash,
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    user: userRow(),
    ...overrides,
  });

  // ------------------------------------------------------------------ hashing

  describe('password hashing', () => {
    it('hashes with Argon2id and verifies only the right password', async () => {
      expect(passwordHash).toMatch(/^\$argon2id\$/);
      expect(passwordHash).not.toContain(PASSWORD);
      await expect(argon2.verify(passwordHash, PASSWORD)).resolves.toBe(true);
      await expect(argon2.verify(passwordHash, 'WrongPass1')).resolves.toBe(false);
    });
  });

  // ------------------------------------------------------------------ login

  describe('login', () => {
    it('returns { accessToken, refreshToken, expiresIn, user } for valid credentials', async () => {
      const { result, sessionId, secret } = await loginAndCaptureSession();

      expect(result.expiresIn).toBe(ACCESS_TOKEN_TTL_SECONDS);
      expect(result.expiresIn).toBe(900);
      expect(result.user).toEqual({ id: 1, name: 'Maria Santos', email: EMAIL, role: ROLE_NAMES.USER });
      expect(result.refreshToken).toMatch(/^[0-9a-f-]{36}\.[0-9a-f]{64}$/);

      // Access token: signed with the access secret, payload { sub, role }, 15-minute lifetime
      const payload = await jwt.verifyAsync<{ sub: number; role: string; iat: number; exp: number }>(
        result.accessToken,
        { secret: ACCESS_SECRET },
      );
      expect(payload).toMatchObject({ sub: 1, role: ROLE_NAMES.USER });
      expect(payload.exp - payload.iat).toBe(900);

      // Only an Argon2id HASH of the secret is stored, linked to the session id
      const data = prisma.session.create.mock.calls[0][0].data;
      expect(data.sessionId).toBe(sessionId);
      expect(data.userId).toBe(1);
      expect(data.tokenHash).toMatch(/^\$argon2id\$/);
      expect(data.tokenHash).not.toContain(secret);
      expect(data.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6.9 * 24 * 3600 * 1000);
    });

    it('never exposes password_hash or token_hash in the response', async () => {
      const { result } = await loginAndCaptureSession();
      const json = JSON.stringify(result);
      expect(json).not.toMatch(/passwordHash|password_hash|tokenHash|token_hash|\$argon2/);
    });

    const failureCases: Array<[string, () => void, string]> = [
      ['the email is not found', () => void prisma.user.findUnique.mockResolvedValue(null), PASSWORD],
      ['the password is wrong', () => void prisma.user.findUnique.mockResolvedValue(userRow()), 'WrongPass1'],
      ['the account is inactive', () => void prisma.user.findUnique.mockResolvedValue(userRow({ isActive: false })), PASSWORD],
    ];

    it.each(failureCases)('throws the same generic 401 when %s', async (_label, arrange, password) => {
      arrange();

      const attempt = service.login({ email: EMAIL, password });
      await expect(attempt).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(attempt).rejects.toThrow(INVALID_CREDENTIALS);
      expect(prisma.session.create).not.toHaveBeenCalled();
    });
  });

  // ------------------------------------------------------------------ refresh rotation

  describe('refresh', () => {
    it('rotates the token: new pair issued and token_hash replaced in sessions', async () => {
      const { result, sessionId, storedHash } = await loginAndCaptureSession();
      prisma.session.deleteMany.mockClear();
      prisma.session.findUnique.mockResolvedValue(sessionRow(sessionId, storedHash));
      prisma.session.updateMany.mockResolvedValue({ count: 1 });

      // Wait 1.1s so the rotated JWT gets a new `iat` timestamp
      await new Promise((resolve) => setTimeout(resolve, 1100));

      const refreshed = await service.refresh({ refreshToken: result.refreshToken });

      expect(refreshed.expiresIn).toBe(900);
      expect(refreshed.refreshToken.startsWith(`${sessionId}.`)).toBe(true);
      expect(refreshed.refreshToken).not.toBe(result.refreshToken);
      expect(refreshed.accessToken).not.toBe(result.accessToken);
      await expect(jwt.verifyAsync(refreshed.accessToken, { secret: ACCESS_SECRET })).resolves.toMatchObject({ sub: 1 });

      const call = prisma.session.updateMany.mock.calls[0][0];
      expect(call.where).toEqual({ sessionId, tokenHash: storedHash }); // optimistic: only the exact old hash
      expect(call.data.tokenHash).toMatch(/^\$argon2id\$/);
      expect(call.data.tokenHash).not.toBe(storedHash);
      expect(call.data.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6.9 * 24 * 3600 * 1000);
      expect(prisma.session.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects a reused (already rotated) token with 401 and deletes the compromised session', async () => {
      const { result, sessionId, storedHash } = await loginAndCaptureSession();
      prisma.session.findUnique.mockResolvedValue(sessionRow(sessionId, storedHash));
      prisma.session.updateMany.mockResolvedValue({ count: 1 });
      await service.refresh({ refreshToken: result.refreshToken }); // legitimate rotation

      // The attacker replays the OLD token; the row now holds the NEW hash
      const rotatedHash: string = prisma.session.updateMany.mock.calls[0][0].data.tokenHash;
      prisma.session.findUnique.mockResolvedValue(sessionRow(sessionId, rotatedHash));
      prisma.session.deleteMany.mockClear();

      const replay = service.refresh({ refreshToken: result.refreshToken });
      await expect(replay).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(replay).rejects.toThrow(INVALID_REFRESH);
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { sessionId } });
      expect(prisma.session.updateMany).toHaveBeenCalledTimes(1); // no second rotation
    });

    it('rejects an expired session with 401 and deletes it', async () => {
      const { result, sessionId, storedHash } = await loginAndCaptureSession();
      prisma.session.findUnique.mockResolvedValue(
        sessionRow(sessionId, storedHash, { expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(service.refresh({ refreshToken: result.refreshToken })).rejects.toThrow(INVALID_REFRESH);
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { sessionId } });
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it('rejects (and deletes the session) when the user was deactivated', async () => {
      const { result, sessionId, storedHash } = await loginAndCaptureSession();
      prisma.session.findUnique.mockResolvedValue(
        sessionRow(sessionId, storedHash, { user: userRow({ isActive: false }) }),
      );

      await expect(service.refresh({ refreshToken: result.refreshToken })).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { sessionId } });
    });

    it('rejects a malformed token without touching the database', async () => {
      await expect(service.refresh({ refreshToken: 'not-a-valid-token' })).rejects.toThrow(INVALID_REFRESH);
      expect(prisma.session.findUnique).not.toHaveBeenCalled();
    });

    it('rejects an unknown session id', async () => {
      const { result } = await loginAndCaptureSession();
      prisma.session.findUnique.mockResolvedValue(null);

      await expect(service.refresh({ refreshToken: result.refreshToken })).rejects.toThrow(INVALID_REFRESH);
    });
  });

  // ------------------------------------------------------------------ logout

  describe('logout', () => {
    it('deletes only the caller\'s own session row', async () => {
      const { result, sessionId } = await loginAndCaptureSession();
      await service.logout(1, { refreshToken: result.refreshToken });
      expect(prisma.session.deleteMany).toHaveBeenLastCalledWith({ where: { sessionId, userId: 1 } });
    });
  });
});