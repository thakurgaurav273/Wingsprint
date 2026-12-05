import { PartialType } from '@nestjs/mapped-types';
import { CreateHotelDto, CreateRoomDto } from './create-hotel.dto';

export class UpdateHotelDto extends PartialType(CreateHotelDto) {}
export class UpdateRoomDto extends PartialType(CreateRoomDto) {}
