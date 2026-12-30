import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { ApiConfiguration } from './api/api-configuration';
import { AuthStore } from './core/auth/auth.store';
import { authInterceptor } from './core/auth/auth.interceptor';
import { RuntimeConfigService } from './core/runtime-config';

/**
 * After a new release (or a dev rebuild) a tab that is still open asks for page files that no longer exist, and the
 * link seems to do nothing. Reload once on that exact URL to pick up the new files.
 */
function reloadOnStaleChunk(error: { error?: unknown; url?: string }): void {
  const message = String((error.error as Error | undefined)?.message ?? error.error ?? '');
  if (!/dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(message)) return;
  const key = 'chunk-reload';
  if (sessionStorage.getItem(key) === error.url) return; // already tried this URL: do not loop
  sessionStorage.setItem(key, error.url ?? '');
  location.assign(error.url ?? location.href);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withNavigationErrorHandler(reloadOnStaleChunk)),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    provideNativeDateAdapter(),
    { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline', subscriptSizing: 'dynamic' } },
    provideAppInitializer(async () => {
      // inject() only works before the first await.
      const config = inject(RuntimeConfigService);
      const api = inject(ApiConfiguration);
      const auth = inject(AuthStore);
      await config.load();
      api.rootUrl = config.apiBaseUrl;
      // Restore the session from the refresh cookie before the first screen renders.
      await auth.init();
    }),
  ],
};
