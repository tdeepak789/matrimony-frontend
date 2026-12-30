import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminDirectoryUserIdBiodataGet } from '../../api/fn/admin-directory/api-v-1-admin-directory-user-id-biodata-get';
import { apiV1AdminDirectoryUserIdGet } from '../../api/fn/admin-directory/api-v-1-admin-directory-user-id-get';
import { apiV1AdminDirectoryUserIdReactivatePost } from '../../api/fn/admin-directory/api-v-1-admin-directory-user-id-reactivate-post';
import { apiV1AdminDirectoryUserIdSuspendPost } from '../../api/fn/admin-directory/api-v-1-admin-directory-user-id-suspend-post';
import { DirectoryDetail as Detail } from '../../api/models/directory-detail';
import { NamedRef } from '../../api/models/named-ref';
import { errorMessage } from '../../core/problem';
import { PERM, StaffStore } from '../../core/staff.store';
import { ApiUrlPipe } from '../../shared/api-url.pipe';
import { BiodataService } from '../../shared/biodata';
import { formatTime } from '../../shared/date-time';
import { CATEGORY_LABELS } from '../support/support-labels';
import { TicketCategory } from '../../api/models/ticket-category';

/** A member's full profile for staff: contact, date of birth, all photos, plan, reports and tickets. */
@Component({
  selector: 'app-directory-detail',
  imports: [DatePipe, RouterLink, MatButtonModule, ApiUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/admin/directory" class="back">← Directory</a>
    @if (error() && !d()) {
      <p class="error-banner" role="alert">{{ error() }}</p>
    } @else if (d(); as m) {
      @let p = m.profile;
      <div class="head">
        <div>
          <h2>{{ p.firstName }} {{ p.lastName }}</h2>
          <div>
            @if (m.suspended) { <span class="tag bad">Suspended</span> } @else if (!m.isActive) { <span class="tag">Deactivated</span> } @else { <span class="tag ok">Active</span> }
            @if (!p.visibleToOthers) { <span class="tag">Profile hidden: {{ p.basicsCompleted ? 'missing ' + p.missingTradition.join(', ') : 'basics missing' }}</span> }
            <span class="tag">Plan: {{ m.planName }}{{ m.planExpiresAt ? ' until ' + (m.planExpiresAt | date: 'd MMM y') : '' }}</span>
            <span class="tag">{{ p.completionPercent }}% complete</span>
          </div>
        </div>
        <div class="actions">
          @if (staff.can(perm.biodata)) {
            <button mat-stroked-button type="button" (click)="biodata()">📄 Download biodata</button>
          }
          @if (staff.can(perm.suspend)) {
            @if (m.suspended || !m.isActive) {
              <button mat-flat-button type="button" (click)="reactivate()" [disabled]="busy()">Reactivate</button>
            } @else {
              <button mat-stroked-button type="button" (click)="askSuspend.set(!askSuspend())">Suspend</button>
            }
          }
        </div>
      </div>

      @if (askSuspend()) {
        <div class="auth-card">
          <p>Suspending hides the profile and blocks sign-in until a staff member reactivates it.</p>
          <input class="reason" placeholder="Reason (optional, kept in the audit log)" maxlength="300" (input)="reason.set($any($event.target).value)" />
          <div class="actions">
            <button mat-button type="button" (click)="askSuspend.set(false)">Cancel</button>
            <button mat-flat-button type="button" (click)="suspend()" [disabled]="busy()">Suspend member</button>
          </div>
        </div>
      }
      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

      @if (m.photos.length) {
        <div class="photos">
          @for (ph of m.photos; track ph.id) { <img [src]="ph.largeUrl | apiUrl" alt="" loading="lazy" /> }
        </div>
      }

      <div class="cards">
        <div class="auth-card">
          <h3>Contact and account</h3>
          <dl class="kv">
            <dt>📱 Mobile</dt><dd>{{ m.phone }} ({{ m.profile.phoneVerified ? "verified" : "not verified" }})</dd>
            <dt>✉️ Email</dt><dd>{{ m.email }}</dd>
            <dt>Joined</dt><dd>{{ m.createdAt | date: 'd MMM y' }}</dd>
            <dt>Profile created by</dt><dd>{{ p.createdFor }}</dd>
            <dt>Interests</dt><dd>{{ m.interests.sent }} sent · {{ m.interests.received }} received · {{ m.interests.accepted }} accepted</dd>
            <dt>Photo privacy</dt><dd>{{ p.photoVisibility }}</dd>
          </dl>
        </div>
        <div class="auth-card">
          <h3>Basics</h3>
          <dl class="kv">
            <dt>Gender</dt><dd>{{ p.gender ?? '—' }}</dd>
            <dt>🎂 Date of birth</dt><dd>{{ p.dateOfBirth ?? '—' }}</dd>
            <dt>Time of birth</dt><dd>{{ p.timeOfBirth ? time(p.timeOfBirth) : '—' }}</dd>
            <dt>Marital status</dt><dd>{{ p.maritalStatus ?? '—' }}</dd>
            <dt>Mother tongue</dt><dd>{{ n(p.motherTongue) }}</dd>
            <dt>Height</dt><dd>{{ p.heightCm ? p.heightCm + ' cm' : '—' }}</dd>
          </dl>
        </div>
        <div class="auth-card">
          <h3>Tradition</h3>
          <dl class="kv">
            <dt>Caste</dt><dd>{{ n(p.caste) }}</dd>
            <dt>Sub-caste</dt><dd>{{ n(p.subCaste) }}</dd>
            <dt>Gothram</dt><dd>{{ p.gothram ?? '—' }}</dd>
            <dt>Star</dt><dd>{{ n(p.star) }}</dd>
            <dt>Rasi</dt><dd>{{ n(p.rasi) }}</dd>
          </dl>
        </div>
        <div class="auth-card">
          <h3>Career and places</h3>
          <dl class="kv">
            <dt>Education</dt><dd>{{ n(p.education) }}</dd>
            <dt>Occupation</dt><dd>{{ n(p.occupationType) }} · {{ n(p.occupation) }}</dd>
            <dt>Income</dt><dd>{{ p.annualIncomeLakh !== null && p.annualIncomeLakh !== undefined ? '₹ ' + p.annualIncomeLakh + ' LPA' : '—' }}</dd>
            <dt>Native place</dt><dd>{{ place(p.nativeTown, p.nativeCity, p.nativeState) }}</dd>
            <dt>Works in</dt><dd>{{ p.workCityText ? p.workCityText + ', ' + n(p.workCountry) : place(p.workTown, p.workCity, p.workState) + ', ' + n(p.workCountry) }}</dd>
            <dt>Food</dt><dd>{{ n(p.diet) }}</dd>
          </dl>
        </div>
        <div class="auth-card">
          <h3>About</h3>
          <p>{{ p.about || '—' }}</p>
        </div>
        <div class="auth-card">
          <h3>Reports against this member ({{ m.reportsAgainst.length }})</h3>
          @for (r of m.reportsAgainst; track r.id) {
            <p class="small"><b>{{ r.reason }}</b> by {{ r.reporterName }} · {{ r.status }} · {{ r.createdAt | date: 'd MMM y' }}{{ r.details ? ' · ' + r.details : '' }}</p>
          } @empty { <p class="muted">None.</p> }
        </div>
        <div class="auth-card">
          <h3>Support requests ({{ m.tickets.length }})</h3>
          @for (t of m.tickets; track t.id) {
            <p class="small">
              @if (staff.can(perm.tickets)) { <a [routerLink]="['/admin/tickets', t.id]">{{ t.subject }}</a> } @else { {{ t.subject }} }
              · {{ category(t.category) }} · {{ t.status }}
            </p>
          } @empty { <p class="muted">None.</p> }
        </div>
      </div>
    } @else {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .back { text-decoration: none; color: var(--brand-accent); font-weight: 600; }
    .head { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; align-items: flex-start; margin: 8px 0 16px; }
    h2 { font-family: var(--font-display); font-size: 34px; margin: 0 0 6px; }
    h3 { margin: 0 0 8px; font-size: 18px; color: var(--brand-accent); }
    .actions { margin: 0; }
    .tag { display: inline-block; margin: 0 6px 4px 0; padding: 2px 10px; border-radius: 99px; font-size: 13px; background: var(--mat-sys-surface-container-high); }
    .tag.ok { background: color-mix(in srgb, var(--ok) 18%, transparent); color: var(--ok); }
    .tag.bad { background: color-mix(in srgb, var(--bad) 18%, transparent); color: var(--bad); }
    .photos { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .photos img { height: 190px; border-radius: 12px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; align-items: start; }
    .reason { width: 100%; box-sizing: border-box; font: inherit; padding: 8px; border-radius: 8px; border: 1px solid var(--mat-sys-outline-variant); background: transparent; color: inherit; }
  `,
})
export class DirectoryDetailPage {
  protected readonly api = inject(Api);
  protected readonly staff = inject(StaffStore);
  private readonly snack = inject(MatSnackBar);
  private readonly bio = inject(BiodataService);

  readonly id = input.required<string>();
  protected readonly perm = PERM;
  protected readonly d = signal<Detail | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly askSuspend = signal(false);
  protected readonly reason = signal('');
  protected readonly fullName = computed(() => `${this.d()?.profile.firstName ?? ''} ${this.d()?.profile.lastName ?? ''}`.trim());

  constructor() {
    void this.staff.load();
    effect(() => void this.load(this.id()));
  }

  private async load(id: string): Promise<void> {
    this.error.set('');
    try {
      this.d.set(await this.api.invoke(apiV1AdminDirectoryUserIdGet, { userId: id }));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected n(r: NamedRef | null | undefined): string {
    return r?.name ?? '—';
  }

  protected place(a: NamedRef | null | undefined, b: NamedRef | null | undefined, c: NamedRef | null | undefined): string {
    return [a?.name, b?.name, c?.name].filter(Boolean).join(', ') || '—';
  }

  protected time(t: string): string {
    return formatTime(t);
  }

  protected category(c: string): string {
    return CATEGORY_LABELS[c as TicketCategory] ?? c;
  }

  protected biodata(): void {
    const id = this.id();
    this.bio.open(() => this.api.invoke(apiV1AdminDirectoryUserIdBiodataGet, { userId: id }), `biodata-${this.fullName().replace(/\s+/g, '-').toLowerCase() || 'member'}`);
  }

  protected async suspend(): Promise<void> {
    await this.act(() => this.api.invoke(apiV1AdminDirectoryUserIdSuspendPost, { userId: this.id(), body: { reason: this.reason().trim() || null } }), 'Member suspended');
    this.askSuspend.set(false);
  }

  protected reactivate(): Promise<void> {
    return this.act(() => this.api.invoke(apiV1AdminDirectoryUserIdReactivatePost, { userId: this.id() }), 'Member reactivated');
  }

  private async act(fn: () => Promise<unknown>, done: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
      this.snack.open(done, 'OK', { duration: 3000 });
      await this.load(this.id());
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
