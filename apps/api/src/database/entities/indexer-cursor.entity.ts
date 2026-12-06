import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** How far the indexer has consumed events for each contract. */
@Entity('indexer_cursors')
export class IndexerCursor {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  contractId!: string;

  @Column({ type: 'int' })
  lastLedger!: number;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
