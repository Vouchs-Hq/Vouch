import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { WidgetService } from './widget.service';

@ApiTags('widget')
@Controller('widget')
export class WidgetController {
  constructor(private readonly widget: WidgetService) {}

  @Public()
  @Get(':merchantId')
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  @ApiOperation({ summary: 'Public merchant score and latest verified reviews for the embeddable widget' })
  forMerchant(
    @Param('merchantId') merchantId: string,
    @Query('limit') limit = '5',
    @Query('minRating') minRating?: string,
  ) {
    return this.widget.forMerchant(merchantId, Number(limit) || 5, minRating ? Number(minRating) : undefined);
  }
}
