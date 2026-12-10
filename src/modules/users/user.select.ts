import { Prisma } from '@prisma/client';

/** Public columns only. passwordHash is never selected for responses. */
export const USER_SELECT = {
  userId: true,
  name: true,
  email: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  role: { select: { roleId: true, roleName: true } },
} satisfies Prisma.UserSelect;

export type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

export interface UserResponse {
  id: number;
  name: string;
  email: string;
  role: string;
  roleId: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toUserResponse(user: UserRow): UserResponse {
  return {
    id: user.userId,
    name: user.name,
    email: user.email,
    role: user.role.roleName,
    roleId: user.role.roleId,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
