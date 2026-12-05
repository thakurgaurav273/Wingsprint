import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HotelsService, Hotel } from '../../services/hotels.service';

@Component({
    selector: 'app-favourites',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './favourites.component.html',
    styleUrls: ['./favourites.component.scss']
})
export class FavouritesComponent implements OnInit {
    activeTab: 'flights' | 'hotels' = 'flights';
    favouriteHotels: Hotel[] = [];
    favouriteFlightIds: string[] = [];
    isLoading = true;

    constructor(
        private router: Router,
        private hotelsService: HotelsService
    ) { }

    ngOnInit(): void {
        this.loadFavourites();
    }

    loadFavourites(): void {
        this.isLoading = true;

        // Load hotel favourites from local storage
        const hotelIds = this.getStoredFavourites('hotelFavourites');
        const flightIds = this.getStoredFavourites('flightFavourites');

        this.favouriteFlightIds = flightIds;

        // Load hotel details for favourited hotels
        if (hotelIds.length > 0) {
            this.hotelsService.getAllHotels().subscribe({
                next: (hotels) => {
                    this.favouriteHotels = hotels.filter(h => hotelIds.includes(h.id));
                    this.isLoading = false;
                },
                error: (err) => {
                    console.error('Error loading hotels:', err);
                    this.isLoading = false;
                }
            });
        } else {
            this.isLoading = false;
        }
    }

    getStoredFavourites(key: string): string[] {
        const stored = localStorage.getItem(key);
        return stored ? JSON.parse(stored) : [];
    }

    selectTab(tab: 'flights' | 'hotels'): void {
        this.activeTab = tab;
    }

    getStarArray(count: number): number[] {
        return Array(count).fill(0);
    }

    getLowestPrice(hotel: Hotel): number {
        if (!hotel.rooms || hotel.rooms.length === 0) return 0;
        return Math.min(...hotel.rooms.map(r => Number(r.basePrice)));
    }

    getRatingText(rating: number): string {
        if (rating >= 4.5) return 'Amazing';
        if (rating >= 4) return 'Very Good';
        if (rating >= 3) return 'Good';
        return 'Fair';
    }

    viewHotel(hotel: Hotel): void {
        this.router.navigate(['/hotel-details', hotel.id]);
    }

    removeHotelFavourite(hotelId: string, event: Event): void {
        event.stopPropagation();
        this.favouriteHotels = this.favouriteHotels.filter(h => h.id !== hotelId);

        const stored = this.getStoredFavourites('hotelFavourites');
        const updated = stored.filter(id => id !== hotelId);
        localStorage.setItem('hotelFavourites', JSON.stringify(updated));
    }

    removeFlightFavourite(flightId: string): void {
        this.favouriteFlightIds = this.favouriteFlightIds.filter(id => id !== flightId);
        localStorage.setItem('flightFavourites', JSON.stringify(this.favouriteFlightIds));
    }

    viewFlight(flightId: string): void {
        this.router.navigate(['/flight-details', flightId]);
    }
}
