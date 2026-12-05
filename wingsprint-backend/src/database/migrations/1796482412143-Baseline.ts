import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Baseline: the schema exactly as TypeORM `synchronize` produced it before M0
 * (verified by diffing pg_dump output against the existing local database).
 *
 * Existing databases that were created by `synchronize` already have these tables,
 * so the migration is a recorded no-op there. Fresh databases get the full schema.
 */
export class Baseline1796482412143 implements MigrationInterface {
  name = 'Baseline1796482412143';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('users')) {
      // Pre-existing schema created by synchronize: record the baseline, change nothing.
      return;
    }
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TYPE "public"."users_gender_enum" AS ENUM('male', 'female', 'others')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" SERIAL NOT NULL, "name" character varying(30) NOT NULL, "username" character varying(15) NOT NULL, "email" character varying(40) NOT NULL, "mobile" character varying(10) NOT NULL, "profile" character varying, "age" integer NOT NULL, "password" character varying NOT NULL, "gender" "public"."users_gender_enum" NOT NULL, CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "hotels" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(200) NOT NULL, "description" text, "address" character varying(300) NOT NULL, "city" character varying(100) NOT NULL, "country" character varying(100) NOT NULL, "latitude" numeric(10,8), "longitude" numeric(11,8), "starRating" integer NOT NULL DEFAULT '3', "rating" numeric(3,1) NOT NULL DEFAULT '4', "reviewCount" integer NOT NULL DEFAULT '0', "mainImage" character varying(500), "images" text, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2bb06797684115a1ba7c705fc7b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "hotel_rooms" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "description" text, "capacity" integer NOT NULL DEFAULT '2', "beds" character varying(100) NOT NULL, "basePrice" numeric(10,2) NOT NULL, "image" character varying(500), "isAvailable" boolean NOT NULL DEFAULT true, "totalRooms" integer NOT NULL DEFAULT '1', "availableRooms" integer NOT NULL DEFAULT '1', "hotelId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1d226a170f53beff6c64f10c3ac" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "hotel_amenities" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "icon" character varying(50), "category" character varying(50), "hotelId" uuid NOT NULL, CONSTRAINT "PK_e72818093800219d231cb7c10d5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "hotel_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid, "userName" character varying(100) NOT NULL, "userAvatar" character varying(200), "rating" numeric(2,1) NOT NULL, "ratingText" character varying(20) NOT NULL, "comment" text NOT NULL, "hotelId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_56f39d31f4a70990bed764be9d6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "hotel_bookings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "hotelId" uuid NOT NULL, "roomId" uuid NOT NULL, "userId" uuid, "guestName" character varying(100), "guestEmail" character varying(100), "guestPhone" character varying(20), "checkIn" date NOT NULL, "checkOut" date NOT NULL, "guests" integer NOT NULL DEFAULT '1', "roomCount" integer NOT NULL DEFAULT '1', "basePrice" numeric(10,2) NOT NULL, "taxes" numeric(10,2) NOT NULL DEFAULT '0', "serviceFee" numeric(10,2) NOT NULL DEFAULT '0', "totalPrice" numeric(10,2) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'pending', "paymentType" character varying(20) NOT NULL DEFAULT 'full', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_33689dfe5dcc235cca4e6b24549" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "favourites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "itemType" character varying(20) NOT NULL, "itemId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_173e5d5cc35490bf1de2d2d3739" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "flights" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "flightNumber" character varying(10) NOT NULL, "airline" character varying(100) NOT NULL, "aircraft" character varying(100) NOT NULL, "airlineLogo" character varying(100) NOT NULL, "originAirport" character varying(3) NOT NULL, "destinationAirport" character varying(3) NOT NULL, "totalCapacity" integer NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_8bb6c0fc2a4f5920e9287f89c33" UNIQUE ("flightNumber"), CONSTRAINT "PK_c614ef3382fdd70b6d6c2c8d8dd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "flight_class_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "className" character varying(20) NOT NULL, "capacity" integer NOT NULL, "basePrice" numeric(10,2) NOT NULL, "flightId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1c2c9c82d6a44b5053ef7b7f2f4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "flight_recurring_patterns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "departureTime" TIME NOT NULL, "arrivalTime" TIME NOT NULL, "daysOfWeek" text NOT NULL, "effectiveFrom" date NOT NULL, "effectiveUntil" date NOT NULL, "defaultGate" character varying(10), "defaultTerminal" character varying(10), "isActive" boolean NOT NULL DEFAULT true, "flightId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f44369f3a3dbe74e0549ee9a834" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "flight_schedules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "departureTime" TIMESTAMP NOT NULL, "arrivalTime" TIMESTAMP NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'scheduled', "gate" character varying(10), "terminal" character varying(10), "recurringPatternId" uuid, "flightId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_7cf69d370385a7553c2bd958783" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "flight_schedule_classes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "className" character varying(20) NOT NULL, "capacity" integer NOT NULL, "availableSeats" integer NOT NULL, "currentPrice" numeric(10,2) NOT NULL, "basePrice" numeric(10,2) NOT NULL, "scheduleId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_68188d342003db1d7054479f44a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "airports" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(3) NOT NULL, "icaoCode" character varying(4), "name" character varying(200) NOT NULL, "city" character varying(100) NOT NULL, "country" character varying(100) NOT NULL, "countryCode" character varying(3), "latitude" numeric(10,7), "longitude" numeric(10,7), "timezone" character varying(50), "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_06be6c7681ff18455fd7fd7c45d" UNIQUE ("code"), CONSTRAINT "UQ_6e4043a84267818fd6f245d559d" UNIQUE ("icaoCode"), CONSTRAINT "PK_507127316cedb7ec7447d0cb3d7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "hotel_rooms" ADD CONSTRAINT "FK_a10b91436965811dd2e1c402511" FOREIGN KEY ("hotelId") REFERENCES "hotels"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "hotel_amenities" ADD CONSTRAINT "FK_0ac4ec9a177a9da0554878b3786" FOREIGN KEY ("hotelId") REFERENCES "hotels"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "hotel_reviews" ADD CONSTRAINT "FK_0cc3f08ad3cbb906556e7247a69" FOREIGN KEY ("hotelId") REFERENCES "hotels"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "flight_class_templates" ADD CONSTRAINT "FK_460ca81944a2330c729d2fd3e98" FOREIGN KEY ("flightId") REFERENCES "flights"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "flight_recurring_patterns" ADD CONSTRAINT "FK_7a2aeaa1b9c582b3e6542ec072b" FOREIGN KEY ("flightId") REFERENCES "flights"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "flight_schedules" ADD CONSTRAINT "FK_59af86ec7a20afcb85e2ceebb54" FOREIGN KEY ("flightId") REFERENCES "flights"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "flight_schedule_classes" ADD CONSTRAINT "FK_42e267b121077ae9267d2740c4e" FOREIGN KEY ("scheduleId") REFERENCES "flight_schedules"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public down(_queryRunner: QueryRunner): Promise<void> {
    // Reverting the baseline would drop every table and all data. Refuse.
    return Promise.reject(
      new Error('The baseline migration cannot be reverted.'),
    );
  }
}
