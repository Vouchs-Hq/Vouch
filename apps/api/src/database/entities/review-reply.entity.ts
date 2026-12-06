import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Review } from './review.entity';

/** A public merchant reply. Replies are additive: a review is never replaced. */
@Entity('review_replies')
export class ReviewReply {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_review_replies_review', { unique: true })
  @Column({ type: 'uuid' })
  reviewId!: string;

  @ManyToOne(() => Review, (review) => review.replies, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'review_id' })
  review?: Review;

  @Column({ type: 'varchar', length: 56 })
  merchantAddress!: string;

  @Column({ type: 'varchar', length: 64 })
  responseHash!: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  responseCid!: string | null;

  @Column({ type: 'text', nullable: true })
  response!: string | null;

  @Index('idx_review_replies_tx_hash', { unique: true })
  @Column({ type: 'varchar', length: 72 })
  txHash!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
