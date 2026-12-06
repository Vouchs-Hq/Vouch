import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate } from '../common/dto/pagination.dto';
import { isUuid } from '../common/utils/identifiers.util';
import { Merchant } from '../database/entities';
import type { ListReviewsQueryDto } from '../reviews/dto/review.dto';
import { ReviewsService } from '../reviews/reviews.service';
import type {
  CreateMerchantDto,
  ListMerchantsQueryDto,
  UpdateMerchantDto,
} from './dto/merchant.dto';

const round = (value: number, digits = 2): number => Number(value.toFixed(digits));

@Injectable()
export class MerchantsService {
  constructor(
    @InjectRepository(Merchant) private readonly merchants: Repository<Merchant>,
    private readonly reviewsService: ReviewsService,
  ) {}

  async list(query: ListMerchantsQueryDto) {
    const qb = this.merchants.createQueryBuilder('merchant').where('merchant.active = true');

    if (query.q) {
      qb.andWhere('(merchant.name ILIKE :q OR merchant.category ILIKE :q OR merchant.address = :exact)', {
        q: `%${query.q}%`,
        exact: query.q,
      });
    }
    if (query.category) {
      qb.andWhere('merchant.category = :category', { category: query.category });
    }

    switch (query.sort) {
      case 'reviews':
        qb.orderBy('merchant.reviewCount', 'DESC').addOrderBy('merchant.createdAt', 'DESC');
        break;
      case 'newest':
        qb.orderBy('merchant.createdAt', 'DESC');
        break;
      default:
        // Raw column names: TypeORM does not rewrite property names inside SQL expressions.
        qb.orderBy('merchant.rating_sum::float / GREATEST(merchant.review_count, 1)', 'DESC').addOrderBy(
          'merchant.review_count',
          'DESC',
        );
    }

    qb.skip(query.skip).take(query.limit);
    const [items, total] = await qb.getManyAndCount();

    return paginate(
      items.map((merchant) => this.toResponse(merchant)),
      query.page,
      query.limit,
      total,
    );
  }

  async findOne(idOrAddress: string) {
    const merchant = await this.findEntity(idOrAddress);
    const distribution = await this.reviewsService.distribution(merchant.id);
    return this.toResponse(merchant, distribution);
  }

  /** Raw entity lookup by uuid or account, for services that need the record. */
  async findEntity(idOrAddress: string): Promise<Merchant> {
    const merchant = await this.merchants.findOne({
      where: isUuid(idOrAddress) ? { id: idOrAddress } : { address: idOrAddress },
    });
    if (!merchant) {
      throw new NotFoundException('Merchant not found');
    }
    return merchant;
  }

  async create(dto: CreateMerchantDto, account: string) {
    if (dto.address !== account) {
      throw new ForbiddenException('A merchant profile can only be created for the signed-in account');
    }

    const existing = await this.merchants.findOne({ where: { address: dto.address } });
    if (existing) {
      throw new ConflictException('This account already has a merchant profile');
    }

    const merchant = await this.merchants.save(
      this.merchants.create({
        address: dto.address,
        name: dto.name,
        category: dto.category ?? null,
        website: dto.website ?? null,
        logoUrl: dto.logoUrl ?? null,
        description: dto.description ?? null,
        metadataHash: dto.metadataHash ?? null,
        metadataCid: dto.metadataCid ?? null,
      }),
    );
    return this.toResponse(merchant);
  }

  async update(idOrAddress: string, dto: UpdateMerchantDto, account: string) {
    const merchant = await this.findEntity(idOrAddress);
    if (merchant.address !== account) {
      throw new ForbiddenException('Only the merchant account can update this profile');
    }

    const assigned: Partial<Merchant> = {
      name: dto.name ?? merchant.name,
      category: dto.category ?? merchant.category,
      website: dto.website ?? merchant.website,
      logoUrl: dto.logoUrl ?? merchant.logoUrl,
      description: dto.description ?? merchant.description,
      metadataHash: dto.metadataHash ?? merchant.metadataHash,
      metadataCid: dto.metadataCid ?? merchant.metadataCid,
    };

    return this.toResponse(await this.merchants.save(Object.assign(merchant, assigned)));
  }

  async reviews(idOrAddress: string, query: ListReviewsQueryDto) {
    const merchant = await this.findEntity(idOrAddress);
    return this.reviewsService.listForMerchant(merchant.id, query);
  }

  /** Indexer path for `register` / `update_profile` events. */
  async upsertFromChain(input: {
    address: string;
    metadataHash: string | null;
    metadataCid?: string | null;
    category?: string | null;
    name?: string | null;
  }): Promise<Merchant> {
    const existing = await this.merchants.findOne({ where: { address: input.address } });
    if (existing) {
      existing.metadataHash = input.metadataHash ?? existing.metadataHash;
      existing.metadataCid = input.metadataCid ?? existing.metadataCid;
      existing.category = input.category ?? existing.category;
      if (input.name) {
        existing.name = input.name;
      }
      return this.merchants.save(existing);
    }

    return this.merchants.save(
      this.merchants.create({
        address: input.address,
        name: input.name ?? `${input.address.slice(0, 6)}…${input.address.slice(-4)}`,
        category: input.category ?? null,
        metadataHash: input.metadataHash,
        metadataCid: input.metadataCid ?? null,
      }),
    );
  }

  toResponse(merchant: Merchant, distribution?: Record<string, number>) {
    const average = merchant.reviewCount > 0 ? merchant.ratingSum / merchant.reviewCount : 0;
    const responseRate = merchant.reviewCount > 0 ? merchant.responseCount / merchant.reviewCount : 0;

    return {
      id: merchant.id,
      address: merchant.address,
      name: merchant.name,
      category: merchant.category,
      website: merchant.website,
      logoUrl: merchant.logoUrl,
      description: merchant.description,
      metadataHash: merchant.metadataHash,
      metadataCid: merchant.metadataCid,
      active: merchant.active,
      /** Verified score: only reviews backed by a paid receipt count. */
      score: {
        averageRating: round(average),
        reviewCount: merchant.reviewCount,
        responseCount: merchant.responseCount,
        responseRate: round(responseRate * 100, 1),
        distribution: distribution ?? null,
      },
      createdAt: merchant.createdAt,
      updatedAt: merchant.updatedAt,
    };
  }
}
