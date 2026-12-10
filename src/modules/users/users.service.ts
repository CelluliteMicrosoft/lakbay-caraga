import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { ARGON2_OPTIONS, ROLE_NAMES } from '../../common/constants/app.constants';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { USER_SELECT, UserResponse, toUserResponse } from './user.select';

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  /** Defaults to the "Registered User" role */
  roleId?: number;
}

/** Session metadata only; token_hash is never selected. */
const SESSION_META_SELECT = { sessionId: true, createdAt: true, expiresAt: true } satisfies Prisma.SessionSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- shared

  /** Used by AuthService.register and POST /api/users. */
  async createUser(input: CreateUserInput): Promise<UserResponse> {
    const roleId = await this.resolveRoleId(input.roleId);
    const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);

    try {
      const user = await this.prisma.user.create({
        data: { name: input.name, email: input.email, passwordHash, roleId },
        select: USER_SELECT,
      });
      return toUserResponse(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email is already registered.');
      }
      throw error;
    }
  }

  // ---------------------------------------------------------------- /me

  async getMe(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { userId },
      select: {
        ...USER_SELECT,
        sessions: {
          where: { expiresAt: { gt: new Date() } },
          orderBy: { createdAt: 'desc' },
          select: SESSION_META_SELECT,
        },
      },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Account is not available');

    return {
      ...toUserResponse(user),
      sessions: user.sessions.map((s) => ({ id: s.sessionId, createdAt: s.createdAt, expiresAt: s.expiresAt })),
    };
  }

  async updateMe(userId: number, dto: UpdateMeDto): Promise<UserResponse> {
    if (dto.name === undefined && dto.password === undefined) {
      throw new BadRequestException('Provide a name and/or a new password to update.');
    }

    const current = await this.prisma.user.findUnique({ where: { userId } });
    if (!current || !current.isActive) throw new UnauthorizedException('Account is not available');

    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;

    const changingPassword = dto.password !== undefined;
    if (changingPassword) {
      if (!dto.currentPassword) throw new BadRequestException('currentPassword is required to change the password.');
      const matches = await argon2.verify(current.passwordHash, dto.currentPassword).catch(() => false);
      if (!matches) throw new BadRequestException('Current password is incorrect.');
      data.passwordHash = await argon2.hash(dto.password as string, ARGON2_OPTIONS);
    }

    const [user] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { userId }, data, select: USER_SELECT }),
      // A password change revokes every refresh session (other devices must log in again)
      ...(changingPassword ? [this.prisma.session.deleteMany({ where: { userId } })] : []),
    ]);
    return toUserResponse(user);
  }

  /** RA 10173 right to erasure: deactivate + anonymize personal fields, keep bookings/reviews rows. */
  async deleteMe(userId: number): Promise<void> {
    const current = await this.prisma.user.findUnique({ where: { userId }, select: { userId: true, isActive: true } });
    if (!current || !current.isActive) throw new UnauthorizedException('Account is not available');

    // Unrecoverable credential: hash of a random value nobody knows
    const unusablePasswordHash = await argon2.hash(randomBytes(32).toString('hex'), ARGON2_OPTIONS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { userId },
        data: {
          isActive: false,
          name: 'Deleted User',
          email: `deleted-${userId}@anonymized.invalid`,
          passwordHash: unusablePasswordHash,
        },
      }),
      this.prisma.session.deleteMany({ where: { userId } }),
    ]);
  }

  // ---------------------------------------------------------------- admin

  async findAll(query: QueryUsersDto): Promise<PaginatedResult<UserResponse>> {
    const where: Prisma.UserWhereInput = {};
    if (query.role) where.role = { roleName: query.role };
    if (query.isActive !== undefined) where.isActive = query.isActive;

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { userId: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return paginate(rows.map(toUserResponse), total, query.page, query.limit);
  }

  async findOne(id: number): Promise<UserResponse> {
    const user = await this.prisma.user.findUnique({ where: { userId: id }, select: USER_SELECT });
    if (!user) throw new NotFoundException('User not found.');
    return toUserResponse(user);
  }

  async create(dto: CreateUserDto): Promise<UserResponse> {
    return this.createUser({ name: dto.name, email: dto.email, password: dto.password, roleId: dto.roleId });
  }

  async update(id: number, dto: UpdateUserDto, actorId: number): Promise<UserResponse> {
    if (dto.roleId === undefined && dto.isActive === undefined) {
      throw new BadRequestException('Provide roleId and/or isActive to update.');
    }
    this.assertNotSelf(id, actorId);
    await this.assertExists(id);

    const data: Prisma.UserUpdateInput = {};
    if (dto.roleId !== undefined) {
      await this.resolveRoleId(dto.roleId);
      data.role = { connect: { roleId: dto.roleId } };
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    // Deactivation or a role change revokes sessions so stale roles cannot be refreshed
    const revokeSessions = dto.isActive === false || dto.roleId !== undefined;

    const [user] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { userId: id }, data, select: USER_SELECT }),
      ...(revokeSessions ? [this.prisma.session.deleteMany({ where: { userId: id } })] : []),
    ]);
    return toUserResponse(user);
  }

  /** Soft delete: is_active = false and revoke sessions (no anonymization; that is the user's own right). */
  async remove(id: number, actorId: number): Promise<void> {
    this.assertNotSelf(id, actorId);
    await this.assertExists(id);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { userId: id }, data: { isActive: false } }),
      this.prisma.session.deleteMany({ where: { userId: id } }),
    ]);
  }

  // ---------------------------------------------------------------- helpers

  private assertNotSelf(id: number, actorId: number): void {
    if (id === actorId) {
      throw new ForbiddenException('You cannot change your own role or status here. Use /api/users/me instead.');
    }
  }

  private async assertExists(id: number): Promise<void> {
    const exists = await this.prisma.user.findUnique({ where: { userId: id }, select: { userId: true } });
    if (!exists) throw new NotFoundException('User not found.');
  }

  private async resolveRoleId(roleId?: number): Promise<number> {
    if (roleId === undefined) {
      const role = await this.prisma.role.findUnique({ where: { roleName: ROLE_NAMES.USER } });
      if (!role) throw new InternalServerErrorException('Role configuration is missing. Run the database seed.');
      return role.roleId;
    }
    const role = await this.prisma.role.findUnique({ where: { roleId } });
    if (!role) throw new BadRequestException('roleId does not match an existing role.');
    return role.roleId;
  }
}
