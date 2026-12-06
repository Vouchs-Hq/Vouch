import { Injectable } from '@nestjs/common';
import { MerchantsService } from '../merchants/merchants.service';
import { ReviewsService } from '../reviews/reviews.service';
import { ListReviewsQueryDto } from '../reviews/dto/review.dto';

const maskAddress = (address: string): string => `${address.slice(0, 4)}…${address.slice(-4)}`;

@Injectable()
export class WidgetService {
  constructor(
    private readonly merchants: MerchantsService,
    private readonly reviews: ReviewsService,
  ) {}

  /** Everything the embeddable widget needs in one cached call. */
  async forMerchant(idOrAddress: string, limit = 5, minRating?: number) {
    const merchant = await this.merchants.findEntity(idOrAddress);

    const query: ListReviewsQueryDto = Object.assign(new ListReviewsQueryDto(), {
      page: 1,
      limit: Math.min(Math.max(limit, 1), 20),
      sort: 'newest' as const,
      status: 'published' as const,
    });

    const reviews = await this.reviews.listForMerchant(merchant.id, query);
    const profile = await this.merchants.findOne(merchant.id);

    return {
      merchant: {
        id: merchant.id,
        name: merchant.name,
        address: merchant.address,
        category: merchant.category,
        website: merchant.website,
        logoUrl: merchant.logoUrl,
        score: profile.score,
      },
      reviews: reviews.items
        .filter((review) => (minRating ? review.rating >= minRating : true))
        .map((review) => ({
          id: review.id,
          rating: review.rating,
          text: review.text,
          buyer: maskAddress(review.buyer),
          verified: true,
          createdAt: review.createdAt,
          reply: review.reply ? { response: review.reply.response, createdAt: review.reply.createdAt } : null,
        })),
      generatedAt: new Date().toISOString(),
    };
  }
}
