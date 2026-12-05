import { testProviders } from '../../testing/test-providers';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Flight, FlightCardComponent } from './flight-card.component';

const sampleFlight: Flight = {
  id: 'f1',
  flightNumber: 'WS101',
  airline: 'WingSprint Air',
  aircraft: 0,
  originAirport: 0,
  airlineLogo: 0,
  destinationAirport: 'BOM',
  departureTime: '10:30:00',
  duration: '2h 15m',
  totalCapacity: 180,
  recurringPatterns: [{ departureTime: '10:30:00', arrivalTime: '12:45:00' }],
  flightType: 'domestic',
  status: 'scheduled',
  createdAt: new Date(),
  updatedAt: new Date(),
  classTemplates: [],
};

describe('FlightCardComponent', () => {
  let component: FlightCardComponent;
  let fixture: ComponentFixture<FlightCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FlightCardComponent],
      providers: testProviders,
    })
    .compileComponents();

    fixture = TestBed.createComponent(FlightCardComponent);
    component = fixture.componentInstance;
    component.flight = sampleFlight;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
