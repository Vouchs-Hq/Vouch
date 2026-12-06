import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Off-chain review body, addressed by the hash that goes on-chain. */
@Entity('review_texts')
export class ReviewText {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** sha256 of the UTF-8 body, hex encoded: this is the on-chain body_hash. */
  @Index('idx_review_texts_hash', { unique: true })
  @Column({ type: 'varchar', length: 64 })
  hash!: string;

  /** IPFS CID when a pinning service is configured, otherwise a local ref. */
  @Column({ type: 'varchar', length: 160, nullable: true })
  cid!: string | null;

  @Column({ type: 'text' })
  content!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
