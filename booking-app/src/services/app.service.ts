import { HttpClient } from '@angular/common/http';
import { Injectable, signal, WritableSignal } from '@angular/core';
import { Router } from '@angular/router';

interface User {
  id: string,
  google_id: string,
  name: string,
  email: string,
  mobile: string
}
@Injectable({
  providedIn: 'root'
})
export class AppService {
  private mobileView: WritableSignal<boolean> = signal(false);
  private showLogin: WritableSignal<boolean> = signal(false);
  private loggedInUser: WritableSignal<User | null> = signal(null);
  private bannerType: WritableSignal<'flight' | 'hotel'> = signal('flight');

  constructor(private http: HttpClient, private router: Router) {
    this.updateIsMobileView();
    const isLoggedIn = localStorage.getItem('user');
    if (isLoggedIn) {
      this.loggedInUser.set(JSON.parse(isLoggedIn));
      // No redirect here: it broke deep links and page refreshes for logged-in users.
    }
  }

  updateIsMobileView() {
    const width = window.innerWidth;
    if (width < 768) {
      this.mobileView.set(true);
    } else {
      this.mobileView.set(false)
    }
  }

  setShowNavbar(show: boolean) {
    this.showLogin.set(show);
  }

  getShowLogin() {
    return this.showLogin;
  }

  getIsMobileView() {
    return this.mobileView;
  }

  setBannerType(type: 'flight' | 'hotel') {
    this.bannerType.set(type);
  }

  getBannerType() {
    return this.bannerType;
  }
}

