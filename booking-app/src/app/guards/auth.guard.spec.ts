import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import {
  expIn,
  fakeJwt,
  testProviders,
} from '../../testing/test-providers';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  const run = (url: string) =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: testProviders });
  });

  afterEach(() => localStorage.clear());

  it('allows a signed-in user', () => {
    localStorage.setItem('token', fakeJwt(expIn(3600)));
    expect(run('/favourites')).toBeTrue();
  });

  it('sends a guest to /login with the requested URL', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(
      true,
    );
    expect(run('/hotel-booking/h1/r1')).toBeFalse();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/hotel-booking/h1/r1' },
    });
  });

  it('treats an expired token as signed out', () => {
    localStorage.setItem('token', fakeJwt(expIn(-60)));
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    expect(run('/favourites')).toBeFalse();
  });
});
