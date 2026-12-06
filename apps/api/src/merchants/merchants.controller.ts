import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../common/decorators/current-account.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CreateMerchantDto, ListMerchantsQueryDto, MerchantReviewsQueryDto, UpdateMerchantDto } from './dto/merchant.dto';
import { MerchantsService } from './merchants.service';

@ApiTags('merchants')
@Controller('merchants')
export class MerchantsController {
  constructor(private readonly merchants: MerchantsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Search and browse merchants by verified score' })
  list(@Query() query: ListMerchantsQueryDto) {
    return this.merchants.list(query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Merchant profile with verified score, distribution and response rate' })
  findOne(@Param('id') id: string) {
    return this.merchants.findOne(id);
  }

  @Public()
  @Get(':id/reviews')
  @ApiOperation({ summary: 'Reviews for a merchant, each with its receipt proof' })
  reviews(@Param('id') id: string, @Query() query: MerchantReviewsQueryDto) {
    return this.merchants.reviews(id, query);
  }

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: 'Create your merchant profile after registering on-chain' })
  create(@Body() dto: CreateMerchantDto, @CurrentAccount() account: string) {
    return this.merchants.create(dto, account);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({ summary: 'Update your merchant profile' })
  update(@Param('id') id: string, @Body() dto: UpdateMerchantDto, @CurrentAccount() account: string) {
    return this.merchants.update(id, dto, account);
  }
}
