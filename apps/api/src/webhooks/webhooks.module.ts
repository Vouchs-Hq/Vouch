import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Merchant, Webhook, WebhookDelivery } from '../database/entities';
import { MerchantResolver, WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [TypeOrmModule.forFeature([Webhook, WebhookDelivery, Merchant])],
  controllers: [WebhooksController],
  providers: [WebhooksService, MerchantResolver],
  exports: [WebhooksService],
})
export class WebhooksModule {}
