import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import configuration from './config/configuration';
import { ENTITIES } from './database/entities';
import { SnakeNamingStrategy } from './database/naming.strategy';
import { HealthModule } from './health/health.module';
import { IndexerModule } from './indexer/indexer.module';
import { MerchantsModule } from './merchants/merchants.module';
import { ModerationModule } from './moderation/moderation.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { ReviewsModule } from './reviews/reviews.module';
import { StellarModule } from './stellar/stellar.module';
import { StorageModule } from './storage/storage.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { WidgetModule } from './widget/widget.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env', 'apps/api/.env'],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.get<string>('databaseUrl'),
        entities: ENTITIES,
        namingStrategy: new SnakeNamingStrategy(),
        synchronize: false,
        migrationsRun: false,
        logging: process.env.DB_LOGGING === 'true',
        retryAttempts: 3,
        retryDelay: 1_000,
      }),
    }),
    StellarModule,
    StorageModule,
    AuthModule,
    MerchantsModule,
    ReviewsModule,
    ReceiptsModule,
    ModerationModule,
    WebhooksModule,
    WidgetModule,
    IndexerModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
