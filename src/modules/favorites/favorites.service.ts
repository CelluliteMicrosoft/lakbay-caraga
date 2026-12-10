import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isUniqueViolation } from '../../common/utils/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { DESTINATION_SUMMARY_INCLUDE, toDestinationSummary } from '../destinations/destination.mapper';
import { CreateFavoriteDto } from './dto/create-favorite.dto';

const FAVORITE_INCLUDE = { destination: { include: DESTINATION_SUMMARY_INCLUDE } } as const;

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Strict isolation: every query is scoped to the authenticated user's id. */
  async findAll(userId: number) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId, destination: { status: 'active' } },
      include: FAVORITE_INCLUDE,
      orderBy: { savedAt: 'desc' },
    });
    return rows.map((row) => ({ savedAt: row.savedAt, destination: toDestinationSummary(row.destination) }));
  }

  async create(userId: number, dto: CreateFavoriteDto) {
    const destination = await this.prisma.destination.findFirst({
      where: { destinationId: dto.destinationId, status: 'active' },
      select: { destinationId: true },
    });
    if (!destination) throw new NotFoundException('Destination not found.');

    try {
      const row = await this.prisma.favorite.create({
        data: { userId, destinationId: dto.destinationId },
        include: FAVORITE_INCLUDE,
      });
      return { savedAt: row.savedAt, destination: toDestinationSummary(row.destination) };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('This destination is already in your favorites.');
      throw error;
    }
  }

  async remove(userId: number, destinationId: number): Promise<void> {
    const { count } = await this.prisma.favorite.deleteMany({ where: { userId, destinationId } });
    if (count === 0) throw new NotFoundException('This destination is not in your favorites.');
  }
}
