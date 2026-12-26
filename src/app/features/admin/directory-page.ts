import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Api } from '../../api/api';
import { apiV1AdminDirectoryGet } from '../../api/fn/admin-directory/api-v-1-admin-directory-get';
import { apiV1AdminPlansGet } from '../../api/fn/admin-subscriptions/api-v-1-admin-plans-get';
import { DirectoryPage as Page } from '../../api/models/directory-page';
import { PlanSummary } from '../../api/models/plan-summary';
import { errorMessage } from '../../core/problem';
import { MetadataStore } from '../../core/metadata.store';
import { StaffStore } from '../../core/staff.store';

const PAGE_SIZE = 25;

/** Staff directory: find members with filters, open a full profile. Route: /admin/directory */
@Component({
  selector: 'app-directory-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="filters" (submit)="$event.preventDefault(); apply()">
      <mat-form-field class="grow">
        <mat-label>Name, email or mobile</mat-label>
        <input matInput [value]="search()" (input)="search.set($any($event.target).value)" />
      </mat-form-field>
      <label>Gender
        <select (change)="gender.set($any($event.target).value)">
          <option value="">Any</option><option value="Female">Female</option><option value="Male">Male</option>
        </select>
      </label>
      <label>Caste
        <select (change)="casteId.set($any($event.target).value)">
          <option value="">Any</option>
          @for (c of castes(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
        </select>
      </label>
      @if (plans().length) {
        <label>Plan
          <select (change)="planId.set($any($event.target).value)">
            <option value="">Any</option>
            @for (p of plans(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
          </select>
        </label>
      }
      <label>Account
        <select (change)="active.set($any($event.target).value)">
          <option value="">Any</option><option value="true">Active</option><option value="false">Deactivated or suspended</option>
        </select>
      </label>
      <label>Profile
        <select (change)="visible.set($any($event.target).value)">
          <option value="">Any</option><option value="true">Visible to others</option><option value="false">Hidden (incomplete)</option>
        </select>
      </label>
      <label>Joined from <input type="date" (change)="from.set($any($event.target).value)" /></label>
      <label>to <input type="date" (change)="to.set($any($event.target).value)" /></label>
      <button mat-flat-button type="submit">Search</button>
    </form>

    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

    <div class="table-wrap">
      <table>
        <thead><tr><th>Member</th><th>Contact</th><th>Gender · age</th><th>Caste</th><th>Plan</th><th>Status</th><th>Joined</th></tr></thead>
        <tbody>
          @for (m of page()?.items; track m.userId) {
            <tr>
              <td><a [routerLink]="['/admin/directory', m.userId]"><b>{{ m.name }}</b></a></td>
              <td class="small">{{ m.email }}<br />{{ m.phone }}</td>
              <td>{{ m.gender ?? '—' }}{{ m.age ? ' · ' + m.age : '' }}</td>
              <td>{{ m.caste ?? '—' }}</td>
              <td>{{ m.planName }}</td>
              <td>
                @if (m.suspended) { <span class="tag bad">Suspended</span> }
                @else if (!m.isActive) { <span class="tag">Deactivated</span> }
                @if (!m.profileVisible) { <span class="tag">Hidden</span> }
              </td>
              <td class="small">{{ m.createdAt | date: 'd MMM y' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="muted">{{ loading() ? 'Loading…' : 'No members match.' }}</td></tr>
          }
        </tbody>
      </table>
    </div>

    @if (page(); as p) {
      <div class="pager">
        <span class="muted">{{ p.total }} members · page {{ p.page }} of {{ pages() }}</span>
        <button mat-stroked-button type="button" (click)="go(p.page - 1)" [disabled]="p.page <= 1 || loading()">Previous</button>
        <button mat-stroked-button type="button" (click)="go(p.page + 1)" [disabled]="p.page >= pages() || loading()">Next</button>
      </div>
    }
  `,
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; margin-bottom: 12px; }
    .filters .grow { flex: 1 1 240px; }
    label { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    select, input[type='date'] { font: inherit; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 8px; background: transparent; color: inherit; }
    .table-wrap { overflow-x: auto; border-radius: 16px; border: 1.5px solid var(--mat-sys-outline-variant); background: var(--mat-sys-surface-container-low); }
    table { width: 100%; border-collapse: collapse; min-width: 860px; }
    th, td { padding: 10px 12px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--mat-sys-outline-variant); }
    a { color: var(--brand-accent); text-decoration: none; }
    .tag { display: inline-block; margin: 0 4px 2px 0; padding: 0 8px; border-radius: 99px; font-size: 12px; background: var(--mat-sys-surface-container-high); }
    .tag.bad { background: color-mix(in srgb, var(--bad) 18%, transparent); color: var(--bad); }
    .pager { display: flex; gap: 10px; align-items: center; justify-content: flex-end; margin-top: 12px; }
  `,
})
export class DirectoryPage {
  private readonly api = inject(Api);
  private readonly meta = inject(MetadataStore);
  private readonly staff = inject(StaffStore);

  protected readonly search = signal('');
  protected readonly gender = signal('');
  protected readonly casteId = signal('');
  protected readonly planId = signal('');
  protected readonly active = signal('');
  protected readonly visible = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');

  protected readonly page = signal<Page | null>(null);
  protected readonly plans = signal<PlanSummary[]>([]);
  protected readonly castes = computed(() => this.meta.bundle()?.castes ?? []);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly pages = computed(() => Math.max(1, Math.ceil((this.page()?.total ?? 0) / PAGE_SIZE)));

  constructor() {
    void this.meta.load();
    // Only the Site Admin can read the plan list (used for the plan filter).
    void this.staff.load().then(() => {
      if (this.staff.isAdmin()) this.api.invoke(apiV1AdminPlansGet).then((p) => this.plans.set(p), () => undefined);
    });
    void this.load(1);
  }

  protected apply(): void {
    void this.load(1);
  }

  protected go(page: number): void {
    void this.load(page);
  }

  private async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.page.set(
        await this.api.invoke(apiV1AdminDirectoryGet, {
          search: this.search().trim() || undefined,
          gender: (this.gender() || undefined) as 'Female' | 'Male' | undefined,
          casteId: this.casteId() || undefined,
          planId: this.planId() || undefined,
          active: this.active() === '' ? undefined : this.active() === 'true',
          profileVisible: this.visible() === '' ? undefined : this.visible() === 'true',
          joinedFrom: this.from() || undefined,
          joinedTo: this.to() || undefined,
          page,
          pageSize: PAGE_SIZE,
        }),
      );
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}
