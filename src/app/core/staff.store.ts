import { Injectable, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { apiV1StaffMeGet } from '../api/fn/staff-me/api-v-1-staff-me-get';

/** Permission keys, matching the API's StaffPermissions. */
export const PERM = {
  tickets: 'handleTickets',
  profiles: 'viewFullProfiles',
  plans: 'assignPlans',
  biodata: 'downloadBiodata',
  lists: 'manageLists',
  suspend: 'deactivateMembers',
  reports: 'reviewReports',
} as const;

/**
 * What the signed-in staff member may do. The API checks every call again; this only decides which
 * admin tabs and buttons to show.
 */
@Injectable({ providedIn: 'root' })
export class StaffStore {
  private readonly api = inject(Api);
  private loading: Promise<void> | null = null;

  readonly permissions = signal<string[]>([]);
  readonly isAdmin = signal(false);

  can(permission: string): boolean {
    return this.permissions().includes(permission);
  }

  load(force = false): Promise<void> {
    if (force) this.loading = null;
    this.loading ??= this.api.invoke(apiV1StaffMeGet).then(
      (me) => {
        this.permissions.set(me.permissions);
        this.isAdmin.set(me.roles.includes('Admin'));
      },
      () => {
        this.loading = null;
        this.permissions.set([]);
        this.isAdmin.set(false);
      },
    );
    return this.loading;
  }

  clear(): void {
    this.loading = null;
    this.permissions.set([]);
    this.isAdmin.set(false);
  }
}
