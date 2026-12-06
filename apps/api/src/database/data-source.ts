import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { ENTITIES } from './entities';
import { SnakeNamingStrategy } from './naming.strategy';

loadEnv();

/**
 * DataSource used by the TypeORM CLI (`npm run db:migrate`). The running app
 * builds its own options from ConfigService in AppModule.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL ?? 'postgres://vouch:vouch@localhost:5432/vouch',
  entities: ENTITIES,
  migrations: [`${__dirname}/migrations/*{.ts,.js}`],
  namingStrategy: new SnakeNamingStrategy(),
  synchronize: false,
  migrationsRun: false,
  logging: process.env.DB_LOGGING === 'true',
});
