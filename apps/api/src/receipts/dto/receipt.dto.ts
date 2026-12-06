import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class CreateReceiptDto {
  @ApiProperty({ description: 'The u64 receipt id returned by receipt-checkout `pay`', example: '1' })
  @Matches(/^\d{1,20}$/, { message: 'onChainId must be a numeric receipt id' })
  onChainId!: string;

  @ApiProperty({ description: 'Merchant account that received the payment' })
  @Matches(/^G[A-Z2-7]{55}$/)
  merchantAddress!: string;

  @ApiProperty({ description: 'Amount in token base units (stroops), as an integer string' })
  @Matches(/^\d{1,39}$/, { message: 'amount must be an integer string in base units' })
  amount!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  orderRef?: string;

  @ApiProperty({ description: 'Hash of the pay transaction signed by the customer' })
  @Matches(/^[0-9a-f]{64}$/i)
  txHash!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ledger?: number;
}

export class ListReceiptsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Merchant uuid; defaults to receipts paid by the signed-in account' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  merchantId?: string;

  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'Ask Stellar RPC to confirm each transaction' })
  @IsOptional()
  @IsIn(['true', 'false'])
  verify?: string;
}
