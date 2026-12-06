import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * A merchant profile. Registration happens on-chain in merchant-registry; this
 * row mirrors the profile metadata and the running score stats exposed by the
 * API so public pages and the widget do not have to simulate Soroban calls.
 */
@Entity('merchants')
export class Merchant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Stellar account (G...) that owns this profile and signs merchant actions. */
  @Index('idx_merchants_address', { unique: true })
  @Column({ type: 'varchar', length: 56 })
  address!: string;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Index('idx_merchants_category')
  @Column({ type: 'varchar', length: 120, nullable: true })
  category!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  website!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  logoUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /** Hash pinned by merchant-registry `register`/`update_profile`. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  metadataHash!: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  metadataCid!: string | null;

  /** Denormalised stats, maintained from indexed reviews. */
  @Column({ type: 'int', default: 0 })
  reviewCount!: number;

  @Column({ type: 'int', default: 0 })
  ratingSum!: number;

  @Column({ type: 'int', default: 0 })
  responseCount!: number;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
