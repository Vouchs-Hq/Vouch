import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class ResolveFlagDto {
  @ApiProperty({ enum: ['hidden', 'dismissed'], description: 'hidden takes the review out of public listings; dismissed keeps it' })
  @IsIn(['hidden', 'dismissed'])
  status!: 'hidden' | 'dismissed';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class ModerateReviewDto {
  @ApiProperty({ enum: ['published', 'hidden'] })
  @IsIn(['published', 'hidden'])
  status!: 'published' | 'hidden';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class ModerationQueueQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['open', 'hidden', 'dismissed', 'all'], default: 'open' })
  @IsOptional()
  @IsIn(['open', 'hidden', 'dismissed', 'all'])
  status: 'open' | 'hidden' | 'dismissed' | 'all' = 'open';
}
