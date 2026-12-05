import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Provider, EnvironmentProviders } from '@angular/core';
import { provideRouter } from '@angular/router';

/** Standard providers for unit tests: a fake HttpClient backend and an empty router. */
export const testProviders: (Provider | EnvironmentProviders)[] = [
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
];

/** Builds an unsigned JWT-shaped token with the given `exp` (seconds since epoch). */
export function fakeJwt(exp: number | undefined): string {
  const b64 = (o: object) =>
    btoa(JSON.stringify(o))
      .replace(/=+$/, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  return `${b64({ alg: 'HS256' })}.${b64({ sub: 1, exp })}.signature`;
}

/** `exp` value `seconds` from now (negative = in the past). */
export const expIn = (seconds: number) =>
  Math.floor(Date.now() / 1000) + seconds;
