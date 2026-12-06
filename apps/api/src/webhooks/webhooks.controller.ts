import { Body, Controller, Delete, Get, Injectable, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CurrentAccount } from '../common/decorators/current-account.decorator';
import { Merchant } from '../database/entities';
import { CreateWebhookDto, UpdateWebhookDto } from './dto/webhook.dto';
import { WebhooksService } from './webhooks.service';

@Injectable()
export class MerchantResolver {
  constructor(@InjectRepository(Merchant) private readonly merchants: Repository<Merchant>) {}

  async require(account: string): Promise<Merchant> {
    const merchant = await this.merchants.findOne({ where: { address: account } });
    if (!merchant) {
      throw new NotFoundException('Create a merchant profile before managing webhooks');
    }
    return merchant;
  }
}

@ApiTags('webhooks')
@ApiBearerAuth()
@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly webhooks: WebhooksService,
    private readonly merchants: MerchantResolver,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List your webhook endpoints' })
  async list(@CurrentAccount() account: string) {
    const merchant = await this.merchants.require(account);
    return this.webhooks.list(merchant.id);
  }

  @Post()
  @ApiOperation({ summary: 'Register a webhook for review events (secret returned for signing)' })
  async create(@Body() dto: CreateWebhookDto, @CurrentAccount() account: string) {
    const merchant = await this.merchants.require(account);
    return this.webhooks.create(merchant.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a webhook endpoint, its events or pause it' })
  async update(@Param('id') id: string, @Body() dto: UpdateWebhookDto, @CurrentAccount() account: string) {
    const merchant = await this.merchants.require(account);
    return this.webhooks.update(merchant.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a webhook endpoint' })
  async remove(@Param('id') id: string, @CurrentAccount() account: string) {
    const merchant = await this.merchants.require(account);
    return this.webhooks.remove(merchant.id, id);
  }

  @Get(':id/deliveries')
  @ApiOperation({ summary: 'Recent delivery attempts for a webhook' })
  async deliveries(@Param('id') id: string, @CurrentAccount() account: string) {
    const merchant = await this.merchants.require(account);
    return this.webhooks.deliveries(merchant.id, id);
  }

  @Post(':id/test')
  @ApiOperation({ summary: 'Send a test delivery to a webhook' })
  async test(@Param('id') id: string, @CurrentAccount() account: string) {
    const merchant = await this.merchants.require(account);
    return this.webhooks.sendTest(merchant.id, id);
  }
}
