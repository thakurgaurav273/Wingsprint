import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const IATA = /^[A-Z]{3}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const toUpper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export const WEEKDAYS = [
  'daily',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export class FlightClassTemplateDto {
  @IsString()
  @MaxLength(50)
  className: string;

  @IsInt()
  @Min(1)
  capacity: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  basePrice: number;
}

export class CreateFlightDto {
  @IsString()
  @Length(2, 10)
  flightNumber: string;

  @IsString()
  @MaxLength(100)
  airline: string;

  @IsString()
  @MaxLength(100)
  aircraft: string;

  @Transform(toUpper)
  @Matches(IATA, { message: 'originAirport must be a 3-letter IATA code' })
  originAirport: string;

  @Transform(toUpper)
  @Matches(IATA, {
    message: 'destinationAirport must be a 3-letter IATA code',
  })
  destinationAirport: string;

  @IsInt()
  @Min(1)
  totalCapacity: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FlightClassTemplateDto)
  classTemplates: FlightClassTemplateDto[];

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(100)
  airlineLogo?: string;
}

export class PriceOverrideDto {
  @IsString()
  @MaxLength(50)
  className: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;
}

export class CreateFlightScheduleDto {
  @IsUUID()
  flightId: string;

  @IsDateString()
  departureTime: string;

  @IsDateString()
  arrivalTime: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  gate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  terminal?: string;

  /** Optional: override pricing for this specific date. */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PriceOverrideDto)
  priceOverrides?: PriceOverrideDto[];
}

export class CreateRecurringPatternDto {
  @IsUUID()
  flightId: string;

  /** Time only, e.g. "10:30" or "10:30:00". */
  @Matches(TIME, { message: 'departureTime must be HH:mm or HH:mm:ss' })
  departureTime: string;

  @Matches(TIME, { message: 'arrivalTime must be HH:mm or HH:mm:ss' })
  arrivalTime: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsIn(WEEKDAYS, { each: true })
  daysOfWeek: string[];

  /** Date, e.g. "2026-11-10". */
  @IsDateString()
  effectiveFrom: string;

  @IsOptional()
  @IsDateString()
  effectiveUntil?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  defaultGate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  defaultTerminal?: string;
}

export class GenerateSchedulesDto {
  @IsUUID()
  recurringPatternId: string;

  /** Generate schedules up to this date. */
  @IsDateString()
  generateUntil: string;
}

/** Body of POST /flight/filterFlight. */
export class FilterFlightDto {
  @Transform(toUpper)
  @Matches(IATA, { message: 'origin must be a 3-letter IATA code' })
  origin: string;

  @Transform(toUpper)
  @Matches(IATA, { message: 'destination must be a 3-letter IATA code' })
  destination: string;

  @IsDateString()
  departureDate: string;
}
