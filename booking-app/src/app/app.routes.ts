import { Routes } from '@angular/router';
import { HomeComponent } from '../pages/home/home.component';
import { authGuard } from './guards/auth.guard';

// Home is eager (first paint); every other page is lazy-loaded so its code
// and styles download only when the user navigates there.
export const routes: Routes = [
    { path: '', component: HomeComponent }, // Public: browsing needs no account
    {
        path: 'login',
        loadComponent: () => import('../pages/login/login.component').then(m => m.LoginComponent),
    },
    {
        path: 'signup',
        loadComponent: () => import('../pages/signup/signup.component').then(m => m.SignUpComponent),
    },
    {
        path: 'search-results', // Public
        loadComponent: () => import('../pages/search-results/search-results.component').then(m => m.SearchResultsComponent),
    },
    {
        path: 'flight-details/:id', // Public
        loadComponent: () => import('../pages/flight-details/flight-details.component').then(m => m.FlightDetailsComponent),
    },
    {
        path: 'booking/:id', // Protected
        canActivate: [authGuard],
        loadComponent: () => import('../pages/flight-booking/flight-booking.component').then(m => m.FlightBookingComponent),
    },
    {
        path: 'hotel-search', // Public
        loadComponent: () => import('../pages/hotel-search-results/hotel-search-results.component').then(m => m.HotelSearchResultsComponent),
    },
    {
        path: 'hotel-details/:id', // Public
        loadComponent: () => import('../pages/hotel-details/hotel-details.component').then(m => m.HotelDetailsComponent),
    },
    {
        path: 'hotel-booking/:hotelId/:roomId', // Protected
        canActivate: [authGuard],
        loadComponent: () => import('../pages/hotel-booking/hotel-booking.component').then(m => m.HotelBookingComponent),
    },
    {
        path: 'favourites', // Protected
        canActivate: [authGuard],
        loadComponent: () => import('../pages/favourites/favourites.component').then(m => m.FavouritesComponent),
    },
    {
        path: 'forgot-password',
        loadComponent: () => import('../pages/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent),
    },
    { path: '**', redirectTo: '' }
];
