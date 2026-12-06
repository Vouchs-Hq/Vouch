import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Review } from './review.entity';

export type ModerationReason = 'spam' | 'abuse' | 'personal_data' | 'off_topic' | 'other';
export type ModerationStatus = 'open' | 'hidden' | 'dismissed';

/**
 * A flag against a review. Resolving a flag hides the review from public
 * listings; the on-chain review and its receipt are never touched.
 */
@Entity('moderation_flags')
export class ModerationFlag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_moderation_flags_review')
  @Column({ type: 'uuid' })
  reviewId!: string;

  @ManyToOne(() => Review, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'review_id' })
  review?: Review;

  @Column({ type: 'varchar', length: 56, nullable: true })
  reporterAddress!: string | null;

  @Column({ type: 'varchar', length: 32 })
  reason!: ModerationReason;

  @Column({ type: 'text', nullable: true })
  details!: string | null;

  @Index('idx_moderation_flags_status')
  @Column({ type: 'varchar', length: 16, default: 'open' })
  status!: ModerationStatus;

  @Column({ type: 'text', nullable: true })
  resolutionNote!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;
}
