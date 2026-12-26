import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminReportsGet } from '../../api/fn/admin-reports/api-v-1-admin-reports-get';
import { apiV1AdminReportsIdReviewPost } from '../../api/fn/admin-reports/api-v-1-admin-reports-id-review-post';
import { ReportListItem } from '../../api/models/report-list-item';
import { ReportStatus } from '../../api/models/report-status';
import { errorMessage } from '../../core/problem';
import { PERM, StaffStore } from '../../core/staff.store';

/** Reports members filed against others. Route: /admin/reports */
@Component({
  selector: 'app-reports-page',
  imports: [DatePipe, RouterLink, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters">
      <label>Show
        <select (change)="status.set($any($event.target).value)">
          <option value="Open" selected>Waiting for review</option>
          <option value="Reviewed">Reviewed</option>
          <option value="Dismissed">Dismissed</option>
          <option value="">All</option>
        </select>
      </label>
    </div>
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

    @for (r of items(); track r.id) {
      <div class="auth-card">
        <div class="head">
          <div>
            <b>{{ r.reason }}</b> · {{ r.createdAt | date: 'd MMM y, h:mm a' }}<br />
            <span class="small">
              Reported member:
              @if (staff.can(perm.profiles)) { <a [routerLink]="['/admin/directory', r.reportedId]">{{ r.reportedName }}</a> } @else { {{ r.reportedName }} }
              · by {{ r.reporterName }}
              @if (r.otherOpenReportsAgainst) { · <span class="warn">{{ r.otherOpenReportsAgainst }} other open report(s) against them</span> }
            </span>
          </div>
          <span class="tag">{{ r.status }}</span>
        </div>
        @if (r.details) { <p>💬 {{ r.details }}</p> }
        @if (r.staffNote) { <p class="muted small">Staff note: {{ r.staffNote }}</p> }
        @if (r.status === 'Open') {
          <div class="act">
            <input type="text" placeholder="Note (optional, staff only)" maxlength="500" (input)="note.set($any($event.target).value)" />
            @if (staff.can(perm.suspend)) {
              <label class="check"><input type="checkbox" (change)="suspend.set($any($event.target).checked)" /> Also suspend the reported member</label>
            }
            <button mat-flat-button type="button" (click)="review(r, 'Reviewed')" [disabled]="busy()">Mark reviewed</button>
            <button mat-stroked-button type="button" (click)="review(r, 'Dismissed')" [disabled]="busy()">Dismiss</button>
          </div>
        }
      </div>
    } @empty {
      <p class="muted">{{ loading() ? 'Loading…' : 'No reports here.' }}</p>
    }
  `,
  styles: `
    .filters { margin-bottom: 12px; }
    label { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    label.check { flex-direction: row; align-items: center; gap: 6px; font-size: 14px; color: inherit; }
    select, input[type='text'] { font: inherit; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 8px; background: transparent; color: inherit; }
    .head { display: flex; justify-content: space-between; gap: 12px; }
    .tag { padding: 2px 10px; border-radius: 99px; font-size: 12px; height: fit-content; background: var(--mat-sys-surface-container-high); }
    .warn { color: var(--bad); font-weight: 600; }
    .act { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .act input[type='text'] { flex: 1; min-width: 200px; }
    a { color: var(--brand-accent); }
  `,
})
export class ReportsPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);
  protected readonly staff = inject(StaffStore);

  protected readonly perm = PERM;
  protected readonly status = signal<ReportStatus | ''>('Open');
  protected readonly items = signal<ReportListItem[]>([]);
  protected readonly note = signal('');
  protected readonly suspend = signal(false);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.staff.load();
    effect(() => void this.load(this.status()));
  }

  private async load(status: ReportStatus | ''): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.api.invoke(apiV1AdminReportsGet, { status: status || undefined }));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async review(r: ReportListItem, status: ReportStatus): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.invoke(apiV1AdminReportsIdReviewPost, { id: r.id, body: { status, note: this.note().trim() || null, suspendReported: this.suspend() } });
      this.snack.open(status === 'Reviewed' ? 'Marked as reviewed' : 'Report dismissed', 'OK', { duration: 3000 });
      this.note.set('');
      this.suspend.set(false);
      await this.load(this.status());
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
    } finally {
      this.busy.set(false);
    }
  }
}
