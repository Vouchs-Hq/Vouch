import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../common/decorators/current-account.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CreateReceiptDto, ListReceiptsQueryDto } from './dto/receipt.dto';
import { ReceiptsService } from './receipts.service';

@ApiTags('receipts')
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Receipt details for verification, with the review it unlocked' })
  findOne(@Param('id') id: string, @Query('verify') verify?: string) {
    return this.receipts.findOne(id, verify === 'true');
  }

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'Receipts paid by you, or received by your merchant profile' })
  list(@Query() query: ListReceiptsQueryDto, @CurrentAccount() account: string) {
    return this.receipts.list(query, account);
  }

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: 'Record a checkout payment you signed on-chain' })
  create(@Body() dto: CreateReceiptDto, @CurrentAccount() account: string) {
    return this.receipts.create(dto, account);
  }
}
