import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { ApiConfiguration } from './api/api-configuration';
import { RuntimeConfigService } from './core/runtime-config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch()),
    provideAppInitializer(async () => {
      // inject() only works before the first await.
      const config = inject(RuntimeConfigService);
      const api = inject(ApiConfiguration);
      await config.load();
      api.rootUrl = config.apiBaseUrl;
    }),
  ],
};
