import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Category } from '@prisma/client';
import { isUniqueViolation } from '../../common/utils/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

function toCategory(row: Category) {
  return { id: row.categoryId, name: row.categoryName, description: row.description };
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const rows = await this.prisma.category.findMany({ orderBy: { categoryName: 'asc' } });
    return rows.map(toCategory);
  }

  async findOne(id: number) {
    const row = await this.prisma.category.findUnique({ where: { categoryId: id } });
    if (!row) throw new NotFoundException('Category not found.');
    return toCategory(row);
  }

  async create(dto: CreateCategoryDto) {
    try {
      const row = await this.prisma.category.create({
        data: { categoryName: dto.name, description: dto.description },
      });
      return toCategory(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('A category with this name already exists.');
      throw error;
    }
  }

  async update(id: number, dto: UpdateCategoryDto) {
    await this.findOne(id);
    try {
      const row = await this.prisma.category.update({
        where: { categoryId: id },
        data: { categoryName: dto.name, description: dto.description },
      });
      return toCategory(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('A category with this name already exists.');
      throw error;
    }
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    const used = await this.prisma.destinationCategory.count({ where: { categoryId: id } });
    if (used > 0) {
      throw new ConflictException(
        `Cannot delete this category: ${used} destination${used === 1 ? ' still uses' : 's still use'} it.`,
      );
    }
    await this.prisma.category.delete({ where: { categoryId: id } });
  }
}
