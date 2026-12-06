import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ModerationFlag, Review } from '../database/entities';
import { ModerationController, ModerationRulesController } from './moderation.controller';
import { ModerationService } from './moderation.service';

@Module({
  imports: [TypeOrmModule.forFeature([ModerationFlag, Review])],
  controllers: [ModerationController, ModerationRulesController],
  providers: [ModerationService],
  exports: [ModerationService],
})
export class ModerationModule {}
