import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class StoreReviewTextDto {
  @ApiProperty({ description: 'Review body. Its sha256 is the body_hash written on-chain.', maxLength: 5000 })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  text!: string;
}

export class SubmitReviewDto {
  @ApiProperty({ description: 'Receipt uuid, or the on-chain receipt id' })
  @IsString()
  @MinLength(1)
  receiptId!: string;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiProperty({ description: 'Hash returned by POST /reviews/text' })
  @Matches(/^[0-9a-f]{64}$/i, { message: 'bodyHash must be a sha256 hex digest' })
  bodyHash!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  textCid?: string;

  @ApiProperty({ description: 'Hash of the submit_review transaction signed by the buyer' })
  @Matches(/^[0-9a-f]{64}$/i, { message: 'txHash must be a transaction hash' })
  txHash!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ledger?: number;
}

export class UpdateReviewDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[0-9a-f]{64}$/i)
  bodyHash?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  textCid?: string;

  @ApiProperty({ description: 'Hash of the edit_review transaction signed by the buyer' })
  @Matches(/^[0-9a-f]{64}$/i)
  txHash!: string;
}

export class ReplyDto {
  @ApiProperty({ description: 'Hash returned by POST /reviews/text for the merchant reply' })
  @Matches(/^[0-9a-f]{64}$/i)
  responseHash!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  responseCid?: string;

  @ApiProperty({ description: 'Hash of the respond transaction signed by the merchant' })
  @Matches(/^[0-9a-f]{64}$/i)
  txHash!: string;
}

export class ReportReviewDto {
  @ApiProperty({ enum: ['spam', 'abuse', 'personal_data', 'off_topic', 'other'] })
  @IsIn(['spam', 'abuse', 'personal_data', 'off_topic', 'other'])
  reason!: 'spam' | 'abuse' | 'personal_data' | 'off_topic' | 'other';

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  details?: string;
}

export class ListReviewsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({ enum: ['newest', 'oldest', 'highest', 'lowest'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'oldest', 'highest', 'lowest'])
  sort: 'newest' | 'oldest' | 'highest' | 'lowest' = 'newest';

  @ApiPropertyOptional({ enum: ['published', 'hidden', 'all'], default: 'published' })
  @IsOptional()
  @IsIn(['published', 'hidden', 'all'])
  status: 'published' | 'hidden' | 'all' = 'published';

  @ApiPropertyOptional({ description: 'Include reviews that already have no reply' })
  @IsOptional()
  @IsIn(['true', 'false'])
  withoutReply?: string;
}
