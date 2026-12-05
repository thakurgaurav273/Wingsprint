import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class FlightsService {

  constructor(private readonly http: HttpClient) { }
  BaseURL = environment.apiBaseUrl;

  getAllFlights() {
    return this.http.get(`${this.BaseURL}/flight`);
  }

  getFlightById(id: string): Observable<any> {
    return this.http.get(`${this.BaseURL}/flight/${id}`);
  }

  getFilteredFlights(origin: string, destination: string, departureDate: Date) {
    return this.http.post(`${this.BaseURL}/flight/filterFlight`, {
      origin,
      destination,
      departureDate
    });
  }

}
