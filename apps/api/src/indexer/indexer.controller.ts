import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { AdminApiKeyGuard } from '../common/guards/admin-api-key.guard';
import { IndexerService } from './indexer.service';

@ApiTags('indexer')
@ApiHeader({ name: 'x-admin-key', description: 'Admin API key', required: true })
@Public()
@UseGuards(AdminApiKeyGuard)
@Controller('indexer')
export class IndexerController {
  constructor(private readonly indexer: IndexerService) {}

  @Get('status')
  @ApiOperation({ summary: 'Indexer state: contracts, cursor progress and last errors' })
  status() {
    return this.indexer.status();
  }

  @Post('sync')
  @HttpCode(200)
  @ApiOperation({ summary: 'Run one event ingestion pass now' })
  sync() {
    return this.indexer.runOnce();
  }
}
