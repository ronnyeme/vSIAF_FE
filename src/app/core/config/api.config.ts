import { InjectionToken } from '@angular/core';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () =>
    typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? '/api'
      : 'https://backend-vsiaf.onrender.com/api',
});
