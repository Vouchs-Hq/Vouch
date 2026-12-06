import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Merchant,
  Receipt,
  Review,
  ReviewReply,
  ReviewRevision,
  ReviewText,
  RewardClaim,
} from '../database/entities';
import { ModerationModule } from '../moderation/moderation.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Review, ReviewRevision, ReviewReply, ReviewText, Receipt, Merchant, RewardClaim]),
    ModerationModule,
    WebhooksModule,
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
