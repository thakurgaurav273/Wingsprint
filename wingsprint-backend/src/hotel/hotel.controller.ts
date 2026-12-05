import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../common/decorators';
import { CurrentUser, Public, Roles } from '../common/decorators';
import { UserRole } from '../user/entities/user.entity';
import {
  AddFavouriteDto,
  CreateAmenityDto,
  CreateBookingDto,
  CreateHotelDto,
  CreateReviewDto,
  CreateRoomDto,
  SearchHotelsDto,
} from './dto/create-hotel.dto';
import { UpdateHotelDto } from './dto/update-hotel.dto';
import { HotelService } from './hotel.service';

@Controller('hotel')
export class HotelController {
  constructor(private readonly hotelService: HotelService) {}

  /** Demo data. Admin only; also available as `npm run seed:demo`. */
  @Roles(UserRole.ADMIN)
  @Post('seed')
  seedData() {
    return this.hotelService.seedSampleData();
  }

  @Public()
  @Get('search')
  searchHotels(@Query() searchDto: SearchHotelsDto) {
    return this.hotelService.searchHotels(searchDto);
  }

  @Public()
  @Get()
  findAll() {
    return this.hotelService.findAll();
  }

  // --- Favourites (authenticated user only) ---------------------------------
  // Declared before `:id` so "favourites" is never parsed as a hotel id.

  @Get('favourites')
  getMyFavourites(@CurrentUser() user: AuthUser) {
    return this.hotelService.getUserFavourites(user.id);
  }

  @Post('favourite')
  addFavourite(@Body() dto: AddFavouriteDto, @CurrentUser() user: AuthUser) {
    return this.hotelService.addFavourite(dto, user.id);
  }

  @Delete('favourite/:itemType/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeFavourite(
    @Param('itemType') itemType: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.hotelService.removeFavourite(user.id, itemType, itemId);
  }

  // --- Bookings (authenticated, owner-scoped) -------------------------------

  @Post('booking')
  createBooking(@Body() dto: CreateBookingDto, @CurrentUser() user: AuthUser) {
    return this.hotelService.createBooking(dto, user.id);
  }

  @Get('bookings/me')
  getMyBookings(@CurrentUser() user: AuthUser) {
    return this.hotelService.getUserBookings(user.id);
  }

  @Get('booking/:id')
  getBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.hotelService.getBookingById(id, user);
  }

  // --- Reviews (authenticated) ----------------------------------------------

  @Post('review')
  createReview(@Body() dto: CreateReviewDto, @CurrentUser() user: AuthUser) {
    return this.hotelService.createReview(dto, user.id);
  }

  // --- Catalogue management (admin) -----------------------------------------

  @Roles(UserRole.ADMIN)
  @Post()
  create(@Body() createHotelDto: CreateHotelDto) {
    return this.hotelService.createHotel(createHotelDto);
  }

  @Roles(UserRole.ADMIN)
  @Post('room')
  createRoom(@Body() dto: CreateRoomDto) {
    return this.hotelService.createRoom(dto);
  }

  @Roles(UserRole.ADMIN)
  @Post('amenity')
  createAmenity(@Body() dto: CreateAmenityDto) {
    return this.hotelService.createAmenity(dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateHotelDto: UpdateHotelDto,
  ) {
    return this.hotelService.updateHotel(id, updateHotelDto);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.hotelService.deleteHotel(id);
  }

  // --- Public reads by id (declared last) -----------------------------------

  @Public()
  @Get(':id/rooms')
  getRooms(@Param('id', ParseUUIDPipe) hotelId: string) {
    return this.hotelService.getRoomsByHotel(hotelId);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.hotelService.findById(id);
  }
}
