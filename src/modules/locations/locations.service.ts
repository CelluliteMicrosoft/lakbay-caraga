import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isUniqueViolation } from '../../common/utils/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateMunicipalityDto, MunicipalityQueryDto, UpdateMunicipalityDto } from './dto/municipality.dto';
import { CreateProvinceDto, UpdateProvinceDto } from './dto/province.dto';

type MunicipalityRow = Prisma.MunicipalityGetPayload<{ include: { province: true } }>;

function toMunicipality(row: MunicipalityRow) {
  return {
    id: row.municipalityId,
    name: row.municipalityName,
    provinceId: row.provinceId,
    provinceName: row.province.provinceName,
  };
}

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  // ------------------------------------------------------------ provinces

  async findAllProvinces() {
    const rows = await this.prisma.province.findMany({ orderBy: { provinceName: 'asc' } });
    return rows.map((p) => ({ id: p.provinceId, name: p.provinceName }));
  }

  async findProvince(id: number) {
    const row = await this.prisma.province.findUnique({
      where: { provinceId: id },
      include: { municipalities: { orderBy: { municipalityName: 'asc' } } },
    });
    if (!row) throw new NotFoundException('Province not found.');
    return {
      id: row.provinceId,
      name: row.provinceName,
      municipalities: row.municipalities.map((m) => ({ id: m.municipalityId, name: m.municipalityName })),
    };
  }

  async createProvince(dto: CreateProvinceDto) {
    try {
      const row = await this.prisma.province.create({ data: { provinceName: dto.name } });
      return { id: row.provinceId, name: row.provinceName };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('A province with this name already exists.');
      throw error;
    }
  }

  async updateProvince(id: number, dto: UpdateProvinceDto) {
    await this.assertProvinceExists(id);
    try {
      const row = await this.prisma.province.update({
        where: { provinceId: id },
        data: { provinceName: dto.name },
      });
      return { id: row.provinceId, name: row.provinceName };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('A province with this name already exists.');
      throw error;
    }
  }

  async removeProvince(id: number): Promise<void> {
    await this.assertProvinceExists(id);
    const municipalities = await this.prisma.municipality.count({ where: { provinceId: id } });
    if (municipalities > 0) {
      throw new ConflictException(
        `Cannot delete this province: ${municipalities} municipalit${municipalities === 1 ? 'y still references' : 'ies still reference'} it.`,
      );
    }
    await this.prisma.province.delete({ where: { provinceId: id } });
  }

  // ------------------------------------------------------------ municipalities

  async findAllMunicipalities(query: MunicipalityQueryDto) {
    const rows = await this.prisma.municipality.findMany({
      where: query.provinceId !== undefined ? { provinceId: query.provinceId } : undefined,
      include: { province: true },
      orderBy: [{ municipalityName: 'asc' }, { municipalityId: 'asc' }],
    });
    return rows.map(toMunicipality);
  }

  async findMunicipality(id: number) {
    const row = await this.prisma.municipality.findUnique({
      where: { municipalityId: id },
      include: { province: true },
    });
    if (!row) throw new NotFoundException('Municipality not found.');
    return toMunicipality(row);
  }

  async createMunicipality(dto: CreateMunicipalityDto) {
    await this.assertProvinceForBody(dto.provinceId);
    try {
      const row = await this.prisma.municipality.create({
        data: { provinceId: dto.provinceId, municipalityName: dto.name },
        include: { province: true },
      });
      return toMunicipality(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This province already has a municipality with that name.');
      }
      throw error;
    }
  }

  async updateMunicipality(id: number, dto: UpdateMunicipalityDto) {
    const existing = await this.prisma.municipality.findUnique({ where: { municipalityId: id } });
    if (!existing) throw new NotFoundException('Municipality not found.');
    if (dto.provinceId !== undefined) await this.assertProvinceForBody(dto.provinceId);

    try {
      const row = await this.prisma.municipality.update({
        where: { municipalityId: id },
        data: { provinceId: dto.provinceId, municipalityName: dto.name },
        include: { province: true },
      });
      return toMunicipality(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This province already has a municipality with that name.');
      }
      throw error;
    }
  }

  async removeMunicipality(id: number): Promise<void> {
    const existing = await this.prisma.municipality.findUnique({ where: { municipalityId: id } });
    if (!existing) throw new NotFoundException('Municipality not found.');

    const destinations = await this.prisma.destination.count({ where: { municipalityId: id } });
    if (destinations > 0) {
      throw new ConflictException(
        `Cannot delete this municipality: ${destinations} destination${destinations === 1 ? ' still references' : 's still reference'} it.`,
      );
    }
    await this.prisma.municipality.delete({ where: { municipalityId: id } });
  }

  // ------------------------------------------------------------ helpers

  private async assertProvinceExists(id: number): Promise<void> {
    const exists = await this.prisma.province.findUnique({ where: { provinceId: id }, select: { provinceId: true } });
    if (!exists) throw new NotFoundException('Province not found.');
  }

  private async assertProvinceForBody(provinceId: number): Promise<void> {
    const exists = await this.prisma.province.findUnique({ where: { provinceId }, select: { provinceId: true } });
    if (!exists) throw new BadRequestException('provinceId does not match an existing province.');
  }
}
