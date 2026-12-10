import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Lightweight liveness + database check used by Render's health check. */
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      this.logger.error('Health check failed: database unreachable', error instanceof Error ? error.stack : String(error));
      // 503 through the global filter's uniform error envelope (no connection details leak)
      throw new ServiceUnavailableException('Database is unreachable.');
    }
    return { status: 'ok', database: 'connected', timestamp: new Date().toISOString() };
  }
}
