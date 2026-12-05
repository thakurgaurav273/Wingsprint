import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Query-string booleans arrive as strings: only "true"/"1" mean true. */
const toBoolean = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1';

/** Accept `a,b` or repeated `?amenities=a&amenities=b`. */
const toStringArray = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  const list: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  return list
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);
};

export class CreateHotelDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @IsString()
  @MaxLength(300)
  address: string;

  @IsString()
  @MaxLength(100)
  city: string;

  @IsString()
  @MaxLength(100)
  country: string;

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

  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  starRating?: number;

  @IsUrl({ require_protocol: true })
  @IsOptional()
  @MaxLength(500)
  mainImage?: string;

  @IsArray()
  @IsUrl({ require_protocol: true }, { each: true })
  @IsOptional()
  images?: string[];
}

export class CreateRoomDto {
  @IsUUID()
  hotelId: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt()
  @Min(1)
  @Max(20)
  capacity: number;

  @IsString()
  @MaxLength(100)
  beds: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  basePrice: number;

  @IsUrl({ require_protocol: true })
  @IsOptional()
  image?: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  totalRooms?: number;
}

export class CreateAmenityDto {
  @IsUUID()
  hotelId: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  icon?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  category?: string;
}

export class CreateReviewDto {
  @IsUUID()
  hotelId: string;

  @IsString()
  @MaxLength(100)
  userName: string;

  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  comment: string;
}

export const HOTEL_SORTS = [
  'recommended',
  'price_low',
  'price_high',
  'rating',
] as const;

export class SearchHotelsDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  city?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  country?: string;

  @IsDateString()
  @IsOptional()
  checkIn?: string;

  @IsDateString()
  @IsOptional()
  checkOut?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  guests?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  rooms?: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  minPrice?: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  maxPrice?: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  @IsOptional()
  minRating?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  starRating?: number;

  @Transform(toStringArray)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  amenities?: string[];

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  freeBreakfast?: boolean;

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  freeParking?: boolean;

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  freeWifi?: boolean;

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  freeCancellation?: boolean;

  @IsIn(HOTEL_SORTS)
  @IsOptional()
  sortBy?: (typeof HOTEL_SORTS)[number];
}

/** The booking owner is always the authenticated user; `userId` is not accepted. */
export class CreateBookingDto {
  @IsUUID()
  hotelId: string;

  @IsUUID()
  roomId: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  guestName?: string;

  @IsEmail()
  @IsOptional()
  guestEmail?: string;

  @Matches(/^\+?[0-9 ()-]{7,20}$/, { message: 'Invalid phone number' })
  @IsOptional()
  guestPhone?: string;

  @IsDateString()
  checkIn: string;

  @IsDateString()
  checkOut: string;

  @IsInt()
  @Min(1)
  @Max(20)
  @IsOptional()
  guests?: number;

  @IsInt()
  @Min(1)
  @Max(10)
  @IsOptional()
  roomCount?: number;

  @IsIn(['full', 'partial'])
  @IsOptional()
  paymentType?: string;
}

export class AddFavouriteDto {
  @IsIn(['hotel', 'flight'])
  itemType: string;

  @IsUUID()
  itemId: string;
}
