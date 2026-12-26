import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { StaffStore } from '../staff.store';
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

/** Staff with a given permission (a Site Admin has them all). The API checks it again on every call. */
export const permissionGuard =
  (permission: string): CanActivateFn =>
  async () => {
    const staff = inject(StaffStore);
    const router = inject(Router);
    await staff.load();
    return staff.can(permission) ? true : router.createUrlTree(['/admin']);
  };

/** /admin on its own: send staff to the first tab they are allowed to open. */
export const adminHomeGuard: CanActivateFn = async () => {
  const staff = inject(StaffStore);
  const router = inject(Router);
  await staff.load();
  const first = ADMIN_HOME_ORDER.find((t) => (t.admin ? staff.isAdmin() : staff.can(t.permission!)));
  return router.createUrlTree(['/admin', first?.path ?? 'none']);
};

/** Tab order for the admin console; also decides where /admin lands. */
export const ADMIN_HOME_ORDER: { path: string; permission?: string; admin?: boolean }[] = [
  { path: 'directory', permission: 'viewFullProfiles' },
  { path: 'tickets', permission: 'handleTickets' },
  { path: 'reports', permission: 'reviewReports' },
  { path: 'members', permission: 'assignPlans' },
  { path: 'upgrade-requests', permission: 'assignPlans' },
  { path: 'lists', permission: 'manageLists' },
  { path: 'plans', admin: true },
  { path: 'staff', admin: true },
  { path: 'audit', admin: true },
];
