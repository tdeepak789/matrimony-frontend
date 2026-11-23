import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { RuntimeConfigService } from '../runtime-config';
import { AuthStore } from './auth.store';

/** Sign-in style endpoints never get a bearer token and never trigger a refresh on 401. */
const isAnonymousAuthCall = (url: string) =>
  /\/api\/v1\/auth\/(login|register|refresh|forgot-password|reset-password)/.test(url);

/**
 * For API calls only: send cookies (the refresh token), attach the bearer token, and on a 401
 * try one silent refresh then repeat the request. If that fails the member is sent to sign in.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiBase = inject(RuntimeConfigService).apiBaseUrl;
  if (!req.url.startsWith(apiBase)) return next(req);

  const store = inject(AuthStore);
  const router = inject(Router);

  const withAuth = (r: HttpRequest<unknown>) => {
    const token = store.token;
    const base = r.clone({ withCredentials: true });
    return token && !isAnonymousAuthCall(r.url) ? base.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : base;
  };

  return next(withAuth(req)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || isAnonymousAuthCall(req.url)) {
        return throwError(() => error);
      }
      return from(store.refresh()).pipe(
        switchMap((ok) => {
          if (ok) return next(withAuth(req));
          void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
          return throwError(() => error);
        }),
      );
    }),
  );
};
