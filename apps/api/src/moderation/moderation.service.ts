import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { paginate } from '../common/dto/pagination.dto';
import { isNumericId, isUuid } from '../common/utils/identifiers.util';
import { Merchant, ModerationFlag, Review, ReviewReply, type ReviewStatus } from '../database/entities';
import type { ReportReviewDto } from '../reviews/dto/review.dto';
import type { ModerationQueueQueryDto, ModerateReviewDto, ResolveFlagDto } from './dto/moderation.dto';

@Injectable()
export class ModerationService {
  constructor(
    @InjectRepository(ModerationFlag) private readonly flags: Repository<ModerationFlag>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly dataSource: DataSource,
  ) {}

  /** Anyone can flag a review; flags feed the moderation queue. */
  async report(idOrChainId: string, dto: ReportReviewDto, reporter: string | null = null) {
    const review = await this.findReview(idOrChainId);
    const existingOpen = await this.flags.findOne({
      where: { reviewId: review.id, status: 'open', reporterAddress: reporter ?? undefined },
    });
    if (existingOpen && reporter) {
      return { id: existingOpen.id, status: existingOpen.status, duplicate: true };
    }

    const flag = await this.flags.save(
      this.flags.create({
        reviewId: review.id,
        reporterAddress: reporter,
        reason: dto.reason,
        details: dto.details ?? null,
        status: 'open',
      }),
    );
    return { id: flag.id, status: flag.status, reason: flag.reason, createdAt: flag.createdAt };
  }

  async queue(query: ModerationQueueQueryDto) {
    const qb = this.flags
      .createQueryBuilder('flag')
      .leftJoinAndSelect('flag.review', 'review')
      .leftJoinAndSelect('review.merchant', 'merchant')
      .orderBy('flag.createdAt', 'DESC');

    if (query.status !== 'all') {
      qb.where('flag.status = :status', { status: query.status });
    }
    qb.skip(query.skip).take(query.limit);

    const [items, total] = await qb.getManyAndCount();
    return paginate(
      items.map((flag) => ({
        id: flag.id,
        reason: flag.reason,
        details: flag.details,
        status: flag.status,
        reporter: flag.reporterAddress,
        createdAt: flag.createdAt,
        resolvedAt: flag.resolvedAt,
        review: flag.review
          ? {
              id: flag.review.id,
              onChainId: flag.review.onChainId,
              rating: flag.review.rating,
              text: flag.review.text,
              status: flag.review.status,
              buyer: flag.review.buyerAddress,
              merchant: flag.review.merchant
                ? { id: flag.review.merchant.id, name: flag.review.merchant.name, address: flag.review.merchant.address }
                : undefined,
            }
          : undefined,
      })),
      query.page,
      query.limit,
      total,
    );
  }

  async resolveFlag(id: string, dto: ResolveFlagDto) {
    const flag = await this.flags.findOne({ where: { id }, relations: { review: true } });
    if (!flag) {
      throw new NotFoundException('Flag not found');
    }
    if (flag.status !== 'open') {
      throw new BadRequestException('This flag has already been resolved');
    }

    await this.dataSource.transaction(async (manager) => {
      flag.status = dto.status;
      flag.resolutionNote = dto.note ?? null;
      flag.resolvedAt = new Date();
      await manager.getRepository(ModerationFlag).save(flag);

      if (dto.status === 'hidden' && flag.review) {
        await this.applyVisibility(manager, flag.review, 'hidden');
      }
    });

    return { id: flag.id, status: flag.status, reviewStatus: flag.review?.status };
  }

  async listReviews(status: 'published' | 'hidden' | 'all', page = 1, limit = 20) {
    const qb = this.reviews
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.merchant', 'merchant')
      .leftJoinAndSelect('review.receipt', 'receipt')
      .orderBy('review.updatedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (status !== 'all') {
      qb.where('review.status = :status', { status });
    }

    const [items, total] = await qb.getManyAndCount();
    return paginate(
      items.map((review) => ({
        id: review.id,
        onChainId: review.onChainId,
        rating: review.rating,
        text: review.text,
        status: review.status,
        buyer: review.buyerAddress,
        merchant: review.merchant ? { id: review.merchant.id, name: review.merchant.name } : undefined,
        receipt: review.receipt ? { onChainId: review.receipt.onChainId, txHash: review.receipt.txHash } : undefined,
        createdAt: review.createdAt,
      })),
      page,
      limit,
      total,
    );
  }

  /** Hides or restores a review. On-chain data is never touched. */
  async moderateReview(idOrChainId: string, dto: ModerateReviewDto) {
    const review = await this.findReview(idOrChainId);

    await this.dataSource.transaction(async (manager) => {
      await this.applyVisibility(manager, review, dto.status);
      if (dto.status === 'hidden') {
        await manager
          .getRepository(ModerationFlag)
          .update({ reviewId: review.id, status: 'open' }, { status: 'hidden', resolutionNote: dto.note ?? null, resolvedAt: new Date() });
      } else {
        await manager
          .getRepository(ModerationFlag)
          .update({ reviewId: review.id, status: 'hidden' }, { status: 'dismissed', resolutionNote: dto.note ?? null, resolvedAt: new Date() });
      }
    });

    return { id: review.id, status: dto.status };
  }

  private async applyVisibility(
    manager: EntityManager,
    review: Review,
    status: ReviewStatus,
  ): Promise<void> {
    if (review.status === status) {
      return;
    }

    const merchantRepo = manager.getRepository(Merchant);
    const replyCount = await manager.getRepository(ReviewReply).count({ where: { reviewId: review.id } });

    if (status === 'hidden') {
      await merchantRepo.decrement({ id: review.merchantId }, 'reviewCount', 1);
      await merchantRepo.decrement({ id: review.merchantId }, 'ratingSum', review.rating);
      if (replyCount > 0) {
        await merchantRepo.decrement({ id: review.merchantId }, 'responseCount', replyCount);
      }
    } else {
      await merchantRepo.increment({ id: review.merchantId }, 'reviewCount', 1);
      await merchantRepo.increment({ id: review.merchantId }, 'ratingSum', review.rating);
      if (replyCount > 0) {
        await merchantRepo.increment({ id: review.merchantId }, 'responseCount', replyCount);
      }
    }

    review.status = status;
    await manager.getRepository(Review).save(review);
  }

  private async findReview(idOrChainId: string): Promise<Review> {
    const qb = this.reviews.createQueryBuilder('review');
    if (isUuid(idOrChainId)) {
      qb.where('review.id = :id', { id: idOrChainId });
    } else if (isNumericId(idOrChainId)) {
      qb.where('review.onChainId = :id', { id: idOrChainId });
    } else {
      throw new BadRequestException('Review id must be a uuid or an on-chain id');
    }
    const review = await qb.getOne();
    if (!review) {
      throw new NotFoundException('Review not found');
    }
    return review;
  }
}
