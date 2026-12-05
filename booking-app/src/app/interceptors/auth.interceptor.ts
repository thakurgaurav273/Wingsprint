import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../../services/auth.service';

/** Endpoints where a 401 means "wrong credentials", not "session expired". */
const CREDENTIAL_ENDPOINTS = ['/auth/login', '/auth/register'];

/**
 * - Adds `Authorization: Bearer <token>` to requests for our own API only
 *   (never to third-party URLs).
 * - On a 401 from the API, ends the session and sends the user to /login,
 *   remembering where they were.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const isApiCall = req.url.startsWith(environment.apiBaseUrl);
  const token = isApiCall ? auth.getToken() : null;

  const request = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      const isCredentialCall = CREDENTIAL_ENDPOINTS.some((p) =>
        req.url.includes(p),
      );
      if (
        isApiCall &&
        !isCredentialCall &&
        error instanceof HttpErrorResponse &&
        error.status === 401
      ) {
        const here = router.url;
        auth.logout(here && !here.startsWith('/login') ? here : undefined);
      }
      return throwError(() => error);
    }),
  );
};
