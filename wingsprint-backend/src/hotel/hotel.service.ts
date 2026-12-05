import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { UserRole } from '../user/entities/user.entity';
import {
  Hotel,
  HotelRoom,
  HotelAmenity,
  HotelReview,
  HotelBooking,
  Favourite,
} from './entities/hotel.entity';
import {
  CreateHotelDto,
  CreateRoomDto,
  CreateAmenityDto,
  CreateReviewDto,
  SearchHotelsDto,
  CreateBookingDto,
  AddFavouriteDto,
} from './dto/create-hotel.dto';
import { UpdateHotelDto } from './dto/update-hotel.dto';

@Injectable()
export class HotelService {
  constructor(
    @InjectRepository(Hotel)
    private hotelRepo: Repository<Hotel>,
    @InjectRepository(HotelRoom)
    private roomRepo: Repository<HotelRoom>,
    @InjectRepository(HotelAmenity)
    private amenityRepo: Repository<HotelAmenity>,
    @InjectRepository(HotelReview)
    private reviewRepo: Repository<HotelReview>,
    @InjectRepository(HotelBooking)
    private bookingRepo: Repository<HotelBooking>,
    @InjectRepository(Favourite)
    private favouriteRepo: Repository<Favourite>,
  ) {}

  // Hotel CRUD
  async createHotel(dto: CreateHotelDto): Promise<Hotel> {
    const hotel = this.hotelRepo.create(dto);
    return this.hotelRepo.save(hotel);
  }

  async findAll(): Promise<Hotel[]> {
    return this.hotelRepo.find({
      relations: ['rooms', 'amenities', 'reviews'],
      where: { isActive: true },
    });
  }

  async findById(id: string): Promise<Hotel> {
    const hotel = await this.hotelRepo.findOne({
      where: { id },
      relations: ['rooms', 'amenities', 'reviews'],
    });
    if (!hotel) {
      throw new NotFoundException(`Hotel with ID ${id} not found`);
    }
    return hotel;
  }

  async updateHotel(id: string, dto: UpdateHotelDto): Promise<Hotel> {
    await this.findById(id);
    await this.hotelRepo.update(id, dto);
    return this.findById(id);
  }

  async deleteHotel(id: string): Promise<void> {
    const result = await this.hotelRepo.delete(id);
    if (!result.affected) throw new NotFoundException('Hotel not found');
  }

  // Search Hotels with filters
  async searchHotels(
    dto: SearchHotelsDto,
  ): Promise<{ hotels: Hotel[]; total: number }> {
    const minRoomPrice =
      '(SELECT MIN(r."basePrice") FROM "hotel_rooms" r WHERE r."hotelId" = hotel.id)';
    const hasAmenity = (param: string) =>
      `EXISTS (SELECT 1 FROM "hotel_amenities" a WHERE a."hotelId" = hotel.id AND LOWER(a."name") LIKE :${param})`;

    const query = this.hotelRepo
      .createQueryBuilder('hotel')
      .leftJoinAndSelect('hotel.rooms', 'rooms')
      .leftJoinAndSelect('hotel.amenities', 'amenities')
      .where('hotel.isActive = :isActive', { isActive: true });

    if (dto.city) {
      query.andWhere('LOWER(hotel.city) LIKE :city', {
        city: `%${escapeLike(dto.city.toLowerCase())}%`,
      });
    }
    if (dto.country) {
      query.andWhere('LOWER(hotel.country) LIKE :country', {
        country: `%${escapeLike(dto.country.toLowerCase())}%`,
      });
    }
    if (dto.starRating !== undefined) {
      query.andWhere('hotel.starRating >= :starRating', {
        starRating: dto.starRating,
      });
    }
    if (dto.minRating !== undefined) {
      query.andWhere('hotel.rating >= :minRating', {
        minRating: dto.minRating,
      });
    }
    if (dto.minPrice !== undefined) {
      query.andWhere(`${minRoomPrice} >= :minPrice`, {
        minPrice: dto.minPrice,
      });
    }
    if (dto.maxPrice !== undefined) {
      query.andWhere(`${minRoomPrice} <= :maxPrice`, {
        maxPrice: dto.maxPrice,
      });
    }
    if (dto.freeBreakfast) {
      query.andWhere(hasAmenity('breakfast'), { breakfast: '%breakfast%' });
    }
    if (dto.freeParking) {
      query.andWhere(hasAmenity('parking'), { parking: '%parking%' });
    }
    if (dto.freeWifi) {
      query.andWhere(hasAmenity('wifi'), { wifi: '%wifi%' });
    }

    switch (dto.sortBy) {
      case 'price_low':
      case 'price_high':
        query
          .addSelect(minRoomPrice, 'min_room_price')
          .orderBy(
            'min_room_price',
            dto.sortBy === 'price_low' ? 'ASC' : 'DESC',
            'NULLS LAST',
          );
        break;
      case 'rating':
        query.orderBy('hotel.rating', 'DESC');
        break;
      default: // recommended - by rating and review count
        query
          .orderBy('hotel.rating', 'DESC')
          .addOrderBy('hotel.reviewCount', 'DESC');
    }
    query.addOrderBy('hotel.id', 'ASC');

    const [hotels, total] = await query.getManyAndCount();
    return { hotels, total };
  }

  // Room operations
  async createRoom(dto: CreateRoomDto): Promise<HotelRoom> {
    await this.findById(dto.hotelId);
    const room = this.roomRepo.create({
      ...dto,
      availableRooms: dto.totalRooms || 1,
    });
    return this.roomRepo.save(room);
  }

  async getRoomsByHotel(hotelId: string): Promise<HotelRoom[]> {
    return this.roomRepo.find({ where: { hotelId, isAvailable: true } });
  }

  // Amenity operations
  async createAmenity(dto: CreateAmenityDto): Promise<HotelAmenity> {
    await this.findById(dto.hotelId);
    const amenity = this.amenityRepo.create(dto);
    return this.amenityRepo.save(amenity);
  }

  // Review operations — author comes from the token, never from the body.
  async createReview(
    dto: CreateReviewDto,
    userId: number,
  ): Promise<HotelReview> {
    await this.findById(dto.hotelId);
    const ratingText = this.getRatingText(dto.rating);
    const review = this.reviewRepo.create({ ...dto, userId, ratingText });
    const savedReview = await this.reviewRepo.save(review);

    await this.updateHotelRating(dto.hotelId);
    return savedReview;
  }

  private getRatingText(rating: number): string {
    if (rating >= 4.5) return 'Amazing';
    if (rating >= 4) return 'Very Good';
    if (rating >= 3) return 'Good';
    if (rating >= 2) return 'Fair';
    return 'Poor';
  }

  private async updateHotelRating(hotelId: string): Promise<void> {
    const result = await this.reviewRepo
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avgRating')
      .addSelect('COUNT(*)', 'count')
      .where('review.hotelId = :hotelId', { hotelId })
      .getRawOne<{ avgRating: string | null; count: string }>();

    await this.hotelRepo.update(hotelId, {
      rating: parseFloat(result?.avgRating ?? '') || 0,
      reviewCount: parseInt(result?.count ?? '0', 10) || 0,
    });
  }

  /**
   * Records a booking request. No payment is taken and inventory is not held yet
   * (that arrives with the booking lifecycle in M3), so the booking is created as
   * `pending`, never `confirmed`.
   */
  async createBooking(
    dto: CreateBookingDto,
    userId: number,
  ): Promise<HotelBooking> {
    const nights = this.calculateNights(dto.checkIn, dto.checkOut);
    const room = await this.roomRepo.findOne({
      where: { id: dto.roomId, hotelId: dto.hotelId },
    });
    if (!room) {
      throw new NotFoundException('Room not found for this hotel');
    }
    const roomCount = dto.roomCount ?? 1;
    if (roomCount > room.totalRooms) {
      throw new BadRequestException({
        code: 'ROOM_COUNT_EXCEEDED',
        message: 'Not enough rooms of this type',
      });
    }

    const basePrice = round2(Number(room.basePrice) * nights * roomCount);
    const taxes = round2(basePrice * 0.12);
    const serviceFee = round2(basePrice * 0.05);
    const totalPrice = round2(basePrice + taxes + serviceFee);

    const booking = this.bookingRepo.create({
      ...dto,
      userId,
      roomCount,
      basePrice,
      taxes,
      serviceFee,
      totalPrice,
      status: 'pending',
    });

    return this.bookingRepo.save(booking);
  }

  /** Whole nights between two calendar dates; rejects reversed or past ranges. */
  private calculateNights(checkIn: string, checkOut: string): number {
    const start = Date.parse(checkIn.slice(0, 10));
    const end = Date.parse(checkOut.slice(0, 10));
    if (Number.isNaN(start) || Number.isNaN(end)) {
      throw new BadRequestException({
        code: 'INVALID_DATES',
        message: 'Invalid check-in or check-out date',
      });
    }
    const today = Date.parse(new Date().toISOString().slice(0, 10));
    if (start < today) {
      throw new BadRequestException({
        code: 'CHECKIN_IN_PAST',
        message: 'Check-in date cannot be in the past',
      });
    }
    const nights = Math.round((end - start) / 86_400_000);
    if (nights < 1) {
      throw new BadRequestException({
        code: 'INVALID_DATE_RANGE',
        message: 'Check-out must be after check-in',
      });
    }
    if (nights > 30) {
      throw new BadRequestException({
        code: 'STAY_TOO_LONG',
        message: 'Stays are limited to 30 nights',
      });
    }
    return nights;
  }

  /** Owners see their own bookings; admins see any. Others get 404 (no existence leak). */
  async getBookingById(id: string, user: AuthUser): Promise<HotelBooking> {
    const booking = await this.bookingRepo.findOne({ where: { id } });
    if (
      !booking ||
      (user.role !== UserRole.ADMIN && booking.userId !== user.id)
    ) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  async getUserBookings(userId: number): Promise<HotelBooking[]> {
    return this.bookingRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  // Favourites operations — always scoped to the authenticated user.
  async addFavourite(dto: AddFavouriteDto, userId: number): Promise<Favourite> {
    const existing = await this.favouriteRepo.findOne({
      where: { userId, itemType: dto.itemType, itemId: dto.itemId },
    });
    if (existing) return existing;

    const favourite = this.favouriteRepo.create({ ...dto, userId });
    return this.favouriteRepo.save(favourite);
  }

  async removeFavourite(
    userId: number,
    itemType: string,
    itemId: string,
  ): Promise<void> {
    await this.favouriteRepo.delete({ userId, itemType, itemId });
  }

  async getUserFavourites(
    userId: number,
  ): Promise<{ hotels: Hotel[]; flightIds: string[] }> {
    const favourites = await this.favouriteRepo.find({ where: { userId } });

    const hotelIds = favourites
      .filter((f) => f.itemType === 'hotel')
      .map((f) => f.itemId);
    const flightIds = favourites
      .filter((f) => f.itemType === 'flight')
      .map((f) => f.itemId);

    const hotels =
      hotelIds.length > 0
        ? await this.hotelRepo.find({
            where: { id: In(hotelIds) },
            relations: ['rooms', 'amenities'],
          })
        : [];

    return { hotels, flightIds };
  }

  // Seed Sample Data
  async seedSampleData() {
    const existingHotels = await this.hotelRepo.count();
    if (existingHotels > 0) {
      return { message: 'Hotel data already exists', count: existingHotels };
    }

    const hotels = [
      {
        name: 'CVK Park Bosphorus Hotel Istanbul',
        description:
          'Located in Taksim Gmsuyu, the heart of Istanbul, the CVK Park Bosphorus Hotel Istanbul has risen from the ashes of the historic Park Hotel, which also served as a venue for political and social summits.',
        address: 'Gümüşsuyu Mah. Inönü Cad. No:8, Istanbul 34437',
        city: 'Istanbul',
        country: 'Turkey',
        latitude: 41.0369,
        longitude: 28.9833,
        starRating: 5,
        rating: 4.2,
        reviewCount: 371,
        mainImage:
          'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
        images: [
          'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
          'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800',
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800',
        ],
      },
      {
        name: 'Eresin Hotels Sultanahmet - Boutique Class',
        description:
          'Eresin Hotels Sultanahmet is a boutique hotel offering a unique blend of Ottoman and modern design, located in the heart of the historic Sultanahmet district.',
        address: 'Küçükayasofya No. 40 Sultanahmet, Istanbul 34122',
        city: 'Istanbul',
        country: 'Turkey',
        latitude: 41.0054,
        longitude: 28.9768,
        starRating: 5,
        rating: 4.2,
        reviewCount: 54,
        mainImage:
          'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
        images: [
          'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
          'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=800',
        ],
      },
      {
        name: 'The Ritz-Carlton Mumbai',
        description:
          'Experience luxury at The Ritz-Carlton Mumbai, featuring stunning views of the Arabian Sea and world-class amenities.',
        address: 'Nariman Point, Mumbai 400021',
        city: 'Mumbai',
        country: 'India',
        latitude: 18.9257,
        longitude: 72.8206,
        starRating: 5,
        rating: 4.6,
        reviewCount: 892,
        mainImage:
          'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800',
        images: [
          'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800',
          'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=800',
        ],
      },
      {
        name: 'Marina Bay Sands',
        description:
          'Iconic Singapore hotel with stunning infinity pool overlooking the city skyline.',
        address: '10 Bayfront Avenue, Singapore 018956',
        city: 'Singapore',
        country: 'Singapore',
        latitude: 1.2834,
        longitude: 103.8607,
        starRating: 5,
        rating: 4.7,
        reviewCount: 2341,
        mainImage:
          'https://images.unsplash.com/photo-1553290322-d5ba7e9dc9cd?w=800',
        images: [
          'https://images.unsplash.com/photo-1553290322-d5ba7e9dc9cd?w=800',
        ],
      },
      {
        name: 'Burj Al Arab Jumeirah',
        description:
          "The world's most luxurious hotel, shaped like a sail on the Arabian Gulf.",
        address: 'Jumeirah Beach Road, Dubai',
        city: 'Dubai',
        country: 'UAE',
        latitude: 25.1412,
        longitude: 55.1853,
        starRating: 5,
        rating: 4.9,
        reviewCount: 4521,
        mainImage:
          'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800',
        images: [
          'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800',
        ],
      },
    ];

    const savedHotels: Hotel[] = [];
    for (const hotelData of hotels) {
      const hotel = await this.hotelRepo.save(this.hotelRepo.create(hotelData));
      savedHotels.push(hotel);

      // Add rooms for each hotel
      const rooms = [
        {
          name: 'Superior room - 1 double bed or 2 twin beds',
          beds: '1 double bed or 2 twin beds',
          capacity: 2,
          basePrice: 240,
          totalRooms: 5,
        },
        {
          name: 'Superior room - City view - 1 double bed or 2 twin beds',
          beds: '1 double bed or 2 twin beds',
          capacity: 2,
          basePrice: 280,
          totalRooms: 3,
        },
        {
          name: 'Superior room - City view - 1 double bed or 2 Park beds',
          beds: '1 double bed or 2 Park beds',
          capacity: 3,
          basePrice: 320,
          totalRooms: 4,
        },
        {
          name: 'Superior room - 1 double bed or 2 Park beds',
          beds: '1 double bed',
          capacity: 4,
          basePrice: 350,
          totalRooms: 2,
        },
      ];

      for (const roomData of rooms) {
        await this.roomRepo.save(
          this.roomRepo.create({
            ...roomData,
            hotelId: hotel.id,
            availableRooms: roomData.totalRooms,
            image: hotel.mainImage,
          }),
        );
      }

      // Add amenities
      const amenities = [
        { name: 'Indoor pool', icon: 'pool', category: 'amenity' },
        { name: 'Gym', icon: 'fitness', category: 'amenity' },
        { name: 'Spa and wellness centre', icon: 'spa', category: 'amenity' },
        { name: 'Restaurant', icon: 'restaurant', category: 'amenity' },
        { name: 'Room service', icon: 'room_service', category: 'amenity' },
        { name: 'Free WiFi', icon: 'wifi', category: 'freebie' },
        { name: 'Free parking', icon: 'parking', category: 'freebie' },
        { name: 'Free breakfast', icon: 'breakfast', category: 'freebie' },
        { name: 'Fitness center', icon: 'fitness', category: 'amenity' },
        { name: 'Bar/Lounge', icon: 'bar', category: 'amenity' },
        { name: 'Theatre/live view', icon: 'theater', category: 'amenity' },
        { name: 'Clean Hotel', icon: 'clean', category: 'freebie' },
      ];

      for (const amenityData of amenities) {
        await this.amenityRepo.save(
          this.amenityRepo.create({
            ...amenityData,
            hotelId: hotel.id,
          }),
        );
      }

      // Add sample reviews
      const reviews = [
        {
          userName: 'John Doe',
          rating: 5,
          comment:
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Praesent id neque a augue accumsan iaculis.',
        },
        {
          userName: 'Sarah Smith',
          rating: 4,
          comment:
            'Vivamus sed sem a ante feugiat vestibulum. In hac habitasse platea dictumst. Pellentesque habitant morbi tristique senectus.',
        },
        {
          userName: 'Mike Johnson',
          rating: 4.5,
          comment:
            'Nulla facilisi. Mauris eu nulla at nunc sagittis auctor. Cras ornare fermentum libero non condimentum.',
        },
      ];

      for (const reviewData of reviews) {
        const ratingText = this.getRatingText(reviewData.rating);
        await this.reviewRepo.save(
          this.reviewRepo.create({
            ...reviewData,
            hotelId: hotel.id,
            ratingText,
          }),
        );
      }
    }

    return {
      message: 'Sample hotels seeded successfully',
      count: savedHotels.length,
    };
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Escape LIKE wildcards so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => '\\' + c);
}
