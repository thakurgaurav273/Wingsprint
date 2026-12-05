import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { HotelsService, Hotel, SearchHotelsParams } from '../../services/hotels.service';

@Component({
    selector: 'app-hotel-search-results',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './hotel-search-results.component.html',
    styleUrls: ['./hotel-search-results.component.scss']
})
export class HotelSearchResultsComponent implements OnInit {
    hotels: Hotel[] = [];
    totalHotels = 0;
    isLoading = true;

    // Search form
    destination = '';
    checkIn = '';
    checkOut = '';
    guests = 2;
    rooms = 1;

    // Filters
    minPrice = 0;
    maxPrice = 1200;
    selectedRatings: number[] = [];
    selectedTab: 'hotels' | 'motels' | 'resorts' = 'hotels';
    sortBy = 'recommended';

    // Freebies
    freeBreakfast = false;
    freeParking = false;
    freeWifi = false;
    freeAirportShuttle = false;
    freeCancellation = false;

    // Amenities
    amenities = {
        frontDesk: false,
        airConditioned: false,
        fitness: false,
        pool: false
    };

    // Favourites (local storage for now)
    favouriteIds = new Set<string>();

    constructor(
        private hotelsService: HotelsService,
        private router: Router,
        private route: ActivatedRoute
    ) { }

    ngOnInit(): void {
        // Get query params from URL
        this.route.queryParams.subscribe(params => {
            this.destination = params['city'] || params['destination'] || '';
            this.checkIn = params['checkIn'] || this.getDefaultCheckIn();
            this.checkOut = params['checkOut'] || this.getDefaultCheckOut();
            this.guests = parseInt(params['guests']) || 2;
            this.rooms = parseInt(params['rooms']) || 1;
            this.searchHotels();
        });

        this.loadFavourites();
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

    searchHotels(): void {
        this.isLoading = true;
        const params: SearchHotelsParams = {
            city: this.destination,
            checkIn: this.checkIn,
            checkOut: this.checkOut,
            guests: this.guests,
            rooms: this.rooms,
            minPrice: this.minPrice > 0 ? this.minPrice : undefined,
            maxPrice: this.maxPrice < 1200 ? this.maxPrice : undefined,
            freeBreakfast: this.freeBreakfast || undefined,
            freeParking: this.freeParking || undefined,
            freeWifi: this.freeWifi || undefined,
            freeCancellation: this.freeCancellation || undefined,
            sortBy: this.sortBy,
            minRating: this.selectedRatings.length > 0 ? Math.min(...this.selectedRatings) : undefined
        };

        this.hotelsService.searchHotels(params).subscribe({
            next: (response) => {
                this.hotels = response.hotels;
                this.totalHotels = response.total;
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Error searching hotels:', err);
                this.isLoading = false;
                // Load all hotels as fallback
                this.loadAllHotels();
            }
        });
    }

    loadAllHotels(): void {
        this.hotelsService.getAllHotels().subscribe({
            next: (hotels) => {
                this.hotels = hotels;
                this.totalHotels = hotels.length;
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Error loading hotels:', err);
                this.isLoading = false;
            }
        });
    }

    onSearch(): void {
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {
                city: this.destination,
                checkIn: this.checkIn,
                checkOut: this.checkOut,
                guests: this.guests,
                rooms: this.rooms
            },
            queryParamsHandling: 'merge'
        });
        this.searchHotels();
    }

    applyFilters(): void {
        this.searchHotels();
    }

    selectTab(tab: 'hotels' | 'motels' | 'resorts'): void {
        this.selectedTab = tab;
        // Could filter by type if backend supports it
    }

    toggleRating(rating: number): void {
        const index = this.selectedRatings.indexOf(rating);
        if (index >= 0) {
            this.selectedRatings.splice(index, 1);
        } else {
            this.selectedRatings.push(rating);
        }
        this.applyFilters();
    }

    isRatingSelected(rating: number): boolean {
        return this.selectedRatings.includes(rating);
    }

    onSortChange(): void {
        this.searchHotels();
    }

    getLowestPrice(hotel: Hotel): number {
        if (!hotel.rooms || hotel.rooms.length === 0) return 0;
        return Math.min(...hotel.rooms.map(r => Number(r.basePrice)));
    }

    getStarArray(count: number): number[] {
        return Array(count).fill(0);
    }

    getAmenityCount(hotel: Hotel): number {
        return hotel.amenities?.length || 0;
    }

    viewHotel(hotel: Hotel): void {
        this.router.navigate(['/hotel-details', hotel.id], {
            queryParams: {
                checkIn: this.checkIn,
                checkOut: this.checkOut,
                guests: this.guests,
                rooms: this.rooms
            }
        });
    }

    toggleFavourite(hotelId: string, event: Event): void {
        event.stopPropagation();
        if (this.favouriteIds.has(hotelId)) {
            this.favouriteIds.delete(hotelId);
        } else {
            this.favouriteIds.add(hotelId);
        }
        this.saveFavourites();
    }

    isFavourite(hotelId: string): boolean {
        return this.favouriteIds.has(hotelId);
    }

    loadFavourites(): void {
        const stored = localStorage.getItem('hotelFavourites');
        if (stored) {
            this.favouriteIds = new Set(JSON.parse(stored));
        }
    }

    saveFavourites(): void {
        localStorage.setItem('hotelFavourites', JSON.stringify([...this.favouriteIds]));
    }

    showMoreResults(): void {
        // Implement pagination if needed
    }

    formatDate(dateStr: string): string {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
}
