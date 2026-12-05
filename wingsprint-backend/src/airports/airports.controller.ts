import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  ParseArrayPipe,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Public, Roles } from '../common/decorators';
import { UserRole } from '../user/entities/user.entity';
import { AirportsService } from './airports.service';
import { CreateAirportDto } from './dto/create-airport.dto';
import {
  NearbyAirportQueryDto,
  SearchAirportQueryDto,
  UpdateAirportDto,
} from './dto/update-airport.dto';

/** Reads are public; every mutation is admin-only. */
@Controller('airports')
export class AirportsController {
  constructor(private readonly airportsService: AirportsService) {}

  @Roles(UserRole.ADMIN)
  @Post()
  create(@Body() createAirportDto: CreateAirportDto) {
    return this.airportsService.create(createAirportDto);
  }

  @Public()
  @Get()
  findAll() {
    return this.airportsService.findAll();
  }

  @Public()
  @Get('search')
  search(@Query() query: SearchAirportQueryDto) {
    return this.airportsService.search(query);
  }

  // Demo data. Admin only; also available as `npm run seed:demo`.
  @Roles(UserRole.ADMIN)
  @Post('seed')
  seedData() {
    return this.airportsService.seedSampleAirports();
  }

  @Public()
  @Get('code/:code')
  findByCode(@Param('code') code: string) {
    return this.airportsService.findByCode(code);
  }

  @Public()
  @Get('country/:country')
  findByCountry(@Param('country') country: string) {
    return this.airportsService.findByCountry(country);
  }

  @Public()
  @Get('nearby')
  findNearby(@Query() query: NearbyAirportQueryDto) {
    return this.airportsService.findNearby(query.lat, query.lng, query.radius);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.airportsService.findOne(id);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateAirportDto: UpdateAirportDto,
  ) {
    return this.airportsService.update(id, updateAirportDto);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.airportsService.remove(id);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id/deactivate')
  softDelete(@Param('id', ParseUUIDPipe) id: string) {
    return this.airportsService.softDelete(id);
  }

  @Roles(UserRole.ADMIN)
  @Post('bulk')
  bulkCreate(
    @Body(
      new ParseArrayPipe({
        items: CreateAirportDto,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    airports: CreateAirportDto[],
  ) {
    return this.airportsService.bulkCreate(airports);
  }
}
