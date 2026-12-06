import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Merchant } from './merchant.entity';

export const WEBHOOK_EVENTS = ['review.created', 'review.edited', 'review.replied', 'reward.claimed'] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/** A merchant-owned endpoint notified when new review activity is indexed. */
@Entity('webhooks')
export class Webhook {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_webhooks_merchant')
  @Column({ type: 'uuid' })
  merchantId!: string;

  @ManyToOne(() => Merchant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'merchant_id' })
  merchant?: Merchant;

  @Column({ type: 'varchar', length: 500 })
  url!: string;

  /** HMAC-SHA256 key used to sign deliveries (x-vouch-signature). */
  @Column({ type: 'varchar', length: 80 })
  secret!: string;

  @Column({ type: 'text', array: true, default: () => "ARRAY['review.created']::text[]" })
  events!: string[];

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
