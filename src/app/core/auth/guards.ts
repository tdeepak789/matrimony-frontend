import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/**
 * Route guards are a convenience for the UI only. The API enforces every rule again,
 * so a member who edits the browser's JavaScript still cannot reach anything they are not allowed to.
 */

export const authGuard: CanActivateFn = (_route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);
  return store.isSignedIn() ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Only for people who are not signed in (login, register). */
export const guestGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.isSignedIn() ? inject(Router).createUrlTree(['/']) : true;
};

export const staffGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.isStaff() ? true : inject(Router).createUrlTree(['/']);
};

/** Site Admin only (list management, roles, plans). */
export const adminGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return store.user()?.roles.includes('Admin') ? true : inject(Router).createUrlTree(['/']);
};
