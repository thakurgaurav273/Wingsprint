import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { Public } from './common/decorators';

@Controller()
export class AppController {
  constructor(private readonly dataSource: DataSource) {}

  /** Liveness + database readiness. */
  @Public()
  @SkipThrottle()
  @Get('health')
  async health() {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({
        code: 'DB_UNAVAILABLE',
        message: 'Database unavailable',
      });
    }
    return { status: 'ok', database: 'up' };
  }
}
