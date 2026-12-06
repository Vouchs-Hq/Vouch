import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IndexerCursor } from '../database/entities';
import { MerchantsModule } from '../merchants/merchants.module';
import { ReceiptsModule } from '../receipts/receipts.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { IndexerController } from './indexer.controller';
import { IndexerService } from './indexer.service';

@Module({
  imports: [TypeOrmModule.forFeature([IndexerCursor]), MerchantsModule, ReceiptsModule, ReviewsModule],
  controllers: [IndexerController],
  providers: [IndexerService],
  exports: [IndexerService],
})
export class IndexerModule {}
