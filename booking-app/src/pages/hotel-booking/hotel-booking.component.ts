import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HotelsService, Hotel, HotelRoom, CreateBookingData } from '../../services/hotels.service';
import { AuthService } from '../../services/auth.service';

@Component({
    selector: 'app-hotel-booking',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './hotel-booking.component.html',
    styleUrls: ['./hotel-booking.component.scss']
})
export class HotelBookingComponent implements OnInit {
    hotel: Hotel | null = null;
    room: HotelRoom | null = null;
    isLoading = true;
    isBooking = false;
    bookingSuccess = false;

    // Booking details
    hotelId = '';
    roomId = '';
    checkIn = '';
    checkOut = '';
    guests = 2;
    rooms = 1;

    // Payment
    paymentType: 'full' | 'partial' = 'full';

    // Price breakdown
    nightlyRate = 0;
    numberOfNights = 1;
    basePrice = 0;
    discount = 0;
    taxes = 0;
    serviceFee = 0;
    totalPrice = 0;

    // Login form
    phoneNumber = '';
    email = '';
    isLoggedIn = false;
    bookingReference = '';

    constructor(
        private route: ActivatedRoute,
        public router: Router,
        private hotelsService: HotelsService,
        private authService: AuthService
    ) { }

    ngOnInit(): void {
        this.hotelId = this.route.snapshot.paramMap.get('hotelId') || '';
        this.roomId = this.route.snapshot.paramMap.get('roomId') || '';

        this.route.queryParams.subscribe(params => {
            this.checkIn = params['checkIn'] || this.getDefaultCheckIn();
            this.checkOut = params['checkOut'] || this.getDefaultCheckOut();
            this.guests = parseInt(params['guests']) || 2;
            this.rooms = parseInt(params['rooms']) || 1;
        });

        // Check if user is logged in
        this.isLoggedIn = this.authService.isLoggedIn();

        if (this.hotelId) {
            this.loadHotelData();
        }
    }

    getDefaultCheckIn(): string {
        const today = new Date();
        today.setDate(today.getDate() + 1);
        return today.toISOString().split('T')[0];
    }

    getDefaultCheckOut(): string {
        const today = new Date();
        today.setDate(today.getDate() + 2);
        return today.toISOString().split('T')[0];
    }

    loadHotelData(): void {
        this.isLoading = true;
        this.hotelsService.getHotelById(this.hotelId).subscribe({
            next: (hotel) => {
                this.hotel = hotel;
                this.room = hotel.rooms?.find(r => r.id === this.roomId) || hotel.rooms?.[0] || null;
                this.calculatePrices();
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Error loading hotel:', err);
                this.isLoading = false;
            }
        });
    }

    calculatePrices(): void {
        if (!this.room) return;

        this.nightlyRate = Number(this.room.basePrice);
        this.numberOfNights = this.calculateNights();
        this.basePrice = this.nightlyRate * this.numberOfNights * this.rooms;
        this.discount = 0; // Could be calculated based on promo code
        this.taxes = this.basePrice * 0.12; // 12% tax
        this.serviceFee = this.basePrice * 0.05; // 5% service fee
        this.totalPrice = this.basePrice - this.discount + this.taxes + this.serviceFee;
    }

    calculateNights(): number {
        const start = new Date(this.checkIn);
        const end = new Date(this.checkOut);
        const diff = end.getTime() - start.getTime();
        return Math.ceil(diff / (1000 * 60 * 60 * 24)) || 1;
    }

    selectPaymentType(type: 'full' | 'partial'): void {
        this.paymentType = type;
    }

    getPartialPayment(): number {
        return this.totalPrice * 0.5; // 50% now
    }

    formatDate(dateStr: string): string {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    }

    proceedWithBooking(): void {
        if (!this.isLoggedIn && !this.phoneNumber && !this.email) {
            alert('Please login or provide contact details to proceed');
            return;
        }

        this.isBooking = true;

        const bookingData: CreateBookingData = {
            hotelId: this.hotelId,
            roomId: this.roomId,
            checkIn: this.checkIn,
            checkOut: this.checkOut,
            guests: this.guests,
            roomCount: this.rooms,
            paymentType: this.paymentType,
            // Empty strings would fail server validation; omit blank contact fields.
            guestPhone: this.phoneNumber?.trim() || undefined,
            guestEmail: this.email?.trim() || undefined
        };

        this.hotelsService.createBooking(bookingData).subscribe({
            next: (booking) => {
                this.isBooking = false;
                this.bookingSuccess = true;
                this.bookingReference = booking.id;
            },
            error: (err) => {
                console.error('Error creating booking:', err);
                this.isBooking = false;
                alert('Error creating booking. Please try again.');
            }
        });
    }

    loginWithGoogle(): void {
        // Implement Google login
        // Social login is not available yet.
    }

    loginWithFacebook(): void {
        // Implement Facebook login
        // Social login is not available yet.
    }

    loginWithApple(): void {
        // Implement Apple login
        // Social login is not available yet.
    }

    continueWithEmail(): void {
        // Navigate to email login
        this.router.navigate(['/login']);
    }

    goBack(): void {
        this.router.navigate(['/hotel-details', this.hotelId]);
    }
}
