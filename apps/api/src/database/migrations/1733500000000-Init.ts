import { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1733500000000 implements MigrationInterface {
  name = 'Init1733500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "merchants" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "address" varchar(56) NOT NULL,
        "name" varchar(160) NOT NULL,
        "category" varchar(120),
        "website" varchar(200),
        "logo_url" varchar(500),
        "description" text,
        "metadata_hash" varchar(128),
        "metadata_cid" varchar(160),
        "review_count" integer NOT NULL DEFAULT 0,
        "rating_sum" integer NOT NULL DEFAULT 0,
        "response_count" integer NOT NULL DEFAULT 0,
        "active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_merchants_address" ON "merchants" ("address")`);
    await queryRunner.query(`CREATE INDEX "idx_merchants_category" ON "merchants" ("category")`);
    await queryRunner.query(`CREATE INDEX "idx_merchants_name" ON "merchants" (lower("name"))`);

    await queryRunner.query(`
      CREATE TABLE "receipts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "on_chain_id" varchar(32) NOT NULL,
        "merchant_id" uuid NOT NULL,
        "buyer_address" varchar(56) NOT NULL,
        "amount" varchar(40) NOT NULL,
        "order_ref" varchar(120),
        "tx_hash" varchar(72) NOT NULL,
        "ledger" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_receipts_merchant" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_receipts_on_chain_id" ON "receipts" ("on_chain_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_receipts_tx_hash" ON "receipts" ("tx_hash")`);
    await queryRunner.query(`CREATE INDEX "idx_receipts_merchant" ON "receipts" ("merchant_id")`);
    await queryRunner.query(`CREATE INDEX "idx_receipts_buyer" ON "receipts" ("buyer_address")`);

    await queryRunner.query(`
      CREATE TABLE "review_texts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "hash" varchar(64) NOT NULL,
        "cid" varchar(160),
        "content" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_review_texts_hash" ON "review_texts" ("hash")`);

    await queryRunner.query(`
      CREATE TABLE "reviews" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "on_chain_id" varchar(32),
        "merchant_id" uuid NOT NULL,
        "receipt_id" uuid NOT NULL,
        "buyer_address" varchar(56) NOT NULL,
        "rating" smallint NOT NULL,
        "body_hash" varchar(64) NOT NULL,
        "text_cid" varchar(160),
        "text" text,
        "status" varchar(16) NOT NULL DEFAULT 'published',
        "edit_count" integer NOT NULL DEFAULT 0,
        "tx_hash" varchar(72) NOT NULL,
        "ledger" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_reviews_merchant" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_reviews_receipt" FOREIGN KEY ("receipt_id") REFERENCES "receipts"("id") ON DELETE CASCADE,
        CONSTRAINT "chk_reviews_rating" CHECK ("rating" BETWEEN 1 AND 5),
        CONSTRAINT "chk_reviews_status" CHECK ("status" IN ('published', 'hidden'))
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_reviews_on_chain_id" ON "reviews" ("on_chain_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_reviews_receipt" ON "reviews" ("receipt_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_reviews_tx_hash" ON "reviews" ("tx_hash")`);
    await queryRunner.query(`CREATE INDEX "idx_reviews_merchant" ON "reviews" ("merchant_id")`);
    await queryRunner.query(`CREATE INDEX "idx_reviews_buyer" ON "reviews" ("buyer_address")`);
    await queryRunner.query(`CREATE INDEX "idx_reviews_status" ON "reviews" ("status")`);

    await queryRunner.query(`
      CREATE TABLE "review_revisions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "review_id" uuid NOT NULL,
        "rating" smallint NOT NULL,
        "body_hash" varchar(64) NOT NULL,
        "text_cid" varchar(160),
        "tx_hash" varchar(72) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_review_revisions_review" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_review_revisions_review" ON "review_revisions" ("review_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_review_revisions_tx_hash" ON "review_revisions" ("tx_hash")`);

    await queryRunner.query(`
      CREATE TABLE "review_replies" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "review_id" uuid NOT NULL,
        "merchant_address" varchar(56) NOT NULL,
        "response_hash" varchar(64) NOT NULL,
        "response_cid" varchar(160),
        "response" text,
        "tx_hash" varchar(72) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_review_replies_review" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_review_replies_review" ON "review_replies" ("review_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_review_replies_tx_hash" ON "review_replies" ("tx_hash")`);

    await queryRunner.query(`
      CREATE TABLE "reward_claims" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "review_id" uuid NOT NULL,
        "buyer_address" varchar(56) NOT NULL,
        "amount" varchar(40) NOT NULL,
        "tx_hash" varchar(72) NOT NULL,
        "claimed_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_reward_claims_review" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_reward_claims_review" ON "reward_claims" ("review_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_reward_claims_tx_hash" ON "reward_claims" ("tx_hash")`);

    await queryRunner.query(`
      CREATE TABLE "webhooks" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "merchant_id" uuid NOT NULL,
        "url" varchar(500) NOT NULL,
        "secret" varchar(80) NOT NULL,
        "events" text[] NOT NULL DEFAULT ARRAY['review.created']::text[],
        "active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_webhooks_merchant" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE,
        CONSTRAINT "uq_webhooks_merchant_url" UNIQUE ("merchant_id", "url")
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_webhooks_merchant" ON "webhooks" ("merchant_id")`);

    await queryRunner.query(`
      CREATE TABLE "webhook_deliveries" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "webhook_id" uuid NOT NULL,
        "event" varchar(64) NOT NULL,
        "payload" jsonb NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "attempts" integer NOT NULL DEFAULT 0,
        "response_status" integer,
        "last_error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "delivered_at" timestamptz,
        CONSTRAINT "fk_webhook_deliveries_webhook" FOREIGN KEY ("webhook_id") REFERENCES "webhooks"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_webhook_deliveries_webhook" ON "webhook_deliveries" ("webhook_id")`);
    await queryRunner.query(`CREATE INDEX "idx_webhook_deliveries_status" ON "webhook_deliveries" ("status")`);

    await queryRunner.query(`
      CREATE TABLE "moderation_flags" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "review_id" uuid NOT NULL,
        "reporter_address" varchar(56),
        "reason" varchar(32) NOT NULL,
        "details" text,
        "status" varchar(16) NOT NULL DEFAULT 'open',
        "resolution_note" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "resolved_at" timestamptz,
        CONSTRAINT "fk_moderation_flags_review" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE,
        CONSTRAINT "chk_moderation_flags_status" CHECK ("status" IN ('open', 'hidden', 'dismissed'))
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_moderation_flags_review" ON "moderation_flags" ("review_id")`);
    await queryRunner.query(`CREATE INDEX "idx_moderation_flags_status" ON "moderation_flags" ("status")`);

    await queryRunner.query(`
      CREATE TABLE "indexer_cursors" (
        "contract_id" varchar(64) PRIMARY KEY,
        "last_ledger" integer NOT NULL,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "auth_challenges" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "account" varchar(56) NOT NULL,
        "tx_hash" varchar(110) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "idx_auth_challenges_tx_hash" ON "auth_challenges" ("tx_hash")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_challenges"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "indexer_cursors"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "moderation_flags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "webhook_deliveries"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "webhooks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reward_claims"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "review_replies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "review_revisions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reviews"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "review_texts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "receipts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "merchants"`);
  }
}
