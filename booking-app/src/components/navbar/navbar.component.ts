import { CommonModule } from '@angular/common';
import { Component, effect, OnInit } from '@angular/core';
import { AppService } from '../../services/app.service';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { IOptionsProps, DropDownComponent } from '../drop-down/drop-down.component';

@Component({
  selector: 'booking-app-navbar',
  imports: [CommonModule, DropDownComponent],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss'
})
export class NavbarComponent implements OnInit {
  activeTab = "flight";
  isMobileDevice = false;
  showDropdown = false;
  loggedInUser: any = null;
  showProfileDropdown = false;

  profileOptions: IOptionsProps[] = [];
  navbarOptions: IOptionsProps[] = [];

  // Default placeholder avatar (SVG data URI)
  get userAvatar(): string {
    if (this.loggedInUser?.profile) {
      return this.loggedInUser.profile;
    }
    // Return a placeholder avatar SVG
    return 'assets/user-placeholder.svg';
  }

  get userName(): string {
    return this.loggedInUser?.name || 'User';
  }

  get userEmail(): string {
    return this.loggedInUser?.email || '';
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
    this.appService.setBannerType(tab as 'flight' | 'hotel');
  }

  constructor(private appService: AppService, private readonly authService: AuthService, private router: Router) {
    effect(() => {
      this.isMobileDevice = this.appService.getIsMobileView()();
      this.loggedInUser = this.authService.getUser();
    })
  }


  toggleDropdown = () => {
    this.showDropdown = !this.showDropdown;
  }

  toggleShowProfileDropdown = () => {
    this.showProfileDropdown = !this.showProfileDropdown;
  }

  handleLogin = () => {
    this.router.navigate(['/login'])
  }

  handleSignup = () => {
    this.router.navigate(['/signup'])
  }

  ngOnInit() {
    this.navbarOptions = [
      {
        id: 'find_flight',
        title: 'Find Flights',
        iconUrl: 'assets/airplane.svg',
        onClick: () => this.setActiveTab('flight')
      },
      {
        id: 'find_stays',
        title: 'Find Stays',
        iconUrl: 'assets/ion_bed.svg',
        onClick: () => this.setActiveTab('hotel')
      },
      {
        id: 'login',
        title: 'Login',
        iconUrl: 'assets/ion_bed.svg',
        onClick: () => this.handleLogin()
      },
      {
        id: 'signup',
        title: 'Signup',
        iconUrl: 'assets/ion_bed.svg',
        onClick: () => this.handleSignup()
      }
    ];
    this.profileOptions = [
      {
        id: 'my_account',
        title: 'My Account',
        iconUrl: 'assets/user.svg',
        onClick: () => this.router.navigate(['/account'])
      },
      {
        id: 'my_bookings',
        title: 'My Bookings',
        iconUrl: 'assets/booking.svg',
        onClick: () => this.router.navigate(['/bookings'])
      },
      {
        id: 'favourites',
        title: 'Favourites',
        iconUrl: 'assets/heart.svg',
        onClick: () => this.router.navigate(['/favourites'])
      },
      {
        id: 'settings',
        title: 'Settings',
        iconUrl: 'assets/settings.svg',
        onClick: () => this.router.navigate(['/settings'])
      },
      {
        id: 'logout',
        title: 'Logout',
        iconUrl: 'assets/logout.svg',
        onClick: () => this.authService.logout()
      }
    ]
  }
}
