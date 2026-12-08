import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { HealthStatusData } from '@vocab/shared';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../database/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check(): Promise<HealthStatusData> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Không thể kết nối cơ sở dữ liệu MySQL',
        details: { database: 'down' },
      });
    }

    return {
      status: 'ok',
      service: 'personal-vocab-api',
      version: '1.0.0',
      database: 'up',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
