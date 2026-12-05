import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

// Main Hotel Entity
@Entity('hotels')
export class Hotel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'varchar', length: 300 })
  address: string;

  @Column({ type: 'varchar', length: 100 })
  city: string;

  @Column({ type: 'varchar', length: 100 })
  country: string;

  @Column({ type: 'decimal', precision: 10, scale: 8, nullable: true })
  latitude: number;

  @Column({ type: 'decimal', precision: 11, scale: 8, nullable: true })
  longitude: number;

  @Column({ type: 'int', default: 3 })
  starRating: number; // 1-5 stars

  @Column({ type: 'decimal', precision: 3, scale: 1, default: 4.0 })
  rating: number; // Average rating (4.2)

  @Column({ type: 'int', default: 0 })
  reviewCount: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  mainImage: string;

  @Column({ type: 'simple-array', nullable: true })
  images: string[]; // Array of image URLs

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => HotelRoom, (room) => room.hotel, { cascade: true })
  rooms: HotelRoom[];

  @OneToMany(() => HotelAmenity, (amenity) => amenity.hotel, { cascade: true })
  amenities: HotelAmenity[];

  @OneToMany(() => HotelReview, (review) => review.hotel, { cascade: true })
  reviews: HotelReview[];
}

// Hotel Room Types
@Entity('hotel_rooms')
export class HotelRoom {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string; // "Superior room - City view"

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'int', default: 2 })
  capacity: number; // Max guests

  @Column({ type: 'varchar', length: 100 })
  beds: string; // "1 double bed or 2 twin beds"

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  image: string;

  @Column({ type: 'boolean', default: true })
  isAvailable: boolean;

  @Column({ type: 'int', default: 1 })
  totalRooms: number; // How many rooms of this type

  @Column({ type: 'int', default: 1 })
  availableRooms: number;

  @ManyToOne(() => Hotel, (hotel) => hotel.rooms, { onDelete: 'CASCADE' })
  hotel: Hotel;

  @Column()
  hotelId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

// Hotel Amenities
@Entity('hotel_amenities')
export class HotelAmenity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string; // "Indoor pool", "Spa", "Free Wifi"

  @Column({ type: 'varchar', length: 50, nullable: true })
  icon: string; // Icon name for frontend

  @Column({ type: 'varchar', length: 50, nullable: true })
  category: string; // "freebie", "amenity"

  @ManyToOne(() => Hotel, (hotel) => hotel.amenities, { onDelete: 'CASCADE' })
  hotel: Hotel;

  @Column()
  hotelId: string;
}

// Hotel Reviews
@Entity('hotel_reviews')
export class HotelReview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_hotel_reviews_userId')
  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_hotel_reviews_user',
  })
  user?: User;

  @Column({ type: 'varchar', length: 100 })
  userName: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  userAvatar: string;

  @Column({ type: 'decimal', precision: 2, scale: 1 })
  rating: number; // 5.0 max

  @Column({ type: 'varchar', length: 20 })
  ratingText: string; // "Amazing", "Very Good", "Good"

  @Column({ type: 'text' })
  comment: string;

  @ManyToOne(() => Hotel, (hotel) => hotel.reviews, { onDelete: 'CASCADE' })
  hotel: Hotel;

  @Column()
  hotelId: string;

  @CreateDateColumn()
  createdAt: Date;
}

// Hotel Bookings
@Entity('hotel_bookings')
export class HotelBooking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  hotelId: string;

  @Column({ type: 'uuid' })
  roomId: string;

  @Index('IDX_hotel_bookings_userId')
  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_hotel_bookings_user',
  })
  user?: User;

  @Column({ type: 'varchar', length: 100, nullable: true })
  guestName: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  guestEmail: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  guestPhone: string;

  @Column({ type: 'date' })
  checkIn: Date;

  @Column({ type: 'date' })
  checkOut: Date;

  @Column({ type: 'int', default: 1 })
  guests: number;

  @Column({ type: 'int', default: 1 })
  roomCount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  basePrice: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  taxes: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  serviceFee: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalPrice: number;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status: string; // pending, confirmed, cancelled, completed

  @Column({ type: 'varchar', length: 20, default: 'full' })
  paymentType: string; // full, partial

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

// Favourites (shared between hotels and flights)
@Entity('favourites')
export class Favourite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_favourites_userId')
  @Column({ type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_favourites_user',
  })
  user?: User;

  @Column({ type: 'varchar', length: 20 })
  itemType: string; // 'hotel' or 'flight'

  @Column({ type: 'uuid' })
  itemId: string;

  @CreateDateColumn()
  createdAt: Date;
}
