import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Merchant } from './merchant.entity';
import { Receipt } from './receipt.entity';
import { ReviewReply } from './review-reply.entity';
import { ReviewRevision } from './review-revision.entity';

export type ReviewStatus = 'published' | 'hidden';

/** A verified review: one per receipt, tied to the buyer who paid. */
@Entity('reviews')
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** u64 review id from review-registry, nullable until the event is indexed. */
  @Index('idx_reviews_on_chain_id', { unique: true })
  @Column({ type: 'varchar', length: 32, nullable: true })
  onChainId!: string | null;

  @Index('idx_reviews_merchant')
  @Column({ type: 'uuid' })
  merchantId!: string;

  @ManyToOne(() => Merchant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'merchant_id' })
  merchant?: Merchant;

  /** One review per receipt, enforced by the database as well as the contract. */
  @Index('idx_reviews_receipt', { unique: true })
  @Column({ type: 'uuid' })
  receiptId!: string;

  @ManyToOne(() => Receipt, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'receipt_id' })
  receipt?: Receipt;

  @Index('idx_reviews_buyer')
  @Column({ type: 'varchar', length: 56 })
  buyerAddress!: string;

  @Column({ type: 'smallint' })
  rating!: number;

  @Column({ type: 'varchar', length: 64 })
  bodyHash!: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  textCid!: string | null;

  @Column({ type: 'text', nullable: true })
  text!: string | null;

  /** Moderation hides reviews here; on-chain data is never erased. */
  @Index('idx_reviews_status')
  @Column({ type: 'varchar', length: 16, default: 'published' })
  status!: ReviewStatus;

  @Column({ type: 'int', default: 0 })
  editCount!: number;

  @Index('idx_reviews_tx_hash', { unique: true })
  @Column({ type: 'varchar', length: 72 })
  txHash!: string;

  @Column({ type: 'int', nullable: true })
  ledger!: number | null;

  @OneToMany(() => ReviewRevision, (revision) => revision.review)
  revisions?: ReviewRevision[];

  @OneToMany(() => ReviewReply, (reply) => reply.review)
  replies?: ReviewReply[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
