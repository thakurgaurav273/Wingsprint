import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CreateAirportDto } from './create-airport.dto';

export class SearchAirportQueryDto {
  @IsString()
  @MaxLength(100)
  q: string; // Search query

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(50)
  limit?: number = 10; // Results limit

  @IsString()
  @IsOptional()
  @MaxLength(100)
  country?: string; // Filter by country
}

export class NearbyAirportQueryDto {
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(2000)
  radius?: number = 100; // km
}

export class UpdateAirportDto extends PartialType(CreateAirportDto) {}
