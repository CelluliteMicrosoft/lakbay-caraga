import * as argon2 from 'argon2';

export const ROLE_NAMES = {
  USER: 'Registered User',
  ADMIN: 'Tourism Staff / Admin',
} as const;

export type RoleName = (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES];

export const ROLE_NAME_VALUES: RoleName[] = Object.values(ROLE_NAMES);

/** 15-minute stateless access token */
export const ACCESS_TOKEN_TTL_SECONDS = 900;

/** 7-day rotating refresh session */
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Argon2id with OWASP-recommended minimum parameters (matches prisma/seed.ts) */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id as 2, // 2 = argon2id; the cast keeps the literal type
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};
