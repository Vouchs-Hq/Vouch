import { Module } from '@nestjs/common';
import { MerchantsModule } from '../merchants/merchants.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { WidgetController } from './widget.controller';
import { WidgetService } from './widget.service';

@Module({
  imports: [MerchantsModule, ReviewsModule],
  controllers: [WidgetController],
  providers: [WidgetService],
})
export class WidgetModule {}
