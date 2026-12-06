import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Merchant } from './merchant.entity';

/** An on-chain payment receipt created by receipt-checkout `pay`. */
@Entity('receipts')
export class Receipt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** The u64 receipt id assigned by the contract, kept as a string. */
  @Index('idx_receipts_on_chain_id', { unique: true })
  @Column({ type: 'varchar', length: 32 })
  onChainId!: string;

  @Index('idx_receipts_merchant')
  @Column({ type: 'uuid' })
  merchantId!: string;

  @ManyToOne(() => Merchant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'merchant_id' })
  merchant?: Merchant;

  @Index('idx_receipts_buyer')
  @Column({ type: 'varchar', length: 56 })
  buyerAddress!: string;

  /** Amount in token base units (stroops of the USDC asset), as a string. */
  @Column({ type: 'varchar', length: 40 })
  amount!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  orderRef!: string | null;

  @Index('idx_receipts_tx_hash', { unique: true })
  @Column({ type: 'varchar', length: 72 })
  txHash!: string;

  @Column({ type: 'int', nullable: true })
  ledger!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
