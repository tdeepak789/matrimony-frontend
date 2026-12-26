import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { apiV1AdminTicketsGet } from '../../api/fn/admin-tickets/api-v-1-admin-tickets-get';
import { TicketCategory } from '../../api/models/ticket-category';
import { TicketListItem } from '../../api/models/ticket-list-item';
import { TicketStatus } from '../../api/models/ticket-status';
import { errorMessage } from '../../core/problem';
import { CATEGORY_LABELS, CATEGORY_OPTIONS, STATUS_LABELS } from '../support/support-labels';

/** The support queue for staff. Route: /admin/tickets */
@Component({
  selector: 'app-tickets-page',
  imports: [DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters">
      <label>Status
        <select (change)="status.set($any($event.target).value)">
          <option value="Open" selected>Open</option>
          <option value="WaitingOnMember">Waiting for member</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
          <option value="">All</option>
        </select>
      </label>
      <label>Type
        <select (change)="category.set($any($event.target).value)">
          <option value="">All types</option>
          @for (c of categories; track c) { <option [value]="c">{{ labels[c] }}</option> }
        </select>
      </label>
      <label class="check"><input type="checkbox" (change)="mine.set($any($event.target).checked)" /> Assigned to me</label>
    </div>
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

    @for (t of items(); track t.id) {
      <a class="ticket" [routerLink]="['/admin/tickets', t.id]">
        <div>
          <b>{{ t.subject }}</b>
          <div class="muted small">{{ t.memberName }} · {{ labels[t.category] }} · updated {{ t.updatedAt | date: 'd MMM, h:mm a' }}{{ t.assignedToName ? ' · 👤 ' + t.assignedToName : ' · unassigned' }}</div>
        </div>
        <span class="chip" [class.wait]="t.status === 'WaitingOnMember'" [class.done]="t.status === 'Resolved' || t.status === 'Closed'">{{ statusLabels[t.status] }}</span>
      </a>
    } @empty {
      <p class="muted">{{ loading() ? 'Loading…' : 'No requests here.' }}</p>
    }
  `,
  styles: `
    .filters { display: flex; gap: 14px; align-items: end; flex-wrap: wrap; margin-bottom: 14px; }
    label { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    label.check { flex-direction: row; align-items: center; gap: 6px; padding-bottom: 8px; }
    select { font: inherit; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 8px; background: transparent; color: inherit; }
    .ticket { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 16px; margin-bottom: 8px; border-radius: 14px;
      text-decoration: none; color: inherit; background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant); }
    .ticket:hover { border-color: var(--brand-accent); }
    .chip { padding: 3px 12px; border-radius: 99px; font-size: 13px; font-weight: 600; white-space: nowrap; background: var(--mat-sys-surface-container-high); }
    .chip.wait { background: color-mix(in srgb, var(--brand-gold) 30%, transparent); }
    .chip.done { background: color-mix(in srgb, var(--ok) 18%, transparent); color: var(--ok); }
  `,
})
export class TicketsPage {
  private readonly api = inject(Api);

  protected readonly labels = CATEGORY_LABELS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly categories = CATEGORY_OPTIONS;
  protected readonly status = signal<TicketStatus | ''>('Open');
  protected readonly category = signal<TicketCategory | ''>('');
  protected readonly mine = signal(false);
  protected readonly items = signal<TicketListItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  constructor() {
    effect(() => void this.load(this.status(), this.category(), this.mine()));
  }

  private async load(status: TicketStatus | '', category: TicketCategory | '', mine: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.api.invoke(apiV1AdminTicketsGet, { status: status || undefined, category: category || undefined, mine }));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}
