import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../environments/environment';

export interface AuthUser {
  id: number;
  name: string;
  username: string;
  email: string;
  gender: string;
  profile?: string;
  role: 'USER' | 'ADMIN';
}

export interface LoginResponse {
  user: AuthUser;
  accessToken: string;
  expiresIn: string;
}

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

/**
 * Holds the session. The access token is a short-lived JWT; the browser treats
 * an expired token as "logged out" without waiting for the server to say so.
 * (A rotating HttpOnly refresh cookie replaces localStorage in a later milestone.)
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  readonly apiUrl = environment.apiBaseUrl;
  private readonly isAuthenticatedSubject = new BehaviorSubject<boolean>(
    this.isLoggedIn(),
  );
  readonly isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
  ) {}

  login(credentials: {
    email: string;
    password: string;
  }): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.apiUrl}/auth/login`, credentials)
      .pipe(
        tap((response) => {
          if (response.accessToken) {
            localStorage.setItem(TOKEN_KEY, response.accessToken);
            localStorage.setItem(USER_KEY, JSON.stringify(response.user));
            this.isAuthenticatedSubject.next(true);
          }
        }),
      );
  }

  register(userData: unknown): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/register`, userData);
  }

  /** Clears the session and goes to the login page (optionally returning afterwards). */
  logout(returnUrl?: string): void {
    this.clearSession();
    void this.router.navigate(['/login'], {
      queryParams: returnUrl ? { returnUrl } : undefined,
    });
  }

  /** Forget the session without navigating. */
  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.isAuthenticatedSubject.next(false);
  }

  isLoggedIn(): boolean {
    const token = localStorage.getItem(TOKEN_KEY);
    return !!token && !AuthService.isExpired(token);
  }

  /** The token, or null when missing or expired. */
  getToken(): string | null {
    const token = localStorage.getItem(TOKEN_KEY);
    return token && !AuthService.isExpired(token) ? token : null;
  }

  getUser(): AuthUser | null {
    if (!this.isLoggedIn()) return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }

  /** Reads `exp` from the JWT payload. Unreadable tokens count as expired. */
  static isExpired(token: string, nowMs = Date.now()): boolean {
    try {
      const payload = token.split('.')[1];
      if (!payload) return true;
      const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      const { exp } = JSON.parse(json) as { exp?: number };
      return typeof exp !== 'number' || exp * 1000 <= nowMs;
    } catch {
      return true;
    }
  }
}
