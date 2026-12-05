import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HotelsService, Hotel, HotelRoom } from '../../services/hotels.service';
import { environment } from '../../environments/environment';

@Component({
    selector: 'app-hotel-details',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './hotel-details.component.html',
    styleUrls: ['./hotel-details.component.scss']
})
export class HotelDetailsComponent implements OnInit {
    hotel: Hotel | null = null;
    selectedImageIndex = 0;
    isFavourite = false;
    isLoading = true;

    // Booking params
    checkIn = '';
    checkOut = '';
    guests = 2;
    rooms = 1;

    // Quick info items
    quickInfoItems = [
        { icon: 'near_park', label: 'Near park' },
        { icon: 'near_nightlife', label: 'Near nightlife' },
        { icon: 'near_theater', label: 'Near theater' },
        { icon: 'clean_hotel', label: 'Clean Hotel' }
    ];

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private hotelsService: HotelsService
    ) { }

    ngOnInit(): void {
        const hotelId = this.route.snapshot.paramMap.get('id');

        // Get query params for booking
        this.route.queryParams.subscribe(params => {
            this.checkIn = params['checkIn'] || this.getDefaultCheckIn();
            this.checkOut = params['checkOut'] || this.getDefaultCheckOut();
            this.guests = parseInt(params['guests']) || 2;
            this.rooms = parseInt(params['rooms']) || 1;
        });

        if (hotelId) {
            this.loadHotel(hotelId);
        }

        this.loadFavouriteStatus(hotelId);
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

    loadHotel(id: string): void {
        this.isLoading = true;
        this.hotelsService.getHotelById(id).subscribe({
            next: (hotel) => {
                this.hotel = hotel;
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Error loading hotel:', err);
                this.isLoading = false;
            }
        });
    }

    loadFavouriteStatus(hotelId: string | null): void {
        if (!hotelId) return;
        const stored = localStorage.getItem('hotelFavourites');
        if (stored) {
            const favourites = JSON.parse(stored);
            this.isFavourite = favourites.includes(hotelId);
        }
    }

    selectImage(index: number): void {
        this.selectedImageIndex = index;
    }

    getMainImage(): string {
        if (!this.hotel) return '';
        if (this.hotel.images && this.hotel.images.length > this.selectedImageIndex) {
            return this.hotel.images[this.selectedImageIndex];
        }
        return this.hotel.mainImage;
    }

    getAllImages(): string[] {
        if (!this.hotel) return [];
        const images = this.hotel.images || [];
        if (this.hotel.mainImage && !images.includes(this.hotel.mainImage)) {
            return [this.hotel.mainImage, ...images];
        }
        return images.length > 0 ? images : [this.hotel.mainImage];
    }

    getStarArray(count: number): number[] {
        return Array(count).fill(0);
    }

    getRatingText(rating: number): string {
        if (rating >= 4.5) return 'Amazing';
        if (rating >= 4) return 'Very Good';
        if (rating >= 3) return 'Good';
        return 'Fair';
    }

    getFreebies(): any[] {
        if (!this.hotel?.amenities) return [];
        return this.hotel.amenities.filter(a => a.category === 'freebie');
    }

    getAmenities(): any[] {
        if (!this.hotel?.amenities) return [];
        return this.hotel.amenities.filter(a => a.category === 'amenity');
    }

    toggleFavourite(): void {
        if (!this.hotel) return;
        this.isFavourite = !this.isFavourite;

        const stored = localStorage.getItem('hotelFavourites');
        let favourites: string[] = stored ? JSON.parse(stored) : [];

        if (this.isFavourite) {
            if (!favourites.includes(this.hotel.id)) {
                favourites.push(this.hotel.id);
            }
        } else {
            favourites = favourites.filter(id => id !== this.hotel!.id);
        }

        localStorage.setItem('hotelFavourites', JSON.stringify(favourites));
    }

    share(): void {
        if (navigator.share && this.hotel) {
            navigator.share({
                title: this.hotel.name,
                text: `Check out ${this.hotel.name}!`,
                url: window.location.href
            });
        }
    }

    bookRoom(room: HotelRoom): void {
        if (!this.hotel) return;
        this.router.navigate(['/hotel-booking', this.hotel.id, room.id], {
            queryParams: {
                checkIn: this.checkIn,
                checkOut: this.checkOut,
                guests: this.guests,
                rooms: this.rooms
            }
        });
    }

    goBack(): void {
        this.router.navigate(['/hotel-search']);
    }

    formatDate(dateStr: string): string {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    }

    formatReviewDate(dateStr: string): string {
        const date = new Date(dateStr);
        const now = new Date();
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return '1 day ago';
        if (diffDays < 7) return `${diffDays} days ago`;
        if (diffDays < 30) return `${Math.floor(diffDays / 7)} week(s) ago`;
        return `${Math.floor(diffDays / 30)} month(s) ago`;
    }

    /** Static map image, or '' when no Maps key is configured (the template then shows a link). */
    getStaticMapUrl(): string {
        const key = environment.googleMapsEmbedKey;
        if (!this.hotel || !key || this.hotel.latitude == null || this.hotel.longitude == null) return '';
        const center = `${this.hotel.latitude},${this.hotel.longitude}`;
        return `https://maps.googleapis.com/maps/api/staticmap?center=${encodeURIComponent(center)}&zoom=15&size=800x300&maptype=roadmap&key=${encodeURIComponent(key)}`;
    }

    openInGoogleMaps(): void {
        if (!this.hotel) return;
        const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(this.hotel.address)}`;
        window.open(url, '_blank');
    }
}
