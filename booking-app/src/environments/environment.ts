/**
 * Production build settings (used by `ng build`).
 * Values here are compiled into public JavaScript — never put secrets here.
 */
export const environment = {
  production: true,
  /** Same-origin API path; the host/reverse proxy routes /api to the backend. */
  apiBaseUrl: '/api/v1',
  /**
   * Google Maps Embed API key (browser key, restrict it by HTTP referrer).
   * Leave empty to show a plain "Open in Google Maps" link instead of the map.
   */
  googleMapsEmbedKey: '',
};
