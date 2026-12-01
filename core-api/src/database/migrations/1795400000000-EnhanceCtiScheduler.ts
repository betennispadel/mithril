import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnhanceCtiScheduler1795400000000 implements MigrationInterface {
  name = 'EnhanceCtiScheduler1795400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── cti_targets: scheduler enhancement columns ──
    await queryRunner.query(`
      ALTER TABLE "cti_targets"
        ADD COLUMN IF NOT EXISTS "nextScanAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "scanPriority" INT NOT NULL DEFAULT 5,
        ADD COLUMN IF NOT EXISTS "consecutiveFailures" INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "maxRetries" INT NOT NULL DEFAULT 3,
        ADD COLUMN IF NOT EXISTS "lastError" TEXT,
        ADD COLUMN IF NOT EXISTS "scanStartedAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "avgScanDurationMs" INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "totalScanCount" INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "successfulScanCount" INT NOT NULL DEFAULT 0
    `);

    // Index for scheduler query: enabled targets due for scanning, ordered by priority
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_cti_targets_next_scan"
        ON "cti_targets" ("isEnabled", "scanStatus", "nextScanAt")
        WHERE "isEnabled" = true AND "scanSchedule" != 'disabled'
    `);

    // Backfill nextScanAt for existing scheduled targets
    await queryRunner.query(`
      UPDATE "cti_targets"
      SET "nextScanAt" = COALESCE("lastScanAt", "createdAt") + CASE "scanSchedule"
        WHEN 'every_6h' THEN INTERVAL '6 hours'
        WHEN 'every_12h' THEN INTERVAL '12 hours'
        WHEN 'daily' THEN INTERVAL '1 day'
        WHEN 'weekly' THEN INTERVAL '7 days'
        WHEN 'monthly' THEN INTERVAL '30 days'
        ELSE INTERVAL '1 day'
      END
      WHERE "scanSchedule" != 'disabled'
        AND "nextScanAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_cti_targets_next_scan"`);
    await queryRunner.query(`
      ALTER TABLE "cti_targets"
        DROP COLUMN IF EXISTS "nextScanAt",
        DROP COLUMN IF EXISTS "scanPriority",
        DROP COLUMN IF EXISTS "consecutiveFailures",
        DROP COLUMN IF EXISTS "maxRetries",
        DROP COLUMN IF EXISTS "lastError",
        DROP COLUMN IF EXISTS "scanStartedAt",
        DROP COLUMN IF EXISTS "avgScanDurationMs",
        DROP COLUMN IF EXISTS "totalScanCount",
        DROP COLUMN IF EXISTS "successfulScanCount"
    `);
  }
}
