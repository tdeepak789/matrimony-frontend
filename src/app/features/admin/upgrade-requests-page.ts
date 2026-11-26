import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminUpgradeRequestsGet } from '../../api/fn/admin-subscriptions/api-v-1-admin-upgrade-requests-get';
import { apiV1AdminUpgradeRequestsIdApprovePost } from '../../api/fn/admin-subscriptions/api-v-1-admin-upgrade-requests-id-approve-post';
import { apiV1AdminUpgradeRequestsIdRejectPost } from '../../api/fn/admin-subscriptions/api-v-1-admin-upgrade-requests-id-reject-post';
import { UpgradeRequestItem } from '../../api/models/upgrade-request-item';
import { UpgradeRequestStatus } from '../../api/models/upgrade-request-status';
import { errorMessage } from '../../core/problem';

/** Members asking for a higher plan. Approving assigns the plan (usual length unless an end date is chosen). */
@Component({
  selector: 'app-upgrade-requests-page',
  imports: [DatePipe, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filter">
      <label>Show
        <select [value]="status()" (change)="status.set($any($event.target).value)">
          <option value="Open">Waiting</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Cancelled">Cancelled by member</option>
          <option value="">All</option>
        </select>
      </label>
    </div>
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

    @for (r of items(); track r.id) {
      <div class="auth-card item">
        <div class="head">
          <div>
            <b>{{ r.memberName }}</b> <span class="muted small">{{ r.memberEmail }}</span><br />
            {{ r.currentPlanName }} → <b>{{ r.planName }}</b> · <span class="muted small">{{ r.createdAt | date: 'd MMM y, h:mm a' }}</span>
          </div>
          <span class="tag" [class.ok]="r.status === 'Approved'">{{ r.status }}</span>
        </div>
        @if (r.message) { <p class="msg">💬 {{ r.message }}</p> }
        @if (r.adminNote) { <p class="muted small">Note: {{ r.adminNote }}</p> }
        @if (r.status === 'Open') {
          <div class="act">
            <label>Ends (optional) <input type="date" [min]="today" (change)="until.set($any($event.target).value)" /></label>
            <input type="text" placeholder="Note to member (optional)" maxlength="500" (input)="note.set($any($event.target).value)" />
            <button mat-flat-button type="button" (click)="approve(r)" [disabled]="busy()">Approve</button>
            <button mat-stroked-button type="button" (click)="reject(r)" [disabled]="busy()">Reject</button>
          </div>
        }
      </div>
    } @empty {
      <p class="muted">{{ loading() ? 'Loading…' : 'No requests here.' }}</p>
    }
  `,
  styles: `
    .filter { margin-bottom: 12px; }
    select, input { font: inherit; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 4px 6px; background: transparent; color: inherit; }
    .head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .tag { padding: 2px 10px; border-radius: 99px; font-size: 12px; background: var(--mat-sys-surface-container-high); }
    .tag.ok { background: color-mix(in srgb, var(--ok) 18%, transparent); color: var(--ok); }
    .msg { margin: 8px 0; }
    .act { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
    .act input[type='text'] { flex: 1; min-width: 200px; }
  `,
})
export class UpgradeRequestsPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);

  protected readonly status = signal<UpgradeRequestStatus | ''>('Open');
  protected readonly items = signal<UpgradeRequestItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly until = signal('');
  protected readonly note = signal('');
  protected readonly today = new Date().toISOString().slice(0, 10);

  constructor() {
    effect(() => void this.load(this.status()));
  }

  private async load(status: UpgradeRequestStatus | ''): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.api.invoke(apiV1AdminUpgradeRequestsGet, { status: status || undefined }));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async approve(r: UpgradeRequestItem): Promise<void> {
    await this.handle(r, true);
  }

  protected async reject(r: UpgradeRequestItem): Promise<void> {
    await this.handle(r, false);
  }

  private async handle(r: UpgradeRequestItem, approve: boolean): Promise<void> {
    this.busy.set(true);
    try {
      const body = { expiresAt: approve && this.until() ? `${this.until()}T23:59:59+05:30` : null, note: this.note().trim() || null };
      await this.api.invoke(approve ? apiV1AdminUpgradeRequestsIdApprovePost : apiV1AdminUpgradeRequestsIdRejectPost, { id: r.id, body });
      this.snack.open(approve ? `✅ ${r.memberName} moved to ${r.planName}` : 'Request rejected', 'OK', { duration: 4000 });
      this.until.set('');
      this.note.set('');
      await this.load(this.status());
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
    } finally {
      this.busy.set(false);
    }
  }
}
