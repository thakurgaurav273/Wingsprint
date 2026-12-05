import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotImplementedException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Public, Roles } from '../common/decorators';
import { UserRole } from '../user/entities/user.entity';
import {
  CreateFlightDto,
  CreateFlightScheduleDto,
  CreateRecurringPatternDto,
  FilterFlightDto,
} from './dto/create-flight.dto';
import { FlightService } from './flight.service';

@Controller('flight')
export class FlightController {
  constructor(private readonly flightService: FlightService) {}

  @Roles(UserRole.ADMIN)
  @Post('create')
  create(@Body() createFlightDto: CreateFlightDto) {
    return this.flightService.createFlight(createFlightDto);
  }

  @Roles(UserRole.ADMIN)
  @Post('recurring-pattern')
  createPattern(@Body() createPatternDto: CreateRecurringPatternDto) {
    return this.flightService.createRecurringPattern(createPatternDto);
  }

  /** Demo data. Admin only; also available as `npm run seed:demo`. */
  @Roles(UserRole.ADMIN)
  @Post('seed')
  seedData() {
    return this.flightService.seedSampleData();
  }

  @Public()
  @Get()
  findAll() {
    return this.flightService.findAll();
  }

  /** Search is read-only, so it is public even though it is a POST. */
  @Public()
  @Post('filterFlight')
  @HttpCode(HttpStatus.OK)
  findFlight(@Body() data: FilterFlightDto) {
    return this.flightService.findAvailableFlights(
      data.origin,
      data.destination,
      data.departureDate,
    );
  }

  @Roles(UserRole.ADMIN)
  @Post('schedule')
  scheduleFlightInstance(@Body() dto: CreateFlightScheduleDto) {
    return this.flightService.scheduleFlightInstance(dto);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.flightService.findById(id);
  }

  /** Not implemented yet; returns 501 instead of the old fake success string. */
  @Roles(UserRole.ADMIN)
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) _id: string) {
    throw new NotImplementedException('Updating flights is not supported yet');
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) _id: string) {
    throw new NotImplementedException('Deleting flights is not supported yet');
  }
}
