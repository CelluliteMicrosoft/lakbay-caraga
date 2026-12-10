import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @SkipThrottle() // platform health checks hit this repeatedly
  @Get()
  @ApiOperation({ summary: 'Liveness + database connectivity (200 ok, or 503 if the database is down)' })
  check() {
    return this.healthService.check();
  }
}
