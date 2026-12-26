import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../api/api';
import { apiV1MeTicketsGet } from '../../api/fn/my-tickets/api-v-1-me-tickets-get';
import { apiV1MeTicketsPost } from '../../api/fn/my-tickets/api-v-1-me-tickets-post';
import { TicketCategory } from '../../api/models/ticket-category';
import { TicketListItem } from '../../api/models/ticket-list-item';
import { errorMessage } from '../../core/problem';
import { toDateOnly } from '../../shared/date-time';
import { CATEGORY_LABELS, CATEGORY_OPTIONS, STATUS_LABELS } from './support-labels';

/** Help & support: the member's requests, and a form to raise a new one. Route: /support */
@Component({
  selector: 'app-support-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <p class="eyebrow">Help and support</p>
      <h1>Your requests</h1>
      <p class="muted">Ask us to change your mobile number or date of birth (these cannot be edited directly), or tell us about any problem.</p>

      <div class="actions left">
        <button mat-flat-button type="button" (click)="showForm.set(!showForm())">{{ showForm() ? 'Cancel' : '✉️ New request' }}</button>
      </div>

      @if (showForm()) {
        <form class="auth-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <h2>New request</h2>
          <mat-form-field>
            <mat-label>What do you need?</mat-label>
            <mat-select formControlName="category">
              @for (c of categories; track c) { <mat-option [value]="c">{{ labels[c] }}</mat-option> }
            </mat-select>
          </mat-form-field>

          @if (category() === 'PhoneChange') {
            <mat-form-field>
              <mat-label>New mobile number</mat-label>
              <input matInput type="tel" formControlName="newPhone" inputmode="tel" placeholder="e.g. 9876543210" />
              <mat-hint>After our team approves, we send a code to this number to verify it.</mat-hint>
              <mat-error>Enter the new mobile number</mat-error>
            </mat-form-field>
          }
          @if (category() === 'DobChange') {
            <mat-form-field>
              <mat-label>Correct date of birth</mat-label>
              <input matInput type="date" formControlName="newDob" [max]="maxDob" />
              <mat-hint>You must be at least 18. Our team may ask you to confirm it.</mat-hint>
              <mat-error>Choose the correct date</mat-error>
            </mat-form-field>
          }

          <mat-form-field>
            <mat-label>Subject</mat-label>
            <input matInput formControlName="subject" maxlength="150" />
            <mat-error>Add a short subject (at least 3 characters)</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Message</mat-label>
            <textarea matInput rows="4" formControlName="message" maxlength="2000"></textarea>
            <mat-error>Tell us a little more (at least 3 characters)</mat-error>
          </mat-form-field>
          @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
          <div class="actions"><button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send request' }}</button></div>
        </form>
      }

      @if (tickets(); as list) {
        @for (t of list; track t.id) {
          <a class="ticket" [routerLink]="['/support', t.id]">
            <div>
              <b>{{ t.subject }}</b>
              <div class="muted small">{{ labels[t.category] }} · updated {{ t.updatedAt | date: 'd MMM y, h:mm a' }}</div>
            </div>
            <span class="chip" [class.wait]="t.status === 'WaitingOnMember'" [class.done]="t.status === 'Resolved' || t.status === 'Closed'">{{ statusLabels[t.status] }}</span>
          </a>
        } @empty {
          <p class="muted">You have no requests yet.</p>
        }
      } @else {
        <p class="muted">Loading…</p>
      }
    </section>
  `,
  styles: `
    .page { max-width: 760px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0 0 8px; }
    h2 { font-family: var(--font-display); font-size: 24px; margin: 0 0 12px; color: var(--brand-accent); }
    .actions.left { justify-content: flex-start; margin: 12px 0 16px; }
    .ticket { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 18px; margin-bottom: 10px; border-radius: 16px;
      text-decoration: none; color: inherit; background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant); }
    .ticket:hover { border-color: var(--brand-accent); }
    .chip { padding: 3px 12px; border-radius: 99px; font-size: 13px; font-weight: 600; white-space: nowrap; background: var(--mat-sys-surface-container-high); }
    .chip.wait { background: color-mix(in srgb, var(--brand-gold) 30%, transparent); }
    .chip.done { background: color-mix(in srgb, var(--ok) 18%, transparent); color: var(--ok); }
  `,
})
export class SupportPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  protected readonly labels = CATEGORY_LABELS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly categories = CATEGORY_OPTIONS;
  protected readonly tickets = signal<TicketListItem[] | null>(null);
  protected readonly showForm = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly maxDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return toDateOnly(d); })();

  protected readonly form = this.fb.group({
    category: this.fb.nonNullable.control<TicketCategory>('Account'),
    subject: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]),
    message: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(3), Validators.maxLength(2000)]),
    newPhone: this.fb.control(''),
    newDob: this.fb.control(''),
  });
  protected readonly category = signal<TicketCategory>('Account');

  constructor() {
    this.form.controls.category.valueChanges.subscribe((c) => {
      this.category.set(c);
      this.form.controls.newPhone.setValidators(c === 'PhoneChange' ? [Validators.required, Validators.minLength(8)] : []);
      this.form.controls.newDob.setValidators(c === 'DobChange' ? [Validators.required] : []);
      this.form.controls.newPhone.updateValueAndValidity();
      this.form.controls.newDob.updateValueAndValidity();
      const subject = this.form.controls.subject;
      if (!subject.dirty) subject.setValue(c === 'PhoneChange' || c === 'DobChange' ? labelFor(c) : '');
    });
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.tickets.set(await this.api.invoke(apiV1MeTicketsGet));
    } catch (e) {
      this.error.set(errorMessage(e));
      this.tickets.set([]);
    }
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const v = this.form.getRawValue();
      const t = await this.api.invoke(apiV1MeTicketsPost, {
        body: {
          category: v.category,
          subject: v.subject.trim(),
          message: v.message.trim(),
          newPhone: v.category === 'PhoneChange' ? v.newPhone : null,
          newDateOfBirth: v.category === 'DobChange' ? v.newDob : null,
        },
      });
      void this.router.navigate(['/support', t.id]);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}

function labelFor(c: TicketCategory): string {
  return CATEGORY_LABELS[c];
}
