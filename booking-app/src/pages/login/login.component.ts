import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  standalone: true
})
export class LoginComponent {
  images: string[] = [
    'assets/Rectangle1.png',
    'assets/carousel2.jpg',
    'assets/carousel3.jpg',
  ];

  errorMessage = '';
  isSubmitting = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
  ) {}
  currentIndex = 0;
  user: {
    email: string,
    password: string,
  } = {
      email: '',
      password: ''
    }
  nextSlide() {
    this.currentIndex = (this.currentIndex + 1) % this.images.length;
  }

  prevSlide() {
    this.currentIndex = (this.currentIndex === 0) ? this.images.length - 1 : this.currentIndex - 1;
  }

  handleLogin() {
    this.errorMessage = '';
    if (!this.user.email || !this.user.password) {
      this.errorMessage = 'Please enter your email and password.';
      return;
    }
    this.isSubmitting = true;
    this.authService.login(this.user).subscribe({
      next: () => {
        this.isSubmitting = false;
        void this.router.navigateByUrl(this.safeReturnUrl());
      },
      error: (error: unknown) => {
        this.isSubmitting = false;
        this.errorMessage = LoginComponent.describeError(error);
      },
    });
  }

  /** Only same-app paths are allowed as a return target (no open redirects). */
  private safeReturnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';
    return url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }

  static describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'Cannot reach the server. Please try again.';
      if (error.status === 401) return 'Invalid email or password.';
      if (error.status === 429) return 'Too many attempts. Please wait a minute and try again.';
      const msg = (error.error as { message?: unknown } | null)?.message;
      if (typeof msg === 'string') return msg;
    }
    return 'Login failed. Please try again.';
  }


  handleSignup() {
    this.router.navigate(['/signup'])
  }
}
