import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ListReviewsQueryDto } from '../../reviews/dto/review.dto';

export class CreateMerchantDto {
  @ApiProperty({ description: 'Stellar account that registered the merchant on-chain' })
  @Matches(/^G[A-Z2-7]{55}$/, { message: 'address must be a Stellar account' })
  address!: string;

  @ApiProperty({ example: 'Kigali Coffee Co.' })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @ApiPropertyOptional({ example: 'food' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(200)
  website?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(500)
  logoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'metadata_hash passed to merchant-registry `register`' })
  @IsOptional()
  @Matches(/^[0-9a-f]{64}$/i)
  metadataHash?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  metadataCid?: string;
}

export class UpdateMerchantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  website?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  logoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[0-9a-f]{64}$/i)
  metadataHash?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  metadataCid?: string;
}

export class ListMerchantsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Search by name, category or account address' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional({ enum: ['rating', 'reviews', 'newest'], default: 'rating' })
  @IsOptional()
  @IsIn(['rating', 'reviews', 'newest'])
  sort: 'rating' | 'reviews' | 'newest' = 'rating';
}

export class MerchantReviewsQueryDto extends ListReviewsQueryDto {}
