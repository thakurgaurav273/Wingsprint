import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { AirportResponseDto, CreateAirportDto } from './dto/create-airport.dto';
import {
  SearchAirportQueryDto,
  UpdateAirportDto,
} from './dto/update-airport.dto';

import { Airport } from './entities/airport.entity';

@Injectable()
export class AirportsService {
  constructor(
    @InjectRepository(Airport)
    private airportRepo: Repository<Airport>,
  ) {}

  async create(createAirportDto: CreateAirportDto): Promise<Airport> {
    // Check if airport with same code already exists
    const existing = await this.airportRepo.findOne({
      where: { code: createAirportDto.code },
    });

    if (existing) {
      throw new ConflictException(
        `Airport with code ${createAirportDto.code} already exists`,
      );
    }

    const airport = this.airportRepo.create(createAirportDto);
    return await this.airportRepo.save(airport);
  }

  async findAll(): Promise<AirportResponseDto[]> {
    const airports = await this.airportRepo.find({
      where: { isActive: true },
      order: { city: 'ASC' },
    });

    return airports.map((airport) => this.formatAirportResponse(airport));
  }

  async findOne(id: string): Promise<Airport> {
    const airport = await this.airportRepo.findOne({
      where: { id },
    });

    if (!airport) {
      throw new NotFoundException(`Airport with ID ${id} not found`);
    }

    return airport;
  }

  async findByCode(code: string): Promise<Airport> {
    const airport = await this.airportRepo.findOne({
      where: { code: code.toUpperCase() },
    });

    if (!airport) {
      throw new NotFoundException(`Airport with code ${code} not found`);
    }

    return airport;
  }

  async search(queryDto: SearchAirportQueryDto): Promise<AirportResponseDto[]> {
    const { q, limit = 10, country } = queryDto;

    if (!q || q.length < 2) {
      return [];
    }

    const queryBuilder = this.airportRepo
      .createQueryBuilder('airport')
      .where('airport.isActive = :isActive', { isActive: true });

    const needle = q.trim().toLowerCase();
    const searchTerm = `%${escapeLike(needle)}%`;
    const prefix = `${escapeLike(needle)}%`;

    // Search in multiple fields
    queryBuilder.andWhere(
      '(LOWER(airport.code) LIKE :search OR ' +
        'LOWER(airport.name) LIKE :search OR ' +
        'LOWER(airport.city) LIKE :search OR ' +
        'LOWER(airport.country) LIKE :search)',
      { search: searchTerm },
    );

    // Optional country filter
    if (country) {
      queryBuilder.andWhere('LOWER(airport.country) = :country', {
        country: country.toLowerCase(),
      });
    }

    // Prioritize exact code matches
    queryBuilder
      // Ranking uses bound parameters only: user input is never interpolated into SQL.
      .addSelect(
        'CASE WHEN LOWER(airport.code) = :exact THEN 0 ' +
          'WHEN LOWER(airport.code) LIKE :prefix THEN 1 ' +
          'WHEN LOWER(airport.city) LIKE :prefix THEN 2 ' +
          'ELSE 3 END',
        'match_rank',
      )
      .setParameters({ exact: needle, prefix })
      .orderBy('match_rank', 'ASC')
      .addOrderBy('airport.city', 'ASC')
      .limit(limit);

    const airports = await queryBuilder.getMany();
    return airports.map((airport) => this.formatAirportResponse(airport));
  }

  async update(
    id: string,
    updateAirportDto: UpdateAirportDto,
  ): Promise<Airport> {
    const airport = await this.findOne(id);

    // Check if updating code and if new code already exists
    if (updateAirportDto.code && updateAirportDto.code !== airport.code) {
      const existing = await this.airportRepo.findOne({
        where: { code: updateAirportDto.code },
      });

      if (existing) {
        throw new ConflictException(
          `Airport with code ${updateAirportDto.code} already exists`,
        );
      }
    }

    Object.assign(airport, updateAirportDto);
    return await this.airportRepo.save(airport);
  }

  async remove(id: string): Promise<void> {
    const airport = await this.findOne(id);
    await this.airportRepo.remove(airport);
  }

  async softDelete(id: string): Promise<Airport> {
    const airport = await this.findOne(id);
    airport.isActive = false;
    return await this.airportRepo.save(airport);
  }

  // Bulk import airports
  async bulkCreate(airports: CreateAirportDto[]): Promise<Airport[]> {
    const airportEntities = airports.map((dto) => this.airportRepo.create(dto));
    return await this.airportRepo.save(airportEntities);
  }

  // Get airports by country
  async findByCountry(country: string): Promise<AirportResponseDto[]> {
    const airports = await this.airportRepo.find({
      where: {
        country: ILike(`%${escapeLike(country)}%`),
        isActive: true,
      },
      order: { city: 'ASC' },
    });

    return airports.map((airport) => this.formatAirportResponse(airport));
  }

  // Get nearby airports (requires lat/lng)
  async findNearby(
    lat: number,
    lng: number,
    radiusKm: number = 100,
  ): Promise<AirportResponseDto[]> {
    // Haversine formula for distance calculation
    const airports = await this.airportRepo
      .createQueryBuilder('airport')
      .where('airport.isActive = :isActive', { isActive: true })
      .andWhere('airport.latitude IS NOT NULL')
      .andWhere('airport.longitude IS NOT NULL')
      .getMany();

    // Filter by distance (simplified calculation)
    const nearbyAirports = airports.filter((airport) => {
      const distance = this.calculateDistance(
        lat,
        lng,
        Number(airport.latitude),
        Number(airport.longitude),
      );
      return distance <= radiusKm;
    });

    return nearbyAirports.map((airport) => this.formatAirportResponse(airport));
  }

  // Helper: Calculate distance between two coordinates (Haversine formula)
  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(value: number): number {
    return (value * Math.PI) / 180;
  }

  // Helper: Format airport for response
  private formatAirportResponse(airport: Airport): AirportResponseDto {
    return {
      id: airport.id,
      code: airport.code,
      icaoCode: airport.icaoCode,
      name: airport.name,
      city: airport.city,
      country: airport.country,
      countryCode: airport.countryCode,
      latitude: airport.latitude,
      longitude: airport.longitude,
      timezone: airport.timezone,
      isActive: airport.isActive,
      displayText: `${airport.city} (${airport.code}) - ${airport.name}`,
    };
  }

  // Seed sample airport data
  async seedSampleAirports() {
    // Check if data already exists
    const existingAirports = await this.airportRepo.count();
    if (existingAirports > 0) {
      return {
        message: 'Airport data already exists',
        count: existingAirports,
      };
    }

    const sampleAirports: CreateAirportDto[] = [
      {
        code: 'JFK',
        icaoCode: 'KJFK',
        name: 'John F. Kennedy International Airport',
        city: 'New York',
        country: 'United States',
        countryCode: 'USA',
        latitude: 40.6413,
        longitude: -73.7781,
        timezone: 'America/New_York',
      },
      {
        code: 'LAX',
        icaoCode: 'KLAX',
        name: 'Los Angeles International Airport',
        city: 'Los Angeles',
        country: 'United States',
        countryCode: 'USA',
        latitude: 33.9425,
        longitude: -118.4081,
        timezone: 'America/Los_Angeles',
      },
      {
        code: 'IST',
        icaoCode: 'LTFM',
        name: 'Istanbul Airport',
        city: 'Istanbul',
        country: 'Turkey',
        countryCode: 'TUR',
        latitude: 41.2619,
        longitude: 28.7428,
        timezone: 'Europe/Istanbul',
      },
      {
        code: 'LHR',
        icaoCode: 'EGLL',
        name: 'Heathrow Airport',
        city: 'London',
        country: 'United Kingdom',
        countryCode: 'GBR',
        latitude: 51.47,
        longitude: -0.4543,
        timezone: 'Europe/London',
      },
      {
        code: 'ATL',
        icaoCode: 'KATL',
        name: 'Hartsfield-Jackson Atlanta International Airport',
        city: 'Atlanta',
        country: 'United States',
        countryCode: 'USA',
        latitude: 33.6407,
        longitude: -84.4277,
        timezone: 'America/New_York',
      },
      {
        code: 'FRA',
        icaoCode: 'EDDF',
        name: 'Frankfurt Airport',
        city: 'Frankfurt',
        country: 'Germany',
        countryCode: 'DEU',
        latitude: 50.0379,
        longitude: 8.5622,
        timezone: 'Europe/Berlin',
      },
      {
        code: 'SIN',
        icaoCode: 'WSSS',
        name: 'Singapore Changi Airport',
        city: 'Singapore',
        country: 'Singapore',
        countryCode: 'SGP',
        latitude: 1.3644,
        longitude: 103.9915,
        timezone: 'Asia/Singapore',
      },
      {
        code: 'DXB',
        icaoCode: 'OMDB',
        name: 'Dubai International Airport',
        city: 'Dubai',
        country: 'United Arab Emirates',
        countryCode: 'ARE',
        latitude: 25.2532,
        longitude: 55.3657,
        timezone: 'Asia/Dubai',
      },
      {
        code: 'CDG',
        icaoCode: 'LFPG',
        name: 'Charles de Gaulle Airport',
        city: 'Paris',
        country: 'France',
        countryCode: 'FRA',
        latitude: 49.0097,
        longitude: 2.5479,
        timezone: 'Europe/Paris',
      },
      {
        code: 'ORD',
        icaoCode: 'KORD',
        name: "O'Hare International Airport",
        city: 'Chicago',
        country: 'United States',
        countryCode: 'USA',
        latitude: 41.9742,
        longitude: -87.9073,
        timezone: 'America/Chicago',
      },
      {
        code: 'DEL',
        icaoCode: 'VIDP',
        name: 'Indira Gandhi International Airport',
        city: 'New Delhi',
        country: 'India',
        countryCode: 'IND',
        latitude: 28.5562,
        longitude: 77.1,
        timezone: 'Asia/Kolkata',
      },
      {
        code: 'BOM',
        icaoCode: 'VABB',
        name: 'Chhatrapati Shivaji Maharaj International Airport',
        city: 'Mumbai',
        country: 'India',
        countryCode: 'IND',
        latitude: 19.0896,
        longitude: 72.8656,
        timezone: 'Asia/Kolkata',
      },
      {
        code: 'SYD',
        icaoCode: 'YSSY',
        name: 'Sydney Kingsford Smith Airport',
        city: 'Sydney',
        country: 'Australia',
        countryCode: 'AUS',
        latitude: -33.9399,
        longitude: 151.1753,
        timezone: 'Australia/Sydney',
      },
      {
        code: 'MEL',
        icaoCode: 'YMML',
        name: 'Melbourne Airport',
        city: 'Melbourne',
        country: 'Australia',
        countryCode: 'AUS',
        latitude: -37.6733,
        longitude: 144.8433,
        timezone: 'Australia/Melbourne',
      },
      {
        code: 'NRT',
        icaoCode: 'RJAA',
        name: 'Narita International Airport',
        city: 'Tokyo',
        country: 'Japan',
        countryCode: 'JPN',
        latitude: 35.7647,
        longitude: 140.3864,
        timezone: 'Asia/Tokyo',
      },
    ];

    const airportEntities = sampleAirports.map((dto) =>
      this.airportRepo.create(dto),
    );
    const savedAirports = await this.airportRepo.save(airportEntities);

    return {
      message: 'Sample airports created successfully',
      airportsCreated: savedAirports.length,
      airports: savedAirports.map((a) => ({
        code: a.code,
        city: a.city,
        country: a.country,
      })),
    };
  }
}
/** Escape LIKE wildcards so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => '\\' + c);
}
