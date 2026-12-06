import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomSecret, signWebhookPayload } from '../common/utils/crypto.util';
import { WebhookDelivery, Webhook } from '../database/entities';
import type { CreateWebhookDto, UpdateWebhookDto } from './dto/webhook.dto';

const DELIVERY_TIMEOUT_MS = 5_000;
const MAX_ATTEMPTS = 3;

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    @InjectRepository(Webhook) private readonly webhooks: Repository<Webhook>,
    @InjectRepository(WebhookDelivery) private readonly deliveryRepo: Repository<WebhookDelivery>,
  ) {}

  async list(merchantId: string) {
    const rows = await this.webhooks.find({ where: { merchantId }, order: { createdAt: 'DESC' } });
    return rows.map((row) => this.toResponse(row));
  }

  async create(merchantId: string, dto: CreateWebhookDto) {
    const existing = await this.webhooks.findOne({ where: { merchantId, url: dto.url } });
    if (existing) {
      return this.toResponse(existing);
    }
    const webhook = this.webhooks.create({
      merchantId,
      url: dto.url,
      events: dto.events ?? ['review.created'],
      secret: dto.secret ?? randomSecret(32),
      active: true,
    });
    return this.toResponse(await this.webhooks.save(webhook));
  }

  async update(merchantId: string, id: string, dto: UpdateWebhookDto) {
    const webhook = await this.requireOwned(merchantId, id);
    Object.assign(webhook, {
      url: dto.url ?? webhook.url,
      events: dto.events ?? webhook.events,
      active: dto.active ?? webhook.active,
    });
    return this.toResponse(await this.webhooks.save(webhook));
  }

  async remove(merchantId: string, id: string) {
    const webhook = await this.requireOwned(merchantId, id);
    await this.webhooks.remove(webhook);
    return { deleted: true, id };
  }

  async deliveries(merchantId: string, id: string) {
    await this.requireOwned(merchantId, id);
    const rows = await this.deliveryRepo.find({ where: { webhookId: id }, order: { createdAt: 'DESC' }, take: 50 });
    return rows.map((row) => ({
      id: row.id,
      event: row.event,
      status: row.status,
      attempts: row.attempts,
      responseStatus: row.responseStatus,
      lastError: row.lastError,
      createdAt: row.createdAt,
      deliveredAt: row.deliveredAt,
    }));
  }

  async sendTest(merchantId: string, id: string) {
    const webhook = await this.requireOwned(merchantId, id);
    const delivery = await this.deliveryRepo.save(
      this.deliveryRepo.create({
        webhookId: webhook.id,
        event: 'webhook.test',
        payload: { event: 'webhook.test', merchantId, sentAt: new Date().toISOString() },
        status: 'pending',
      }),
    );
    await this.attempt(webhook, delivery);
    return { id: delivery.id, status: delivery.status, responseStatus: delivery.responseStatus };
  }

  /**
   * Fan-out a merchant event to every matching webhook. Delivery is fire and
   * forget: failures are recorded and surfaced on the webhook's deliveries.
   */
  async dispatch(merchantId: string, event: string, payload: Record<string, unknown>): Promise<void> {
    const hooks = await this.webhooks.find({ where: { merchantId, active: true } });
    const matching = hooks.filter((hook) => hook.events.includes(event));
    if (matching.length === 0) {
      return;
    }

    const body = { event, merchantId, createdAt: new Date().toISOString(), data: payload };

    for (const hook of matching) {
      const delivery = await this.deliveryRepo.save(
        this.deliveryRepo.create({ webhookId: hook.id, event, payload: body, status: 'pending' }),
      );
      void this.attempt(hook, delivery);
    }
  }

  private async attempt(webhook: Webhook, delivery: WebhookDelivery): Promise<void> {
    const body = JSON.stringify(delivery.payload);
    const signature = signWebhookPayload(webhook.secret, body);

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      delivery.attempts = attempt;
      try {
        const response = await fetch(webhook.url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'user-agent': 'Vouch-Webhooks/1.0',
            'x-vouch-event': delivery.event,
            'x-vouch-signature': signature,
            'x-vouch-delivery': delivery.id,
          },
          body,
          signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
        });

        delivery.responseStatus = response.status;
        if (response.ok) {
          delivery.status = 'delivered';
          delivery.deliveredAt = new Date();
          delivery.lastError = null;
          await this.deliveryRepo.save(delivery);
          return;
        }
        delivery.lastError = `Endpoint responded ${response.status}`;
      } catch (error) {
        delivery.lastError = (error as Error).message;
      }

      if (attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
      }
    }

    delivery.status = 'failed';
    await this.deliveryRepo.save(delivery);
    this.logger.warn(`Webhook ${webhook.id} failed after ${MAX_ATTEMPTS} attempts: ${delivery.lastError ?? 'unknown'}`);
  }

  private async requireOwned(merchantId: string, id: string): Promise<Webhook> {
    const webhook = await this.webhooks.findOne({ where: { id, merchantId } });
    if (!webhook) {
      throw new NotFoundException('Webhook not found');
    }
    return webhook;
  }

  private toResponse(webhook: Webhook) {
    return {
      id: webhook.id,
      merchantId: webhook.merchantId,
      url: webhook.url,
      events: webhook.events,
      active: webhook.active,
      secret: webhook.secret,
      createdAt: webhook.createdAt,
      updatedAt: webhook.updatedAt,
    };
  }
}
