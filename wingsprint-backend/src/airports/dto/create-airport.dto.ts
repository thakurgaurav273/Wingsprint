// ============================================
// create-airport.dto.ts
// ============================================
import {
  IsString,
  IsOptional,
  Length,
  IsBoolean,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class CreateAirportDto {
  @IsString()
  @Length(3, 3)
  code: string; // IATA code

  @IsString()
  @IsOptional()
  @Length(4, 4)
  icaoCode?: string; // ICAO code

  @IsString()
  @Length(1, 200)
  name: string;

  @IsString()
  @Length(1, 100)
  city: string;

  @IsString()
  @Length(1, 100)
  country: string;

  @IsString()
  @IsOptional()
  @Length(2, 3)
  countryCode?: string;

  @IsNumber()
  @IsOptional()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsNumber()
  @IsOptional()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsString()
  @IsOptional()
  timezone?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

// ============================================
// airport-response.dto.ts
// ============================================
export class AirportResponseDto {
  id: string;
  code: string;
  icaoCode?: string;
  name: string;
  city: string;
  country: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  isActive: boolean;
  displayText?: string; // Formatted for frontend
}
