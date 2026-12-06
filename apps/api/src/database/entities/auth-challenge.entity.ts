import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** A SEP-10 challenge that was issued, used to reject replays. */
@Entity('auth_challenges')
export class AuthChallenge {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 56 })
  account!: string;

  @Index('idx_auth_challenges_tx_hash', { unique: true })
  @Column({ type: 'varchar', length: 110 })
  txHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
