import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminMembersGet } from '../../api/fn/admin-subscriptions/api-v-1-admin-members-get';
import { apiV1AdminMembersUserIdSubscriptionPut } from '../../api/fn/admin-subscriptions/api-v-1-admin-members-user-id-subscription-put';
import { apiV1AdminPlansGet } from '../../api/fn/admin-subscriptions/api-v-1-admin-plans-get';
import { AdminMemberItem } from '../../api/models/admin-member-item';
import { PlanSummary } from '../../api/models/plan-summary';
import { errorMessage } from '../../core/problem';

/** Find a member and change their plan (with an optional end date). The full directory arrives in slice 6. */
@Component({
  selector: 'app-members-page',
  imports: [DatePipe, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="search" (submit)="$event.preventDefault(); search()">
      <mat-form-field>
        <mat-label>Search by name, email or mobile</mat-label>
        <input matInput [value]="term()" (input)="term.set($any($event.target).value)" />
      </mat-form-field>
      <button mat-flat-button type="submit">Search</button>
    </form>
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

    <div class="table-wrap">
      <table>
        <thead><tr><th>Member</th><th>Contact</th><th>Plan</th><th>Ends</th><th></th></tr></thead>
        <tbody>
          @for (m of members(); track m.userId) {
            <tr>
              <td><b>{{ m.name }}</b>@if (!m.isActive) { <span class="tag">Deactivated</span> }</td>
              <td class="small">{{ m.email }}<br />{{ m.phone }}</td>
              <td>{{ m.effectivePlanName }}@if (m.expired) { <span class="tag">Expired</span> }</td>
              <td>{{ m.expiresAt ? (m.expiresAt | date: 'd MMM y') : '—' }}</td>
              <td>
                @if (editing() === m.userId) {
                  <div class="edit">
                    <select [value]="planId()" (change)="pickPlan($any($event.target).value)" aria-label="Plan">
                      @for (p of plans(); track p.id) {
                        <option [value]="p.id" [selected]="p.id === planId()">{{ p.name }}{{ p.isDefault ? ' (default)' : '' }}{{ p.isHidden ? ' (hidden)' : '' }}</option>
                      }
                    </select>
                    @if (!selectedIsDefault()) {
                      <label>Ends <input type="date" [value]="until()" [min]="today" (change)="until.set($any($event.target).value)" /></label>
                      <span class="muted small">Leave empty for no end date</span>
                    }
                    <div>
                      <button mat-flat-button type="button" (click)="save(m)" [disabled]="busy()">Save</button>
                      <button mat-button type="button" (click)="editing.set(null)">Cancel</button>
                    </div>
                  </div>
                } @else {
                  <button mat-stroked-button type="button" (click)="startEdit(m)">Change plan</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="muted">{{ loading() ? 'Loading…' : 'No members found.' }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .search { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .search mat-form-field { flex: 1; min-width: 240px; }
    .table-wrap { overflow-x: auto; border-radius: 16px; border: 1.5px solid var(--mat-sys-outline-variant); background: var(--mat-sys-surface-container-low); }
    table { width: 100%; border-collapse: collapse; min-width: 720px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid var(--mat-sys-outline-variant); text-align: left; vertical-align: top; }
    .tag { display: inline-block; margin-left: 6px; padding: 0 8px; border-radius: 99px; font-size: 12px; background: var(--mat-sys-surface-container-high); }
    .edit { display: flex; flex-direction: column; gap: 6px; }
    select, input[type='date'] { font: inherit; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 4px 6px; background: transparent; color: inherit; }
  `,
})
export class MembersPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);

  protected readonly term = signal('');
  protected readonly members = signal<AdminMemberItem[]>([]);
  protected readonly plans = signal<PlanSummary[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly editing = signal<string | null>(null);
  protected readonly planId = signal('');
  protected readonly until = signal('');
  protected readonly today = new Date().toISOString().slice(0, 10);

  constructor() {
    this.api.invoke(apiV1AdminPlansGet).then((p) => this.plans.set(p), (e) => this.error.set(errorMessage(e)));
    void this.search();
  }

  protected selectedIsDefault(): boolean {
    return this.plans().find((p) => p.id === this.planId())?.isDefault ?? false;
  }

  protected async search(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.members.set(await this.api.invoke(apiV1AdminMembersGet, { search: this.term().trim() || undefined }));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected startEdit(m: AdminMemberItem): void {
    const current = m.expired ? null : m.assignedPlanId;
    this.planId.set(current ?? this.plans().find((p) => p.isDefault)?.id ?? '');
    this.until.set(!m.expired && m.expiresAt ? m.expiresAt.slice(0, 10) : '');
    this.editing.set(m.userId);
  }

  /** Suggest the plan's usual length when choosing a paid plan. */
  protected pickPlan(id: string): void {
    this.planId.set(id);
    const days = this.plans().find((p) => p.id === id)?.durationDays;
    if (days) {
      const d = new Date();
      d.setDate(d.getDate() + days);
      this.until.set(d.toISOString().slice(0, 10));
    } else {
      this.until.set('');
    }
  }

  protected async save(m: AdminMemberItem): Promise<void> {
    this.busy.set(true);
    try {
      // End of the chosen day in India (UTC+5:30), so "ends 1 March" means the whole of 1 March.
      const expiresAt = !this.selectedIsDefault() && this.until() ? `${this.until()}T23:59:59+05:30` : null;
      const updated = await this.api.invoke(apiV1AdminMembersUserIdSubscriptionPut, { userId: m.userId, body: { planId: this.planId(), expiresAt } });
      this.members.update((list) => list.map((x) => (x.userId === m.userId ? updated : x)));
      this.editing.set(null);
      this.snack.open(`✅ ${m.name} is now on ${updated.effectivePlanName}`, 'OK', { duration: 4000 });
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
    } finally {
      this.busy.set(false);
    }
  }
}
