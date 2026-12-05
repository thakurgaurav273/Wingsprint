import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * M0 — Foundation & security hardening.
 *
 * Hand-written, non-destructive (the auto-generated version dropped and re-added
 * columns). Every step either adds something or widens a type in place.
 *
 * - users: role, isActive, createdAt, updatedAt; mobile varchar(10) -> varchar(15);
 *   case-insensitive unique email index (fails loudly if duplicates exist).
 * - hotel_reviews / hotel_bookings / favourites: "userId" uuid -> integer + FK to users.
 *   users.id is an integer, so no uuid value can ever have referenced a user. The type
 *   change only runs when the column holds no values at all; otherwise it aborts.
 * - flights.airlineLogo and flight_recurring_patterns.effectiveUntil become nullable
 *   (they were optional in the API but NOT NULL in the schema).
 */
export class M0Foundation1796482489114 implements MigrationInterface {
  name = 'M0Foundation1796482489114';

  private readonly userIdTables = [
    {
      table: 'hotel_reviews',
      fk: 'FK_hotel_reviews_user',
      onDelete: 'SET NULL',
    },
    {
      table: 'hotel_bookings',
      fk: 'FK_hotel_bookings_user',
      onDelete: 'RESTRICT',
    },
    { table: 'favourites', fk: 'FK_favourites_user', onDelete: 'CASCADE' },
  ] as const;

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- users ---------------------------------------------------------------
    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('USER', 'ADMIN')`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "role" "public"."users_role_enum" NOT NULL DEFAULT 'USER'`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "isActive" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "mobile" TYPE character varying(15)`,
    );

    const dupEmails = (await queryRunner.query(
      `SELECT lower("email") AS email FROM "users" GROUP BY 1 HAVING count(*) > 1`,
    )) as { email: string }[];
    if (dupEmails.length > 0) {
      throw new Error(
        `Cannot add unique email index: ${dupEmails.length} duplicate email(s) (case-insensitive). Resolve them first.`,
      );
    }
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_email_lower" ON "users" (lower("email"))`,
    );

    // --- userId uuid -> integer ---------------------------------------------
    for (const { table, fk, onDelete } of this.userIdTables) {
      const [{ count }] = (await queryRunner.query(
        `SELECT count(*)::text AS count FROM "${table}" WHERE "userId" IS NOT NULL`,
      )) as { count: string }[];
      if (Number(count) > 0) {
        throw new Error(
          `"${table}"."userId" holds ${count} uuid value(s) that cannot map to integer user ids. Migration aborted; nothing was changed.`,
        );
      }
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "userId" TYPE integer USING NULL`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "${fk}" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE ${onDelete}`,
      );
      await queryRunner.query(
        `CREATE INDEX "IDX_${table}_userId" ON "${table}" ("userId")`,
      );
    }

    // --- flights -------------------------------------------------------------
    await queryRunner.query(
      `ALTER TABLE "flights" ALTER COLUMN "airlineLogo" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "flight_recurring_patterns" ALTER COLUMN "effectiveUntil" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Restores the previous shape. Fails (by design) if new rows violate the old
    // constraints, e.g. NULL airlineLogo or mobile numbers longer than 10 chars.
    await queryRunner.query(
      `ALTER TABLE "flight_recurring_patterns" ALTER COLUMN "effectiveUntil" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "flights" ALTER COLUMN "airlineLogo" SET NOT NULL`,
    );
    for (const { table, fk } of [...this.userIdTables].reverse()) {
      await queryRunner.query(`DROP INDEX "IDX_${table}_userId"`);
      await queryRunner.query(`ALTER TABLE "${table}" DROP CONSTRAINT "${fk}"`);
      const [{ count }] = (await queryRunner.query(
        `SELECT count(*)::text AS count FROM "${table}" WHERE "userId" IS NOT NULL`,
      )) as { count: string }[];
      if (Number(count) > 0) {
        throw new Error(
          `"${table}" has ${count} row(s) with integer user ids; refusing to convert back to uuid.`,
        );
      }
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "userId" TYPE uuid USING NULL`,
      );
    }
    await queryRunner.query(`DROP INDEX "UQ_users_email_lower"`);
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "mobile" TYPE character varying(10)`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "updatedAt"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "createdAt"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "isActive"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "role"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
  }
}
