import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<{ id: number; name: string }[]> {
    const roles = await this.prisma.role.findMany({ orderBy: { roleId: 'asc' } });
    return roles.map((role) => ({ id: role.roleId, name: role.roleName }));
  }
}
