import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1MeUpgradeRequestsIdCancelPost } from '../../api/fn/my-subscription/api-v-1-me-upgrade-requests-id-cancel-post';
import { apiV1MeUpgradeRequestsPost } from '../../api/fn/my-subscription/api-v-1-me-upgrade-requests-post';
import { PlanSummary } from '../../api/models/plan-summary';
import { errorMessage } from '../../core/problem';
import { SubscriptionStore } from '../../core/subscription.store';
import { CONTACT_ACCESS_LABELS, PHOTO_ACCESS_LABELS } from '../../shared/plan-labels';

/** The member's plan, a comparison of the plans on offer, and the upgrade request. Route: /plan */
@Component({
  selector: 'app-my-plan',
  imports: [DatePipe, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <p class="eyebrow">My plan</p>
      @if (sub(); as s) {
        <h1>You are on {{ s.plan.name }}</h1>
        <p class="lead">
          @if (s.onDefaultPlan) {
            This is the free plan every member starts with.
          } @else if (s.expiresAt) {
            Valid until <b>{{ s.expiresAt | date: 'd MMM y' }}</b>. After that you move back to the free plan.
          } @else {
            No end date.
          }
        </p>

        @if (s.openRequest; as r) {
          <div class="banner">
            <span>⏳ Your request for <b>{{ r.planName }}</b> was sent on {{ r.createdAt | date: 'd MMM y' }}. Our team will contact you soon.</span>
            <button mat-stroked-button type="button" (click)="cancel(r.id)" [disabled]="busy()">Cancel request</button>
          </div>
        }

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col"></th>
                @for (p of s.availablePlans; track p.id) {
                  <th scope="col" [class.current]="p.id === s.plan.id">
                    {{ p.name }}
                    @if (p.id === s.plan.id) { <span class="tag">Current</span> }
                  </th>
                }
              </tr>
            </thead>
            <tbody>
              <tr class="desc">
                <th scope="row"></th>
                @for (p of s.availablePlans; track p.id) { <td [class.current]="p.id === s.plan.id">{{ p.description }}</td> }
              </tr>
              <tr>
                <th scope="row">📷 Photos</th>
                @for (p of s.availablePlans; track p.id) { <td [class.current]="p.id === s.plan.id">{{ photoLabels[p.photoAccess] }}</td> }
              </tr>
              <tr>
                <th scope="row">📱 Contact details</th>
                @for (p of s.availablePlans; track p.id) { <td [class.current]="p.id === s.plan.id">{{ contactLabels[p.contactAccess] }}</td> }
              </tr>
              @for (f of s.catalog.fields; track f.key) {
                <tr>
                  <th scope="row">{{ f.label }}</th>
                  @for (p of s.availablePlans; track p.id) {
                    <td [class.current]="p.id === s.plan.id">{{ p.lockedFields.includes(f.key) ? '🔒' : '✅' }}</td>
                  }
                </tr>
              }
              @for (f of s.catalog.features; track f.key) {
                <tr>
                  <th scope="row">{{ f.label }}</th>
                  @for (p of s.availablePlans; track p.id) {
                    <td [class.current]="p.id === s.plan.id">{{ p.features.includes(f.key) ? '✅' : '—' }}</td>
                  }
                </tr>
              }
              <tr>
                <th scope="row">Length</th>
                @for (p of s.availablePlans; track p.id) {
                  <td [class.current]="p.id === s.plan.id">{{ p.isDefault ? 'Always' : p.durationDays ? p.durationDays + ' days' : 'No end date' }}</td>
                }
              </tr>
            </tbody>
          </table>
        </div>

        @if (upgradable().length && !s.openRequest) {
          <div class="auth-card">
            <h2>⬆️ Request an upgrade</h2>
            <p class="muted small">There is no online payment yet. Send a request and our team will contact you to complete the upgrade.</p>
            <mat-form-field>
              <mat-label>Message for our team (optional)</mat-label>
              <textarea matInput rows="2" maxlength="500" [value]="message()" (input)="message.set($any($event.target).value)"></textarea>
            </mat-form-field>
            @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
            <div class="actions">
              @for (p of upgradable(); track p.id) {
                <button mat-flat-button type="button" (click)="request(p)" [disabled]="busy()">Request {{ p.name }}</button>
              }
            </div>
          </div>
        }
      } @else if (error()) {
        <p class="error-banner" role="alert">{{ error() }}</p>
      } @else {
        <p class="muted">Loading…</p>
      }
    </section>
  `,
  styles: `
    .page { max-width: 1000px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0 0 8px; }
    h2 { font-family: var(--font-display); font-size: 24px; margin: 0 0 8px; color: var(--brand-accent); }
    .lead { margin: 0 0 16px; }
    .banner { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 12px 16px; border-radius: 16px;
      margin-bottom: 16px; background: color-mix(in srgb, var(--brand-gold) 22%, transparent); }
    .table-wrap { overflow-x: auto; margin-bottom: 20px; border-radius: 16px; border: 1.5px solid var(--mat-sys-outline-variant); }
    table { width: 100%; border-collapse: collapse; min-width: 480px; }
    th, td { padding: 10px 14px; text-align: center; border-bottom: 1px solid var(--mat-sys-outline-variant); }
    th[scope='row'] { text-align: left; font-weight: 500; color: var(--mat-sys-on-surface-variant); }
    thead th { font-family: var(--font-display); font-size: 22px; color: var(--brand-accent); }
    .current { background: color-mix(in srgb, var(--brand-gold) 14%, transparent); }
    .tag { display: block; font-family: var(--mat-sys-body-large-font, sans-serif); font-size: 12px; color: var(--ok); }
    tr.desc td { font-size: 13px; color: var(--mat-sys-on-surface-variant); }
    mat-form-field { width: 100%; }
  `,
})
export class MyPlan {
  private readonly api = inject(Api);
  private readonly store = inject(SubscriptionStore);
  private readonly snack = inject(MatSnackBar);

  protected readonly sub = this.store.current;
  protected readonly photoLabels = PHOTO_ACCESS_LABELS;
  protected readonly contactLabels = CONTACT_ACCESS_LABELS;
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly upgradable = computed(() => {
    const s = this.sub();
    if (!s) return [];
    return s.availablePlans.filter((p) => !p.isDefault && !p.isHidden && p.id !== s.plan.id && p.displayOrder > s.plan.displayOrder);
  });

  constructor() {
    void this.store.load(true).then((s) => {
      if (!s) this.error.set('Could not load your plan. Please refresh the page.');
    });
  }

  protected async request(plan: PlanSummary): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.invoke(apiV1MeUpgradeRequestsPost, { body: { planId: plan.id, message: this.message().trim() || null } });
      this.snack.open(`✅ Request for ${plan.name} sent. Our team will contact you soon.`, 'OK', { duration: 5000 });
      this.message.set('');
      await this.store.load(true);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async cancel(id: string): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.invoke(apiV1MeUpgradeRequestsIdCancelPost, { id });
      this.snack.open('Request cancelled', 'OK', { duration: 3000 });
      await this.store.load(true);
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 5000 });
    } finally {
      this.busy.set(false);
    }
  }
}
