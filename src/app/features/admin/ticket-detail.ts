import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminTicketsIdApplyDobPost } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-id-apply-dob-post';
import { apiV1AdminTicketsIdApprovePhonePost } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-id-approve-phone-post';
import { apiV1AdminTicketsIdAssignPost } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-id-assign-post';
import { apiV1AdminTicketsIdGet } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-id-get';
import { apiV1AdminTicketsIdMessagesPost } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-id-messages-post';
import { apiV1AdminTicketsIdStatusPost } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-id-status-post';
import { TicketDetail } from '../../api/models/ticket-detail';
import { TicketStatus } from '../../api/models/ticket-status';
import { AuthStore } from '../../core/auth/auth.store';
import { errorMessage } from '../../core/problem';
import { PERM, StaffStore } from '../../core/staff.store';
import { CATEGORY_LABELS, STATUS_LABELS } from '../support/support-labels';

/** One ticket for staff: thread, internal notes, status, and the approved-change actions. Route: /admin/tickets/:id */
@Component({
  selector: 'app-ticket-detail',
  imports: [DatePipe, RouterLink, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/admin/tickets" class="back">← Queue</a>
    @if (error() && !t()) {
      <p class="error-banner" role="alert">{{ error() }}</p>
    } @else if (t(); as d) {
      <div class="head">
        <div>
          <h2>{{ d.subject }}</h2>
          <p class="muted">
            {{ labels[d.category] }} · {{ statusLabels[d.status] }} ·
            @if (staff.can(perm.profiles)) { <a [routerLink]="['/admin/directory', d.userId]">{{ d.memberName }}</a> } @else { {{ d.memberName }} }
            · {{ d.memberEmail }} · {{ d.assignedToName ? '👤 ' + d.assignedToName : 'unassigned' }}
          </p>
        </div>
        <div class="actions">
          <button mat-stroked-button type="button" (click)="assign(true)" [disabled]="busy()">Assign to me</button>
          @if (d.assignedToId) { <button mat-button type="button" (click)="assign(false)" [disabled]="busy()">Unassign</button> }
        </div>
      </div>

      @if (d.category === 'PhoneChange') {
        <div class="auth-card">
          <b>📱 Mobile number change</b>
          <p>Requested number: <b>{{ d.requestedPhone }}</b></p>
          @if (d.status === 'Resolved') { <p class="ok">✅ Completed: the member verified the new number.</p> }
          @else if (d.phoneApproved) { <p>Approved. Waiting for the member to verify the code sent to the new number.</p> }
          @else if (d.status !== 'Closed') {
            <p class="muted small">Check the member's identity first (reply and ask if needed). Approving lets the member verify a code sent to the new number; the sign-in number changes only after that.</p>
            <button mat-flat-button type="button" (click)="approvePhone()" [disabled]="busy()">Approve number change</button>
          }
        </div>
      }
      @if (d.category === 'DobChange') {
        <div class="auth-card">
          <b>🎂 Date of birth change</b>
          <p>Current: <b>{{ d.currentDateOfBirth ?? '—' }}</b> → requested: <b>{{ d.requestedDateOfBirth }}</b></p>
          @if (d.status === 'Resolved') { <p class="ok">✅ Applied.</p> }
          @else if (d.status !== 'Closed') {
            <p class="muted small">Only apply after you have checked an ID proof with the member. The change is recorded in the audit log.</p>
            <button mat-flat-button type="button" (click)="applyDob()" [disabled]="busy()">Apply new date of birth</button>
          }
        </div>
      }

      <div class="thread">
        @for (m of d.messages; track m.id) {
          <div class="msg" [class.staff]="m.fromStaff" [class.internal]="m.internal">
            <div class="who">
              {{ m.internal ? '🔒 Internal note · ' : '' }}{{ m.fromStaff ? m.authorName : d.memberName }}
              <span class="muted small">· {{ m.createdAt | date: 'd MMM y, h:mm a' }}</span>
            </div>
            <div class="body">{{ m.body }}</div>
          </div>
        }
      </div>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      <div class="auth-card">
        <textarea rows="3" maxlength="2000" placeholder="Write a reply to the member, or an internal note" [value]="body()" (input)="body.set($any($event.target).value)"></textarea>
        <div class="actions">
          <label class="check"><input type="checkbox" (change)="internal.set($any($event.target).checked)" /> Internal note (member cannot see)</label>
          <button mat-flat-button type="button" (click)="send()" [disabled]="busy() || !body().trim()">{{ internal() ? 'Add note' : 'Send reply' }}</button>
        </div>
        <div class="actions left">
          <span class="muted small">Set status:</span>
          @for (s of statuses; track s) {
            <button mat-stroked-button type="button" (click)="setStatus(s)" [disabled]="busy() || d.status === s">{{ statusLabels[s] }}</button>
          }
        </div>
      </div>
    } @else {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .back { text-decoration: none; color: var(--brand-accent); font-weight: 600; }
    .head { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 8px 0; }
    h2 { font-family: var(--font-display); font-size: 30px; margin: 0; }
    .actions { margin: 0; }
    .actions.left { justify-content: flex-start; align-items: center; margin-top: 10px; }
    .ok { color: var(--ok); font-weight: 600; }
    .thread { display: flex; flex-direction: column; gap: 10px; margin: 16px 0; }
    .msg { padding: 10px 14px; border-radius: 14px; max-width: 85%; background: var(--mat-sys-surface-container); align-self: flex-start; }
    .msg.staff { align-self: flex-end; background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant); }
    .msg.internal { background: color-mix(in srgb, var(--brand-gold) 22%, transparent); border-style: dashed; }
    .who { font-weight: 600; font-size: 14px; margin-bottom: 2px; }
    .body { white-space: pre-wrap; overflow-wrap: anywhere; }
    textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 8px; border-radius: 10px; border: 1px solid var(--mat-sys-outline-variant); background: transparent; color: inherit; }
    label.check { display: flex; gap: 6px; align-items: center; font-size: 14px; }
  `,
})
export class TicketDetailPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);
  private readonly auth = inject(AuthStore);
  protected readonly staff = inject(StaffStore);

  readonly id = input.required<string>();
  protected readonly perm = PERM;
  protected readonly labels = CATEGORY_LABELS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly statuses: TicketStatus[] = ['Open', 'WaitingOnMember', 'Resolved', 'Closed'];
  protected readonly t = signal<TicketDetail | null>(null);
  protected readonly body = signal('');
  protected readonly internal = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.staff.load();
    effect(() => void this.load(this.id()));
  }

  private async load(id: string): Promise<void> {
    try {
      this.t.set(await this.api.invoke(apiV1AdminTicketsIdGet, { id }));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  private async run(fn: () => Promise<TicketDetail>, done?: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.t.set(await fn());
      if (done) this.snack.open(done, 'OK', { duration: 3000 });
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected send(): Promise<void> {
    const internal = this.internal();
    return this.run(async () => {
      const res = await this.api.invoke(apiV1AdminTicketsIdMessagesPost, { id: this.id(), body: { body: this.body().trim(), internal } });
      this.body.set('');
      return res;
    }, internal ? 'Note added' : 'Reply sent');
  }

  protected setStatus(status: TicketStatus): Promise<void> {
    return this.run(() => this.api.invoke(apiV1AdminTicketsIdStatusPost, { id: this.id(), body: { status } }), 'Status updated');
  }

  protected assign(toMe: boolean): Promise<void> {
    const me = this.auth.user()?.id ?? null;
    return this.run(() => this.api.invoke(apiV1AdminTicketsIdAssignPost, { id: this.id(), body: { userId: toMe ? me : null } }), toMe ? 'Assigned to you' : 'Unassigned');
  }

  protected approvePhone(): Promise<void> {
    return this.run(() => this.api.invoke(apiV1AdminTicketsIdApprovePhonePost, { id: this.id() }), 'Approved. The member can now verify the new number.');
  }

  protected applyDob(): Promise<void> {
    return this.run(() => this.api.invoke(apiV1AdminTicketsIdApplyDobPost, { id: this.id() }), 'Date of birth updated');
  }
}
