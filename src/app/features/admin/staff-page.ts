import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminPermissionsGet } from '../../api/fn/admin-staff/api-v-1-admin-permissions-get';
import { apiV1AdminPermissionsPut } from '../../api/fn/admin-staff/api-v-1-admin-permissions-put';
import { apiV1AdminStaffGet } from '../../api/fn/admin-staff/api-v-1-admin-staff-get';
import { apiV1AdminStaffManagersPost } from '../../api/fn/admin-staff/api-v-1-admin-staff-managers-post';
import { apiV1AdminStaffUserIdRestorePost } from '../../api/fn/admin-staff/api-v-1-admin-staff-user-id-restore-post';
import { apiV1AdminStaffUserIdSuspendPost } from '../../api/fn/admin-staff/api-v-1-admin-staff-user-id-suspend-post';
import { PermissionItem } from '../../api/models/permission-item';
import { StaffMember } from '../../api/models/staff-member';
import { errorMessage } from '../../core/problem';

/** Site Admin: what Managers may do, and the staff accounts. Route: /admin/staff */
@Component({
  selector: 'app-staff-page',
  imports: [DatePipe, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-card">
      <h2>🛡️ Manager permissions</h2>
      <p class="muted small">Tick what every Manager may do. The Site Admin can always do everything. The API checks these on every call.</p>
      @for (p of perms(); track p.key) {
        <label class="perm">
          <input type="checkbox" [checked]="p.enabled" (change)="toggle(p.key, $any($event.target).checked)" />
          <span><b>{{ p.label }}</b><br /><span class="muted small">{{ p.hint }}</span></span>
        </label>
      }
      <div class="actions"><button mat-flat-button type="button" (click)="savePerms()" [disabled]="!dirty() || busy()">Save permissions</button></div>
    </div>

    <div class="auth-card">
      <h2>👥 Staff accounts</h2>
      <table>
        <thead><tr><th>Email</th><th>Mobile</th><th>Role</th><th>Since</th><th></th></tr></thead>
        <tbody>
          @for (s of staff(); track s.userId) {
            <tr>
              <td>{{ s.email }}</td><td>{{ s.phone }}</td>
              <td>{{ s.role }}{{ s.suspended ? ' (suspended)' : '' }}</td>
              <td class="small">{{ s.createdAt | date: 'd MMM y' }}</td>
              <td>
                @if (s.role === 'Manager') {
                  <button mat-stroked-button type="button" (click)="setSuspended(s, !s.suspended)" [disabled]="busy()">{{ s.suspended ? 'Restore' : 'Suspend' }}</button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>

      <h3>Add a Manager</h3>
      <form [formGroup]="form" (ngSubmit)="create()" novalidate class="form-grid">
        <mat-form-field><mat-label>Email</mat-label><input matInput type="email" formControlName="email" /><mat-error>Enter a valid email</mat-error></mat-form-field>
        <mat-form-field><mat-label>Mobile number</mat-label><input matInput type="tel" formControlName="phone" /><mat-error>Enter a mobile number</mat-error></mat-form-field>
        <mat-form-field>
          <mat-label>Temporary password</mat-label>
          <input matInput type="password" formControlName="password" autocomplete="new-password" />
          <mat-hint>At least 8 characters with a number. Share it securely; they can change it from Account.</mat-hint>
          <mat-error>At least 8 characters with a number</mat-error>
        </mat-form-field>
        <div class="actions"><button mat-flat-button type="submit" [disabled]="busy()">Create Manager</button></div>
      </form>
    </div>
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
  `,
  styles: `
    h2 { font-family: var(--font-display); font-size: 26px; margin: 0 0 8px; color: var(--brand-accent); }
    h3 { margin: 18px 0 8px; }
    .perm { display: flex; gap: 12px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--mat-sys-outline-variant); cursor: pointer; }
    .perm input { margin-top: 4px; width: 18px; height: 18px; accent-color: var(--brand-accent); }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px; text-align: left; border-bottom: 1px solid var(--mat-sys-outline-variant); }
  `,
})
export class StaffPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly perms = signal<PermissionItem[]>([]);
  protected readonly staff = signal<StaffMember[]>([]);
  protected readonly dirty = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.minLength(8)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/\d/)]],
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [p, s] = await Promise.all([this.api.invoke(apiV1AdminPermissionsGet), this.api.invoke(apiV1AdminStaffGet)]);
      this.perms.set(p);
      this.staff.set(s);
      this.dirty.set(false);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected toggle(key: string, on: boolean): void {
    this.perms.update((l) => l.map((p) => (p.key === key ? { ...p, enabled: on } : p)));
    this.dirty.set(true);
  }

  protected async savePerms(): Promise<void> {
    await this.run(async () => {
      this.perms.set(await this.api.invoke(apiV1AdminPermissionsPut, { body: { enabled: this.perms().filter((p) => p.enabled).map((p) => p.key) } }));
      this.dirty.set(false);
    }, 'Permissions saved');
  }

  protected async create(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    await this.run(async () => {
      await this.api.invoke(apiV1AdminStaffManagersPost, { body: this.form.getRawValue() });
      this.form.reset();
      await this.load();
    }, 'Manager created');
  }

  protected async setSuspended(s: StaffMember, suspended: boolean): Promise<void> {
    await this.run(async () => {
      await this.api.invoke(suspended ? apiV1AdminStaffUserIdSuspendPost : apiV1AdminStaffUserIdRestorePost, { userId: s.userId });
      await this.load();
    }, suspended ? 'Manager suspended' : 'Manager restored');
  }

  private async run(fn: () => Promise<void>, done: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
      this.snack.open(done, 'OK', { duration: 3000 });
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
