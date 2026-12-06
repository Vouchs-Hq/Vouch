import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { AdminApiKeyGuard } from '../common/guards/admin-api-key.guard';
import { ModerationQueueQueryDto, ModerateReviewDto, ResolveFlagDto } from './dto/moderation.dto';
import { ModerationService } from './moderation.service';

@ApiTags('moderation')
@ApiHeader({ name: 'x-admin-key', description: 'Admin API key', required: true })
@Public()
@UseGuards(AdminApiKeyGuard)
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('queue')
  @ApiOperation({ summary: 'Open spam and abuse flags' })
  queue(@Query() query: ModerationQueueQueryDto) {
    return this.moderation.queue(query);
  }

  @Patch('flags/:id')
  @ApiOperation({ summary: 'Resolve a flag: hide the review or dismiss the report' })
  resolve(@Param('id') id: string, @Body() dto: ResolveFlagDto) {
    return this.moderation.resolveFlag(id, dto);
  }

  @Get('reviews')
  @ApiOperation({ summary: 'Reviews by visibility, including hidden ones' })
  reviews(@Query('status') status: 'published' | 'hidden' | 'all' = 'hidden', @Query('page') page = '1', @Query('limit') limit = '20') {
    return this.moderation.listReviews(status, Math.max(1, Number(page) || 1), Math.min(100, Math.max(1, Number(limit) || 20)));
  }

  @Patch('reviews/:id')
  @ApiOperation({ summary: 'Hide or restore a review without deleting anything' })
  moderate(@Param('id') id: string, @Body() dto: ModerateReviewDto) {
    return this.moderation.moderateReview(id, dto);
  }
}

/** Public rules page: what gets hidden and what never does. */
@ApiTags('moderation')
@Controller('moderation')
export class ModerationRulesController {
  @Public()
  @Get('rules')
  @ApiOperation({ summary: 'The review rules moderators apply' })
  rules() {
    return {
      principles: [
        'Only hide reviews that break the rules; never delete on-chain data.',
        'Ratings are never hidden for being negative.',
        'A review must stay visible if it describes a real paid experience.',
        'Merchants can always reply publicly to any review.',
      ],
      hide: ['spam or advertising', 'abuse, threats or harassment', 'personal data', 'unrelated content'],
      keep: ['negative but genuine experiences', 'low ratings with details', 'reviews with merchant replies'],
    };
  }
}
