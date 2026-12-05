import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HotelService } from './hotel.service';
import { HotelController } from './hotel.controller';
import {
  Hotel,
  HotelRoom,
  HotelAmenity,
  HotelReview,
  HotelBooking,
  Favourite,
} from './entities/hotel.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Hotel,
      HotelRoom,
      HotelAmenity,
      HotelReview,
      HotelBooking,
      Favourite,
    ]),
  ],
  controllers: [HotelController],
  providers: [HotelService],
  exports: [HotelService],
})
export class HotelModule {}
