import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { expIn, fakeJwt, testProviders } from '../testing/test-providers';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: testProviders });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('isExpired', () => {
    it('is false for a token that expires in the future', () => {
      expect(AuthService.isExpired(fakeJwt(expIn(3600)))).toBeFalse();
    });

    it('is true for an expired token', () => {
      expect(AuthService.isExpired(fakeJwt(expIn(-3600)))).toBeTrue();
    });

    it('treats a token without exp or a garbage token as expired', () => {
      expect(AuthService.isExpired(fakeJwt(undefined))).toBeTrue();
      expect(AuthService.isExpired('not-a-jwt')).toBeTrue();
    });
  });

  it('login posts to the configured API and stores the session', () => {
    const token = fakeJwt(expIn(3600));
    let done = false;
    service
      .login({ email: 'a@b.c', password: 'x' })
      .subscribe(() => (done = true));

    const req = http.expectOne(`${environment.apiBaseUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({
      accessToken: token,
      expiresIn: '1h',
      user: {
        id: 1,
        name: 'A',
        username: 'a',
        email: 'a@b.c',
        gender: 'male',
        role: 'USER',
      },
    });

    expect(done).toBeTrue();
    expect(service.isLoggedIn()).toBeTrue();
    expect(service.getToken()).toBe(token);
    expect(service.getUser()?.email).toBe('a@b.c');
  });

  it('an expired stored token counts as logged out', () => {
    localStorage.setItem('token', fakeJwt(expIn(-3600)));
    localStorage.setItem('user', JSON.stringify({ id: 1 }));
    expect(service.isLoggedIn()).toBeFalse();
    expect(service.getToken()).toBeNull();
    expect(service.getUser()).toBeNull();
  });

  it('logout clears the session and passes the return URL to /login', () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    localStorage.setItem('token', fakeJwt(expIn(3600)));

    service.logout('/hotel-booking/1/2');

    expect(localStorage.getItem('token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/hotel-booking/1/2' },
    });
  });
});
