import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlightsService } from '../../services/flights.service';

@Component({
    selector: 'app-flight-booking',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './flight-booking.component.html',
    styleUrls: ['./flight-booking.component.scss']
})
export class FlightBookingComponent implements OnInit {
    flightId: string | null = null;
    flight: any = null;
    paymentOption: 'full' | 'partial' = 'full';
    phoneNumber = '';
    showCardSection = false;

    // Saved card (mock)
    savedCard = {
        type: 'visa',
        lastFour: '4321',
        expiry: '02/27'
    };

    // Price breakdown
    priceBreakdown = {
        baseFare: 400,
        discount: 0,
        taxes: 0,
        serviceFee: 0,
        total: 400
    };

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
                this.calculatePrices();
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
        const economyPrice = data.classTemplates?.find((c: any) => c.className === 'Economy')?.basePrice || 0;

        return {
            id: data.id,
            flightNumber: data.flightNumber,
            airline: data.airline,
            aircraft: data.aircraft,
            airlineLogo: data.airlineLogo || 'assets/emirates.png',
            mainImage: 'assets/flight.jpeg',
            rating: 4.2,
            reviewCount: 54,
            price: economyPrice,
            returnDate: new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
            duration: this.calculateDuration(departureTime, arrivalTime),
            originAirport: data.originAirport,
            destinationAirport: data.destinationAirport,
            segment: {
                departureTime: this.formatTime(departureTime),
                arrivalTime: this.formatTime(arrivalTime),
                origin: data.originAirport,
                destination: data.destinationAirport
            },
            amenities: ['wifi', 'power', 'entertainment', 'meal'],
            classTemplates: data.classTemplates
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

    calculatePrices(): void {
        const basePrice = this.flight?.price || 0;
        const taxes = Math.round(basePrice * 0.12 * 100) / 100;
        const serviceFee = Math.round(basePrice * 0.05 * 100) / 100;

        this.priceBreakdown = {
            baseFare: basePrice,
            discount: 0,
            taxes: taxes,
            serviceFee: serviceFee,
            total: basePrice + taxes + serviceFee
        };
    }

    selectPaymentOption(option: 'full' | 'partial'): void {
        this.paymentOption = option;
    }

    getPartialAmount(): number {
        return Math.round(this.priceBreakdown.total * 0.5 * 100) / 100;
    }

    continueWithPhone(): void {
        if (!this.phoneNumber) {
            alert('Please enter your phone number');
            return;
        }
        this.showCardSection = true;
    }

    // Social login is not available yet; these buttons fall back to email login.
    loginWithFacebook(): void {
        this.continueWithEmail();
    }

    loginWithGoogle(): void {
        this.continueWithEmail();
    }

    loginWithApple(): void {
        this.continueWithEmail();
    }

    continueWithEmail(): void {
        this.router.navigate(['/login']);
    }

    addNewCard(): void {
        alert('Saving cards is not available. Payments will use a hosted, PCI-compliant checkout.');
    }

    processPayment(): void {
        // Flight booking and payment are not implemented yet (booking lifecycle + Razorpay test mode
        // arrive in later milestones). Never tell the user a booking was confirmed when it was not.
        alert('Online flight booking is not available yet. No booking was made and you have not been charged.');
    }

    goBack(): void {
        this.router.navigate(['/flight-details', this.flightId]);
    }
}
