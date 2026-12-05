import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface Hotel {
    id: string;
    name: string;
    description: string;
    address: string;
    city: string;
    country: string;
    latitude: number;
    longitude: number;
    starRating: number;
    rating: number;
    reviewCount: number;
    mainImage: string;
    images: string[];
    rooms: HotelRoom[];
    amenities: HotelAmenity[];
    reviews: HotelReview[];
}

export interface HotelRoom {
    id: string;
    name: string;
    description: string;
    capacity: number;
    beds: string;
    basePrice: number;
    image: string;
    isAvailable: boolean;
    totalRooms: number;
    availableRooms: number;
}

export interface HotelAmenity {
    id: string;
    name: string;
    icon: string;
    category: string;
}

export interface HotelReview {
    id: string;
    userName: string;
    userAvatar: string;
    rating: number;
    ratingText: string;
    comment: string;
    createdAt: string;
}

export interface HotelBooking {
    id: string;
    hotelId: string;
    roomId: string;
    userId: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    checkIn: string;
    checkOut: string;
    guests: number;
    roomCount: number;
    basePrice: number;
    taxes: number;
    serviceFee: number;
    totalPrice: number;
    status: string;
    paymentType: string;
}

export interface SearchHotelsParams {
    city?: string;
    country?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    starRating?: number;
    amenities?: string[];
    freeBreakfast?: boolean;
    freeParking?: boolean;
    freeWifi?: boolean;
    freeCancellation?: boolean;
    sortBy?: string;
}

export interface CreateBookingData {
    hotelId: string;
    roomId: string;
    userId?: string;
    guestName?: string;
    guestEmail?: string;
    guestPhone?: string;
    checkIn: string;
    checkOut: string;
    guests?: number;
    roomCount?: number;
    paymentType?: 'full' | 'partial';
}

@Injectable({
    providedIn: 'root'
})
export class HotelsService {
    private baseUrl = `${environment.apiBaseUrl}/hotel`;

    constructor(private http: HttpClient) { }

    // Get all hotels
    getAllHotels(): Observable<Hotel[]> {
        return this.http.get<Hotel[]>(this.baseUrl);
    }

    // Get hotel by ID
    getHotelById(id: string): Observable<Hotel> {
        return this.http.get<Hotel>(`${this.baseUrl}/${id}`);
    }

    // Search hotels with filters
    searchHotels(params: SearchHotelsParams): Observable<{ hotels: Hotel[]; total: number }> {
        let httpParams = new HttpParams();

        if (params.city) httpParams = httpParams.set('city', params.city);
        if (params.country) httpParams = httpParams.set('country', params.country);
        if (params.checkIn) httpParams = httpParams.set('checkIn', params.checkIn);
        if (params.checkOut) httpParams = httpParams.set('checkOut', params.checkOut);
        if (params.guests) httpParams = httpParams.set('guests', params.guests.toString());
        if (params.rooms) httpParams = httpParams.set('rooms', params.rooms.toString());
        if (params.minPrice !== undefined) httpParams = httpParams.set('minPrice', params.minPrice.toString());
        if (params.maxPrice !== undefined) httpParams = httpParams.set('maxPrice', params.maxPrice.toString());
        if (params.minRating) httpParams = httpParams.set('minRating', params.minRating.toString());
        if (params.starRating) httpParams = httpParams.set('starRating', params.starRating.toString());
        if (params.freeBreakfast) httpParams = httpParams.set('freeBreakfast', 'true');
        if (params.freeParking) httpParams = httpParams.set('freeParking', 'true');
        if (params.freeWifi) httpParams = httpParams.set('freeWifi', 'true');
        if (params.freeCancellation) httpParams = httpParams.set('freeCancellation', 'true');
        if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);

        return this.http.get<{ hotels: Hotel[]; total: number }>(`${this.baseUrl}/search`, { params: httpParams });
    }

    // Get rooms for a hotel
    getRoomsByHotel(hotelId: string): Observable<HotelRoom[]> {
        return this.http.get<HotelRoom[]>(`${this.baseUrl}/${hotelId}/rooms`);
    }

    // Create a booking
    createBooking(data: CreateBookingData): Observable<HotelBooking> {
        return this.http.post<HotelBooking>(`${this.baseUrl}/booking`, data);
    }

    // Get booking by ID
    getBookingById(id: string): Observable<HotelBooking> {
        return this.http.get<HotelBooking>(`${this.baseUrl}/booking/${id}`);
    }

    // Get the signed-in user's bookings
    getMyBookings(): Observable<HotelBooking[]> {
        return this.http.get<HotelBooking[]>(`${this.baseUrl}/bookings/me`);
    }

    // Add to the signed-in user's favourites
    addFavourite(itemType: 'hotel' | 'flight', itemId: string): Observable<unknown> {
        return this.http.post(`${this.baseUrl}/favourite`, { itemType, itemId });
    }

    // Remove from the signed-in user's favourites
    removeFavourite(itemType: 'hotel' | 'flight', itemId: string): Observable<unknown> {
        return this.http.delete(`${this.baseUrl}/favourite/${itemType}/${itemId}`);
    }

    // Get the signed-in user's favourites
    getMyFavourites(): Observable<{ hotels: Hotel[]; flightIds: string[] }> {
        return this.http.get<{ hotels: Hotel[]; flightIds: string[] }>(`${this.baseUrl}/favourites`);
    }
}
