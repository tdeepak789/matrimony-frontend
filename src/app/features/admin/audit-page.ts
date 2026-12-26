import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { Api } from '../../api/api';
import { apiV1AdminAuditGet } from '../../api/fn/admin-staff/api-v-1-admin-audit-get';
import { AuditPage as Page } from '../../api/models/audit-page';
import { errorMessage } from '../../core/problem';

const PAGE_SIZE = 50;

/** Everything staff and the system changed, newest first. Site Admin only. Route: /admin/audit */
@Component({
  selector: 'app-audit-page',
  imports: [DatePipe, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="filters" (submit)="$event.preventDefault(); load(1)">
      <label>Action
        <select (change)="action.set($any($event.target).value)">
          <option value="">All actions</option>
          @for (a of page()?.actions ?? []; track a) { <option [value]="a">{{ a }}</option> }
        </select>
      </label>
      <label>From <input type="date" (change)="from.set($any($event.target).value)" /></label>
      <label>To <input type="date" (change)="to.set($any($event.target).value)" /></label>
      <button mat-flat-button type="submit">Filter</button>
    </form>
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

    <div class="table-wrap">
      <table>
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
        <tbody>
          @for (i of page()?.items; track i.id) {
            <tr>
              <td class="small nowrap">{{ i.at | date: 'd MMM y, h:mm:ss a' }}</td>
              <td>{{ i.actorName ?? 'Unknown' }}</td>
              <td><code>{{ i.action }}</code></td>
              <td class="small">{{ i.details }}</td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="muted">{{ loading() ? 'Loading…' : 'Nothing recorded for these filters.' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
    @if (page(); as p) {
      <div class="pager">
        <span class="muted">{{ p.total }} entries · page {{ p.page }} of {{ pages() }}</span>
        <button mat-stroked-button type="button" (click)="load(p.page - 1)" [disabled]="p.page <= 1 || loading()">Newer</button>
        <button mat-stroked-button type="button" (click)="load(p.page + 1)" [disabled]="p.page >= pages() || loading()">Older</button>
      </div>
    }
  `,
  styles: `
    .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; margin-bottom: 12px; }
    label { display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    select, input[type='date'] { font: inherit; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 8px; background: transparent; color: inherit; }
    .table-wrap { overflow-x: auto; border-radius: 16px; border: 1.5px solid var(--mat-sys-outline-variant); background: var(--mat-sys-surface-container-low); }
    table { width: 100%; border-collapse: collapse; min-width: 760px; }
    th, td { padding: 8px 12px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--mat-sys-outline-variant); }
    .nowrap { white-space: nowrap; }
    code { font-size: 13px; }
    td.small { overflow-wrap: anywhere; min-width: 240px; }
    .pager { display: flex; gap: 10px; align-items: center; justify-content: flex-end; margin-top: 12px; }
  `,
})
export class AuditPage {
  private readonly api = inject(Api);

  protected readonly action = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly page = signal<Page | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly pages = computed(() => Math.max(1, Math.ceil((this.page()?.total ?? 0) / PAGE_SIZE)));

  constructor() {
    void this.load(1);
  }

  protected async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.page.set(
        await this.api.invoke(apiV1AdminAuditGet, {
          action: this.action() || undefined,
          from: this.from() || undefined,
          to: this.to() || undefined,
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
