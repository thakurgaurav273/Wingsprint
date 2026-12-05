import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlightsService } from '../../services/flights.service';

@Component({
    selector: 'app-flight-details',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './flight-details.component.html',
    styleUrls: ['./flight-details.component.scss']
})
export class FlightDetailsComponent implements OnInit {
    flightId: string | null = null;
    flight: any = null;
    selectedClass: 'economy' | 'first' | 'business' = 'economy';
    isFavorite = false;

    // Feature thumbnails for gallery
    featureThumbnails = [
        'assets/flight.jpeg',
        'assets/flight.jpeg',
        'assets/flight.jpeg',
        'assets/flight.jpeg',
        'assets/flight.jpeg',
        'assets/flight.jpeg',
        'assets/flight.jpeg',
        'assets/flight.jpeg',
    ];

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private flightsService: FlightsService
    ) { }

    ngOnInit(): void {
        this.flightId = this.route.snapshot.paramMap.get('id');
        if (this.flightId) {
            this.loadFlightDetails(this.flightId);
        }
    }

    loadFlightDetails(id: string): void {
        this.flightsService.getFlightById(id).subscribe({
            next: (data: any) => {
                this.flight = this.mapFlightData(data);
            },
            error: (err: Error) => {
                console.error('Error loading flight details:', err);
            }
        });
    }

    // Map API response to template-friendly format
    mapFlightData(data: any): any {
        const pattern = data.recurringPatterns?.[0];
        const departureTime = pattern?.departureTime || '12:00:00';
        const arrivalTime = pattern?.arrivalTime || '14:00:00';

        return {
            id: data.id,
            flightNumber: data.flightNumber,
            airline: data.airline,
            aircraft: data.aircraft,
            airlineLogo: data.airlineLogo || 'assets/emirates.png',
            rating: 4.2,
            reviewCount: 54,
            originAirport: data.originAirport,
            destinationAirport: data.destinationAirport,
            location: `${data.airline} - ${data.originAirport} to ${data.destinationAirport}`,
            classTemplates: data.classTemplates || [],
            policies: [
                'Pre-flight cleaning, installation of cabin HEPA filters.',
                'Pre-flight health screening questions.'
            ],
            segments: [
                {
                    date: new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
                    departureTime: this.formatTime(departureTime),
                    arrivalTime: this.formatTime(arrivalTime),
                    origin: data.originAirport,
                    destination: data.destinationAirport,
                    duration: this.calculateDuration(departureTime, arrivalTime),
                    airline: data.airline,
                    aircraft: data.aircraft,
                    amenities: ['wifi', 'power', 'entertainment', 'meal']
                }
            ]
        };
    }

    formatTime(time: string): string {
        const [hours, minutes] = time.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'pm' : 'am';
        const hour12 = h % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    }

    calculateDuration(dep: string, arr: string): string {
        const [dh, dm] = dep.split(':').map(Number);
        const [ah, am] = arr.split(':').map(Number);
        let diffMins = (ah * 60 + am) - (dh * 60 + dm);
        if (diffMins < 0) diffMins += 24 * 60;
        const hours = Math.floor(diffMins / 60);
        const mins = diffMins % 60;
        return `${hours}h ${mins}m`;
    }

    selectClass(classType: 'economy' | 'first' | 'business'): void {
        this.selectedClass = classType;
    }

    getPrice(): number {
        if (!this.flight?.classTemplates?.length) return 0;
        const classTemplate = this.flight.classTemplates.find(
            (c: any) => c.className.toLowerCase() === this.selectedClass
        );
        return classTemplate?.basePrice || this.flight.classTemplates[0]?.basePrice || 0;
    }

    toggleFavorite(): void {
        this.isFavorite = !this.isFavorite;
    }

    share(): void {
        if (navigator.share) {
            navigator.share({
                title: `${this.flight?.airline} ${this.flight?.aircraft}`,
                text: `Check out this flight!`,
                url: window.location.href
            });
        }
    }

    bookNow(): void {
        this.router.navigate(['/booking', this.flightId]);
    }

    goBack(): void {
        this.router.navigate(['/search-results']);
    }
}

