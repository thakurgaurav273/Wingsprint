/**
 * Seed CLI. Uses the same env file as the app (ENV_FILE, default `.env`).
 *
 *   npm run seed:demo                 # demo airports, flights and hotels (idempotent)
 *   npm run seed:admin -- <email>     # promote an existing account to ADMIN
 *
 * Demo data is fictional sample inventory for development — not real availability.
 */
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AirportsService } from '../../airports/airports.service';
import { AppModule } from '../../app.module';
import { FlightService } from '../../flight/flight.service';
import { HotelService } from '../../hotel/hotel.service';
import { User, UserRole } from '../../user/entities/user.entity';

async function main() {
  const [command, arg] = process.argv.slice(2);
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    if (command === 'demo') {
      logger.log(
        JSON.stringify(await app.get(AirportsService).seedSampleAirports()),
      );
      logger.log(JSON.stringify(await app.get(FlightService).seedSampleData()));
      logger.log(JSON.stringify(await app.get(HotelService).seedSampleData()));
    } else if (command === 'admin') {
      if (!arg) throw new Error('Usage: npm run seed:admin -- <email>');
      const users = app.get<Repository<User>>(getRepositoryToken(User));
      const user = await users
        .createQueryBuilder('u')
        .where('lower(u.email) = lower(:email)', { email: arg })
        .getOne();
      if (!user) {
        throw new Error(
          `No account with email ${arg}. Register it first, then re-run.`,
        );
      }
      await users.update(user.id, { role: UserRole.ADMIN });
      logger.log(`User #${user.id} is now ADMIN`);
    } else {
      throw new Error(`Unknown seed command "${command}". Use demo | admin.`);
    }
  } finally {
    await app.close();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
