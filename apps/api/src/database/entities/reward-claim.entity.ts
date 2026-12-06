import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Review } from './review.entity';

/** A rating-neutral reward claimed by a reviewer from the merchant's pool. */
@Entity('reward_claims')
export class RewardClaim {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_reward_claims_review', { unique: true })
  @Column({ type: 'uuid' })
  reviewId!: string;

  @ManyToOne(() => Review, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'review_id' })
  review?: Review;

  @Column({ type: 'varchar', length: 56 })
  buyerAddress!: string;

  @Column({ type: 'varchar', length: 40 })
  amount!: string;

  @Index('idx_reward_claims_tx_hash', { unique: true })
  @Column({ type: 'varchar', length: 72 })
  txHash!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  claimedAt!: Date;
}
