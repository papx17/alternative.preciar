import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthResponse, HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check API and PostgreSQL database connectivity' })
  @ApiResponse({ status: 200, description: 'Service and database healthy' })
  @ApiResponse({ status: 503, description: 'Database unavailable' })
  check(): Promise<HealthResponse> {
    return this.healthService.check();
  }
}
