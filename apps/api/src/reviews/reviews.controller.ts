import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsNumberString, IsOptional, IsString, Matches } from 'class-validator';
import { CurrentAccount } from '../common/decorators/current-account.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ModerationService } from '../moderation/moderation.service';
import { ReplyDto, ReportReviewDto, StoreReviewTextDto, SubmitReviewDto, UpdateReviewDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';

class ClaimRewardDto {
  @IsNumberString()
  amount!: string;

  @IsString()
  @Matches(/^[0-9a-f]{64}$/i)
  txHash!: string;
}

@ApiTags('reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(
    private readonly reviews: ReviewsService,
    private readonly moderation: ModerationService,
  ) {}

  @Public()
  @Post('text')
  @ApiOperation({ summary: 'Store review text and return the hash to put on-chain' })
  storeText(@Body() dto: StoreReviewTextDto) {
    return this.reviews.storeText(dto.text);
  }

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: 'Record a review the buyer signed on-chain (one per receipt)' })
  submit(@Body() dto: SubmitReviewDto, @CurrentAccount() account: string) {
    return this.reviews.submit(dto, account);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'One review with its receipt proof, reply and edit history' })
  findOne(@Param('id') id: string) {
    return this.reviews.findOne(id);
  }

  @Public()
  @Get(':id/history')
  @ApiOperation({ summary: 'Edit history of a review (previous ratings and body hashes)' })
  history(@Param('id') id: string) {
    return this.reviews.history(id);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: 'Edit your review after signing edit_review on-chain' })
  update(@Param('id') id: string, @Body() dto: UpdateReviewDto, @CurrentAccount() account: string) {
    return this.reviews.revise(id, dto, account);
  }

  @ApiBearerAuth()
  @Post(':id/replies')
  @ApiOperation({ summary: 'Merchant replies publicly to a review' })
  reply(@Param('id') id: string, @Body() dto: ReplyDto, @CurrentAccount() account: string) {
    return this.reviews.reply(id, dto, account);
  }

  @Public()
  @Post(':id/report')
  @ApiOperation({ summary: 'Flag a review for moderation (hides, never erases)' })
  report(@Param('id') id: string, @Body() dto: ReportReviewDto) {
    return this.moderation.report(id, dto);
  }

  @ApiBearerAuth()
  @Post(':id/reward-claims')
  @ApiOperation({ summary: 'Record a rating-neutral reward claim signed by the reviewer' })
  claimReward(@Param('id') id: string, @Body() dto: ClaimRewardDto, @CurrentAccount() account: string) {
    return this.reviews.recordClaim(id, account, dto);
  }
}
