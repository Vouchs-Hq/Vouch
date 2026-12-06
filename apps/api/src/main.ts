import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);
  const logger = new Logger('VouchAPI');

  app.enableCors({
    origin: config.get<string[]>('corsOrigins') ?? true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'authorization', 'x-admin-key'],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      forbidUnknownValues: true,
    }),
  );

  app.enableShutdownHooks();

  const swagger = new DocumentBuilder()
    .setTitle('Vouch API')
    .setDescription(
      'Verified reviews backed by real Stellar payments: SEP-10 wallet login, receipts, one review per receipt, merchant replies, rating-neutral rewards, moderation and webhooks.',
    )
    .setVersion('0.1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .addApiKey({ type: 'apiKey', name: 'x-admin-key', in: 'header' }, 'admin')
    .build();

  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger), {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = config.get<number>('port') ?? 4000;
  const host = config.get<string>('host') ?? '127.0.0.1';

  await app.listen(port, host);
  logger.log(`Vouch API listening on http://${host}:${port} (docs at /docs)`);
}

void bootstrap();
