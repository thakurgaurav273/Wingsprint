import { Module } from '@nestjs/common';
import { FlightService } from './flight.service';
import { FlightController } from './flight.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Flight,
  FlightClassTemplate,
  FlightRecurringPattern,
  FlightSchedule,
  FlightScheduleClass,
} from './entities/flight.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Flight,
      FlightClassTemplate,
      FlightSchedule,
      FlightScheduleClass,
      FlightRecurringPattern,
    ]),
  ],
  controllers: [FlightController],
  providers: [FlightService],
})
export class FlightModule {}
