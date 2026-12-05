import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { expIn, fakeJwt } from '../../testing/test-providers';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;
  const token = fakeJwt(expIn(3600));
  const api = (p: string) => `${environment.apiBaseUrl}${p}`;
  const ignore = { error: () => undefined };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  it('adds the bearer token to API requests', () => {
    localStorage.setItem('token', token);
    http.get(api('/user/me')).subscribe();
    const req = backend.expectOne(api('/user/me'));
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    req.flush({});
  });

  it('never sends the token to third-party URLs', () => {
    localStorage.setItem('token', token);
    http.get('https://example.com/data').subscribe();
    const req = backend.expectOne('https://example.com/data');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('does not send an expired token', () => {
    localStorage.setItem('token', fakeJwt(expIn(-10)));
    http.get(api('/user/me')).subscribe(ignore);
    const req = backend.expectOne(api('/user/me'));
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('logs out on a 401 from the API', () => {
    localStorage.setItem('token', token);
    const logout = spyOn(auth, 'logout');
    http.get(api('/user/me')).subscribe(ignore);
    backend
      .expectOne(api('/user/me'))
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(logout).toHaveBeenCalled();
  });

  it('does not log out when login itself returns 401 (wrong password)', () => {
    const logout = spyOn(auth, 'logout');
    http.post(api('/auth/login'), {}).subscribe(ignore);
    backend
      .expectOne(api('/auth/login'))
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(logout).not.toHaveBeenCalled();
  });
});
