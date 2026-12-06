import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators/public.decorator';
import { IndexerService } from '../indexer/indexer.service';
import { SorobanService } from '../stellar/soroban.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly indexer: IndexerService,
    private readonly soroban: SorobanService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness and dependency status' })
  async check() {
    let database: 'up' | 'down' = 'up';
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      database = 'down';
    }

    const indexer = this.indexer.status();

    return {
      status: database === 'up' ? 'ok' : 'degraded',
      uptime: Math.round(process.uptime()),
      database,
      contracts: this.soroban.contractIds().length,
      indexer: {
        enabled: indexer.enabled,
        lastRunAt: indexer.lastRunAt,
        lastError: indexer.lastError,
      },
      time: new Date().toISOString(),
    };
  }
}
