import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Review } from './review.entity';

/** The previous state of a review, preserved whenever the buyer edits it. */
@Entity('review_revisions')
export class ReviewRevision {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_review_revisions_review')
  @Column({ type: 'uuid' })
  reviewId!: string;

  @ManyToOne(() => Review, (review) => review.revisions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'review_id' })
  review?: Review;

  @Column({ type: 'smallint' })
  rating!: number;

  @Column({ type: 'varchar', length: 64 })
  bodyHash!: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  textCid!: string | null;

  @Index('idx_review_revisions_tx_hash', { unique: true })
  @Column({ type: 'varchar', length: 72 })
  txHash!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
