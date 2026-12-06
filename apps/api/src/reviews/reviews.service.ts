import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { paginate, type Paginated } from '../common/dto/pagination.dto';
import { isNumericId, isUuid } from '../common/utils/identifiers.util';
import { Merchant, Receipt, Review, ReviewReply, ReviewRevision, ReviewText, RewardClaim } from '../database/entities';
import { IpfsService } from '../storage/ipfs.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import type {
  ListReviewsQueryDto,
  ReplyDto,
  SubmitReviewDto,
  UpdateReviewDto,
} from './dto/review.dto';

interface IngestReviewInput {
  onChainId: string | null;
  receipt: Receipt;
  buyerAddress: string;
  rating: number;
  bodyHash: string;
  textCid: string | null;
  txHash: string;
  ledger: number | null;
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(ReviewRevision) private readonly revisions: Repository<ReviewRevision>,
    @InjectRepository(ReviewReply) private readonly replies: Repository<ReviewReply>,
    @InjectRepository(ReviewText) private readonly texts: Repository<ReviewText>,
    @InjectRepository(Receipt) private readonly receipts: Repository<Receipt>,
    @InjectRepository(Merchant) private readonly merchants: Repository<Merchant>,
    @InjectRepository(RewardClaim) private readonly claims: Repository<RewardClaim>,
    private readonly dataSource: DataSource,
    private readonly ipfs: IpfsService,
    private readonly webhooks: WebhooksService,
  ) {}

  /** Pins review text and returns the hash the buyer puts on-chain. */
  async storeText(content: string) {
    const stored = await this.ipfs.store(content);
    const existing = await this.texts.findOne({ where: { hash: stored.hash } });
    if (!existing) {
      await this.texts.save(this.texts.create({ hash: stored.hash, cid: stored.cid, content }));
    }
    return {
      hash: stored.hash,
      cid: stored.cid,
      pinned: stored.pinned,
      url: stored.cid.startsWith('local:') ? null : `ipfs://${stored.cid}`,
    };
  }

  /** Buyer submits the review they just signed on-chain. */
  async submit(dto: SubmitReviewDto, account: string) {
    const receipt = await this.findReceipt(dto.receiptId);
    if (receipt.buyerAddress !== account) {
      throw new ForbiddenException('Only the account that paid this receipt can review it');
    }
    return this.ingestReview({
      onChainId: null,
      receipt,
      buyerAddress: account,
      rating: dto.rating,
      bodyHash: dto.bodyHash,
      textCid: dto.textCid ?? null,
      txHash: dto.txHash,
      ledger: dto.ledger ?? null,
    });
  }

  /**
   * Idempotent write used by both the REST fallback and the event indexer.
   * "One purchase, one review" is enforced by the unique receipt constraint.
   */
  async ingestReview(input: IngestReviewInput) {
    const body = await this.texts.findOne({ where: { hash: input.bodyHash } });
    const textCid = input.textCid ?? body?.cid ?? null;

    let created = false;

    const review = await this.dataSource
      .transaction(async (manager) => {
        const reviewRepo = manager.getRepository(Review);

        const existing = await reviewRepo.findOne({
          where: [{ txHash: input.txHash }, { receiptId: input.receipt.id }],
        });

        if (existing) {
          if (existing.txHash !== input.txHash) {
            throw new ConflictException('A review already exists for this receipt');
          }
          if (!existing.onChainId && input.onChainId) {
            existing.onChainId = input.onChainId;
            existing.ledger = existing.ledger ?? input.ledger;
            await reviewRepo.save(existing);
          }
          return existing;
        }

        const row = reviewRepo.create({
          onChainId: input.onChainId,
          merchantId: input.receipt.merchantId,
          receiptId: input.receipt.id,
          buyerAddress: input.buyerAddress,
          rating: input.rating,
          bodyHash: input.bodyHash,
          textCid,
          text: body?.content ?? null,
          status: 'published',
          txHash: input.txHash,
          ledger: input.ledger,
        });

        const saved = await reviewRepo.save(row);
        created = true;

        const merchantRepo = manager.getRepository(Merchant);
        await merchantRepo.increment({ id: input.receipt.merchantId }, 'reviewCount', 1);
        await merchantRepo.increment({ id: input.receipt.merchantId }, 'ratingSum', input.rating);

        return saved;
      })
      .catch((error: { code?: string }) => {
        if (error?.code === '23505') {
          throw new ConflictException('A review already exists for this receipt');
        }
        throw error;
      });

    const response = this.toResponse(await this.hydrate(review));
    if (created) {
      void this.webhooks.dispatch(review.merchantId, 'review.created', response);
    }
    return response;
  }

  async findOne(idOrChainId: string) {
    const review = await this.requireReview(idOrChainId);
    const claim = await this.claims.findOne({ where: { reviewId: review.id } });
    return this.toResponse(await this.hydrate(review), claim);
  }

  async listForMerchant(merchantId: string, query: ListReviewsQueryDto): Promise<Paginated<ReturnType<ReviewsService['toResponse']>>> {
    const qb = this.reviews
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.receipt', 'receipt')
      .leftJoinAndSelect('review.replies', 'reply')
      .where('review.merchantId = :merchantId', { merchantId });

    if (query.status !== 'all') {
      qb.andWhere('review.status = :status', { status: query.status });
    }
    if (query.rating) {
      qb.andWhere('review.rating = :rating', { rating: query.rating });
    }
    if (query.withoutReply === 'true') {
      qb.andWhere('reply.id IS NULL');
    }

    switch (query.sort) {
      case 'oldest':
        qb.orderBy('review.createdAt', 'ASC');
        break;
      case 'highest':
        qb.orderBy('review.rating', 'DESC').addOrderBy('review.createdAt', 'DESC');
        break;
      case 'lowest':
        qb.orderBy('review.rating', 'ASC').addOrderBy('review.createdAt', 'DESC');
        break;
      default:
        qb.orderBy('review.createdAt', 'DESC');
    }
    qb.addOrderBy('review.id', 'DESC').skip(query.skip).take(query.limit);

    const [items, total] = await qb.getManyAndCount();
    return paginate(
      items.map((item) => this.toResponse(item)),
      query.page,
      query.limit,
      total,
    );
  }

  async distribution(merchantId: string): Promise<Record<'1' | '2' | '3' | '4' | '5', number>> {
    const rows = await this.reviews
      .createQueryBuilder('review')
      .select('review.rating', 'rating')
      .addSelect('COUNT(*)', 'count')
      .where('review.merchantId = :merchantId', { merchantId })
      .andWhere('review.status = :status', { status: 'published' })
      .groupBy('review.rating')
      .getRawMany<{ rating: number; count: string }>();

    const distribution = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } as Record<'1' | '2' | '3' | '4' | '5', number>;
    for (const row of rows) {
      distribution[String(row.rating) as '1' | '2' | '3' | '4' | '5'] = Number(row.count);
    }
    return distribution;
  }

  async history(idOrChainId: string) {
    const review = await this.requireReview(idOrChainId);
    const revisions = await this.revisions.find({ where: { reviewId: review.id }, order: { createdAt: 'DESC' } });
    return {
      reviewId: review.id,
      current: { rating: review.rating, bodyHash: review.bodyHash, textCid: review.textCid, updatedAt: review.updatedAt },
      revisions: revisions.map((revision) => ({
        id: revision.id,
        rating: revision.rating,
        bodyHash: revision.bodyHash,
        textCid: revision.textCid,
        txHash: revision.txHash,
        createdAt: revision.createdAt,
      })),
    };
  }

  /** Buyer edits their review; the previous state is kept as a revision. */
  async revise(idOrChainId: string, dto: UpdateReviewDto, account: string) {
    const review = await this.requireReview(idOrChainId);
    if (review.buyerAddress !== account) {
      throw new ForbiddenException('Only the buyer who wrote this review can edit it');
    }
    if (dto.rating === undefined && !dto.bodyHash) {
      throw new BadRequestException('Provide a new rating or bodyHash to edit');
    }

    const ratingDelta = dto.rating !== undefined ? dto.rating - review.rating : 0;

    // Reload without relations: saving an entity whose collections were joined
    // makes TypeORM reconcile them and null the FK of freshly inserted rows.
    const current = await this.reviews.findOne({ where: { id: review.id } });
    if (!current) {
      throw new NotFoundException('Review not found');
    }

    await this.dataSource
      .transaction(async (manager) => {
        await manager.getRepository(ReviewRevision).insert({
          reviewId: current.id,
          rating: current.rating,
          bodyHash: current.bodyHash,
          textCid: current.textCid,
          txHash: dto.txHash,
        });

        const nextBody = dto.bodyHash ? await this.texts.findOne({ where: { hash: dto.bodyHash } }) : null;

        current.rating = dto.rating ?? current.rating;
        current.bodyHash = dto.bodyHash ?? current.bodyHash;
        current.textCid = dto.textCid ?? nextBody?.cid ?? current.textCid;
        current.text = nextBody?.content ?? current.text;
        current.editCount += 1;

        await manager.getRepository(Review).save(current);

        if (ratingDelta !== 0) {
          await manager.getRepository(Merchant).increment({ id: review.merchantId }, 'ratingSum', ratingDelta);
        }
      })
      .catch((error: { code?: string }) => {
        if (error?.code === '23505') {
          throw new ConflictException('This edit transaction has already been recorded');
        }
        throw error;
      });

    const updated = await this.requireReview(review.id);
    const response = this.toResponse(await this.hydrate(updated));
    void this.webhooks.dispatch(review.merchantId, 'review.edited', response);
    return response;
  }

  /** Merchant replies publicly. A reply is appended; the review is never replaced. */
  async reply(idOrChainId: string, dto: ReplyDto, account: string) {
    const review = await this.requireReview(idOrChainId);
    const merchant = await this.merchants.findOne({ where: { id: review.merchantId } });
    if (!merchant || merchant.address !== account) {
      throw new ForbiddenException('Only the merchant that owns this profile can reply');
    }

    const body = await this.texts.findOne({ where: { hash: dto.responseHash } });

    await this.dataSource
      .transaction(async (manager) => {
        const existing = await manager.getRepository(ReviewReply).findOne({ where: { reviewId: review.id } });
        if (existing) {
          throw new ConflictException('This review already has a merchant reply');
        }

        await manager.getRepository(ReviewReply).insert({
          reviewId: review.id,
          merchantAddress: account,
          responseHash: dto.responseHash,
          responseCid: dto.responseCid ?? body?.cid ?? null,
          response: body?.content ?? null,
          txHash: dto.txHash,
        });

        await manager.getRepository(Merchant).increment({ id: review.merchantId }, 'responseCount', 1);
      })
      .catch((error: { code?: string }) => {
        if (error?.code === '23505') {
          throw new ConflictException('This review already has a merchant reply');
        }
        throw error;
      });

    const updated = await this.requireReview(review.id);
    const response = this.toResponse(await this.hydrate(updated));
    void this.webhooks.dispatch(review.merchantId, 'review.replied', response);
    return response;
  }

  /** Records a reward claim the reviewer signed in reward-pool. */
  async recordClaim(idOrChainId: string, account: string, input: { amount: string; txHash: string }) {
    const review = await this.requireReview(idOrChainId);
    if (review.buyerAddress !== account) {
      throw new ForbiddenException('Only the reviewer can claim the reward for this review');
    }

    const existing = await this.claims.findOne({ where: [{ reviewId: review.id }, { txHash: input.txHash }] });
    if (existing) {
      return { claimed: true, amount: existing.amount, txHash: existing.txHash, claimedAt: existing.claimedAt };
    }

    const claim = await this.claims.save(
      this.claims.create({ reviewId: review.id, buyerAddress: account, amount: input.amount, txHash: input.txHash }),
    );
    void this.webhooks.dispatch(review.merchantId, 'reward.claimed', {
      reviewId: review.id,
      amount: claim.amount,
      txHash: claim.txHash,
    });

    return { claimed: true, amount: claim.amount, txHash: claim.txHash, claimedAt: claim.claimedAt };
  }

  /** Indexer path: a buyer edited their review on-chain. */
  async ingestRevisionFromChain(input: {
    reviewOnChainId: string | null;
    txHash: string;
    rating: number;
    bodyHash: string;
    textCid: string | null;
  }) {
    const review = input.reviewOnChainId
      ? await this.reviews.findOne({ where: { onChainId: input.reviewOnChainId } })
      : null;
    if (!review) {
      return null;
    }

    const already = await this.revisions.findOne({ where: { txHash: input.txHash } });
    if (already) {
      return already;
    }

    const body = await this.texts.findOne({ where: { hash: input.bodyHash } });
    const ratingDelta = input.rating - review.rating;

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(ReviewRevision).insert({
        reviewId: review.id,
        rating: review.rating,
        bodyHash: review.bodyHash,
        textCid: review.textCid,
        txHash: input.txHash,
      });

      review.rating = input.rating;
      review.bodyHash = input.bodyHash;
      review.textCid = input.textCid ?? body?.cid ?? review.textCid;
      review.text = body?.content ?? review.text;
      review.editCount += 1;
      await manager.getRepository(Review).save(review);

      if (ratingDelta !== 0) {
        await manager.getRepository(Merchant).increment({ id: review.merchantId }, 'ratingSum', ratingDelta);
      }
    });

    const updated = await this.requireReview(review.id);
    const response = this.toResponse(await this.hydrate(updated));
    void this.webhooks.dispatch(review.merchantId, 'review.edited', response);
    return review;
  }

  /** Indexer path: a merchant replied on-chain. */
  async ingestReplyFromChain(input: {
    reviewOnChainId: string | null;
    merchantAddress: string;
    responseHash: string;
    txHash: string;
  }) {
    const review = input.reviewOnChainId
      ? await this.reviews.findOne({ where: { onChainId: input.reviewOnChainId } })
      : null;
    if (!review) {
      return null;
    }

    const existing = await this.replies.findOne({ where: [{ reviewId: review.id }, { txHash: input.txHash }] });
    if (existing) {
      return existing;
    }

    const body = await this.texts.findOne({ where: { hash: input.responseHash } });

    const reply = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(ReviewReply).save(
        manager.getRepository(ReviewReply).create({
          reviewId: review.id,
          merchantAddress: input.merchantAddress,
          responseHash: input.responseHash,
          responseCid: body?.cid ?? null,
          response: body?.content ?? null,
          txHash: input.txHash,
        }),
      );
      await manager.getRepository(Merchant).increment({ id: review.merchantId }, 'responseCount', 1);
      return saved;
    });

    const updated = await this.requireReview(review.id);
    const response = this.toResponse(await this.hydrate(updated));
    void this.webhooks.dispatch(review.merchantId, 'review.replied', response);
    return reply;
  }

  /** Indexer path for reward-pool `claim` events. */
  async recordClaimFromChain(input: { reviewOnChainId: string; buyerAddress: string; amount: string; txHash: string }) {
    const review = await this.reviews.findOne({ where: { onChainId: input.reviewOnChainId } });
    if (!review) {
      return null;
    }
    const existing = await this.claims.findOne({ where: [{ reviewId: review.id }, { txHash: input.txHash }] });
    if (existing) {
      return existing;
    }
    const claim = await this.claims.save(
      this.claims.create({
        reviewId: review.id,
        buyerAddress: input.buyerAddress,
        amount: input.amount,
        txHash: input.txHash,
      }),
    );
    void this.webhooks.dispatch(review.merchantId, 'reward.claimed', {
      reviewId: review.id,
      amount: claim.amount,
      txHash: claim.txHash,
    });
    return claim;
  }

  async findReceipt(idOrChainId: string): Promise<Receipt> {
    const qb = this.receipts.createQueryBuilder('receipt');
    if (isUuid(idOrChainId)) {
      qb.where('receipt.id = :id', { id: idOrChainId });
    } else if (isNumericId(idOrChainId)) {
      qb.where('receipt.onChainId = :id', { id: idOrChainId });
    } else {
      throw new BadRequestException('Receipt id must be a uuid or an on-chain id');
    }

    const receipt = await qb.getOne();
    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }
    return receipt;
  }

  async requireReview(idOrChainId: string): Promise<Review> {
    const qb = this.reviews
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.receipt', 'receipt')
      .leftJoinAndSelect('review.merchant', 'merchant')
      .leftJoinAndSelect('review.replies', 'reply')
      .leftJoinAndSelect('review.revisions', 'revision');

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

  /** Loads the relations a single review response needs. */
  private async hydrate(review: Review): Promise<Review> {
    if (review.receipt && review.replies && review.revisions) {
      return review;
    }
    return this.requireReview(review.id);
  }

  toResponse(review: Review, claim?: RewardClaim | null) {
    const reply = review.replies?.[0];
    return {
      id: review.id,
      onChainId: review.onChainId,
      verified: true,
      rating: review.rating,
      bodyHash: review.bodyHash,
      text: review.text,
      textCid: review.textCid,
      status: review.status,
      editCount: review.editCount,
      buyer: review.buyerAddress,
      merchantId: review.merchantId,
      merchant: review.merchant
        ? { id: review.merchant.id, address: review.merchant.address, name: review.merchant.name }
        : undefined,
      receipt: review.receipt
        ? {
            id: review.receipt.id,
            onChainId: review.receipt.onChainId,
            amount: review.receipt.amount,
            orderRef: review.receipt.orderRef,
            txHash: review.receipt.txHash,
            ledger: review.receipt.ledger,
            paidAt: review.receipt.createdAt,
          }
        : undefined,
      reply: reply
        ? {
            id: reply.id,
            merchantAddress: reply.merchantAddress,
            responseHash: reply.responseHash,
            responseCid: reply.responseCid,
            response: reply.response,
            txHash: reply.txHash,
            createdAt: reply.createdAt,
          }
        : null,
      revisions: review.revisions
        ?.slice()
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((revision) => ({
          id: revision.id,
          rating: revision.rating,
          bodyHash: revision.bodyHash,
          textCid: revision.textCid,
          txHash: revision.txHash,
          createdAt: revision.createdAt,
        })),
      reward: claim
        ? { amount: claim.amount, txHash: claim.txHash, claimedAt: claim.claimedAt }
        : null,
      txHash: review.txHash,
      ledger: review.ledger,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }
}
