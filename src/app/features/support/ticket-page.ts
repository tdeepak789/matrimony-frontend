import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1MeTicketsIdClosePost } from '../../api/fn/my-tickets/api-v-1-me-tickets-id-close-post';
import { apiV1MeTicketsIdGet } from '../../api/fn/my-tickets/api-v-1-me-tickets-id-get';
import { apiV1MeTicketsIdMessagesPost } from '../../api/fn/my-tickets/api-v-1-me-tickets-id-messages-post';
import { apiV1MeTicketsIdPhoneSendCodePost } from '../../api/fn/my-tickets/api-v-1-me-tickets-id-phone-send-code-post';
import { apiV1MeTicketsIdPhoneVerifyPost } from '../../api/fn/my-tickets/api-v-1-me-tickets-id-phone-verify-post';
import { TicketDetail } from '../../api/models/ticket-detail';
import { errorMessage } from '../../core/problem';
import { CATEGORY_LABELS, STATUS_LABELS } from './support-labels';

/** One support request with its conversation. Route: /support/:id */
@Component({
  selector: 'app-ticket-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <a routerLink="/support" class="back">← All requests</a>
      @if (error() && !t()) {
        <p class="error-banner" role="alert">{{ error() }}</p>
      } @else if (t(); as d) {
        <h1>{{ d.subject }}</h1>
        <p class="muted">{{ labels[d.category] }} · <b>{{ statusLabels[d.status] }}</b></p>

        @if (d.category === 'DobChange' && d.requestedDateOfBirth) {
          <div class="note">🎂 You asked to change your date of birth to <b>{{ d.requestedDateOfBirth }}</b>. Our team will update it after checking.</div>
        }

        @if (d.category === 'PhoneChange' && d.requestedPhone) {
          <div class="note">
            📱 New number requested: <b>{{ d.requestedPhone }}</b>
            @if (d.status === 'Resolved') {
              <br />✅ Your new number is now your sign-in number.
            } @else if (!d.phoneApproved) {
              <br />We are checking your request. We will ask you to verify the number once it is approved.
            } @else if (d.status !== 'Closed') {
              <div class="verify">
                <p>Our team approved the change. Send a code to the new number, then enter it here.</p>
                <button mat-stroked-button type="button" (click)="sendCode()" [disabled]="busy()">{{ codeSent() ? 'Send the code again' : 'Send code' }}</button>
                @if (codeSent()) {
                  <mat-form-field>
                    <mat-label>6-digit code</mat-label>
                    <input matInput inputmode="numeric" maxlength="6" autocomplete="one-time-code" [value]="code()" (input)="code.set($any($event.target).value)" />
                  </mat-form-field>
                  <button mat-flat-button type="button" (click)="verify()" [disabled]="busy() || code().length !== 6">Verify and switch</button>
                }
              </div>
            }
          </div>
        }

        <div class="thread">
          @for (m of d.messages; track m.id) {
            <div class="msg" [class.staff]="m.fromStaff">
              <div class="who">{{ m.fromStaff ? '🛟 ' + m.authorName : 'You' }} <span class="muted small">· {{ m.createdAt | date: 'd MMM y, h:mm a' }}</span></div>
              <div class="body">{{ m.body }}</div>
            </div>
          }
        </div>

        @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
        @if (d.status !== 'Closed') {
          <div class="auth-card">
            <mat-form-field>
              <mat-label>Your reply</mat-label>
              <textarea matInput rows="3" maxlength="2000" [value]="reply()" (input)="reply.set($any($event.target).value)"></textarea>
            </mat-form-field>
            <div class="actions">
              <button mat-stroked-button type="button" (click)="close()" [disabled]="busy()">Close this request</button>
              <button mat-flat-button type="button" (click)="send()" [disabled]="busy() || !reply().trim()">Send reply</button>
            </div>
          </div>
        } @else {
          <p class="muted">This request is closed. Raise a new one if you still need help.</p>
        }
      } @else {
        <p class="muted">Loading…</p>
      }
    </section>
  `,
  styles: `
    .page { max-width: 760px; margin: 0 auto; padding: 24px 16px 64px; }
    .back { text-decoration: none; color: var(--brand-accent); font-weight: 600; }
    h1 { font-family: var(--font-display); font-size: clamp(28px, 4.5vw, 40px); margin: 8px 0 4px; }
    .note { padding: 12px 16px; border-radius: 14px; margin: 12px 0; background: color-mix(in srgb, var(--brand-gold) 22%, transparent); }
    .verify { margin-top: 10px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
    .thread { display: flex; flex-direction: column; gap: 10px; margin: 16px 0; }
    .msg { padding: 10px 14px; border-radius: 14px; max-width: 90%; background: var(--mat-sys-surface-container); align-self: flex-end; }
    .msg.staff { align-self: flex-start; background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant); }
    .who { font-weight: 600; font-size: 14px; margin-bottom: 2px; }
    .body { white-space: pre-wrap; overflow-wrap: anywhere; }
    mat-form-field { width: 100%; }
  `,
})
export class TicketPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);

  readonly id = input.required<string>();
  protected readonly labels = CATEGORY_LABELS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly t = signal<TicketDetail | null>(null);
  protected readonly reply = signal('');
  protected readonly code = signal('');
  protected readonly codeSent = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    effect(() => void this.load(this.id()));
  }

  private async load(id: string): Promise<void> {
    try {
      this.t.set(await this.api.invoke(apiV1MeTicketsIdGet, { id }));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  private async run(action: () => Promise<TicketDetail | void>, done?: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const res = await action();
      if (res) this.t.set(res);
      if (done) this.snack.open(done, 'OK', { duration: 4000 });
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected send(): Promise<void> {
    return this.run(async () => {
      const res = await this.api.invoke(apiV1MeTicketsIdMessagesPost, { id: this.id(), body: { body: this.reply().trim(), internal: false } });
      this.reply.set('');
      return res;
    });
  }

  protected close(): Promise<void> {
    return this.run(() => this.api.invoke(apiV1MeTicketsIdClosePost, { id: this.id() }), 'Request closed');
  }

  protected sendCode(): Promise<void> {
    return this.run(async () => {
      await this.api.invoke(apiV1MeTicketsIdPhoneSendCodePost, { id: this.id() });
      this.codeSent.set(true);
    }, 'Code sent to your new number');
  }

  protected verify(): Promise<void> {
    return this.run(() => this.api.invoke(apiV1MeTicketsIdPhoneVerifyPost, { id: this.id(), body: { code: this.code().trim() } }), '✅ Mobile number updated');
  }
}
