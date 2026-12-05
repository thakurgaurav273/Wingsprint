import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { BannerComponent } from "../../components/banner/banner.component";
import { AppService } from '../../services/app.service';
import { LoginComponent } from "../login/login.component";

@Component({
  selector: 'booking-app-home-page',
  imports: [BannerComponent, LoginComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  backgroundImage = 'assets/Rectangle.png';
  showLoginCard = false;

  constructor(private appService: AppService, private router: Router) {
    // effect(()=>{
    //   this.showLoginCard = this.appService.getShowLogin()();
    // })
  }

  seeAllPlaces(): void {
    // Navigate to a destinations/places page or show all
    this.router.navigate(['/search-results']);
  }

  seeAllFlights(): void {
    // Navigate to flight search results
    this.router.navigate(['/search-results']);
  }

  bookFlight(destination: string): void {
    // Navigate to search with destination pre-filled
    this.router.navigate(['/search-results'], { queryParams: { destination } });
  }
}
