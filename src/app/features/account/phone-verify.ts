import { ChangeDetectionStrategy, Component, OnDestroy, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1MePhoneGet } from '../../api/fn/me/api-v-1-me-phone-get';
import { apiV1MePhonePut } from '../../api/fn/me/api-v-1-me-phone-put';
import { apiV1MePhoneSendCodePost } from '../../api/fn/me/api-v-1-me-phone-send-code-post';
import { apiV1MePhoneVerifyPost } from '../../api/fn/me/api-v-1-me-phone-verify-post';
import { PhoneStatus } from '../../api/models/phone-status';
import { errorMessage } from '../../core/problem';

type Mode = 'view' | 'edit' | 'code';
const RESEND_SECONDS = 60;

/**
 * The member's mobile number. Verifying it by SMS is optional (it only counts towards profile completion).
 * While unverified the number can be corrected here; once verified, changes go through a support request.
 */
@Component({
  selector: 'app-phone-verify',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (status(); as s) {
      <div class="auth-card">
        <h2>📱 Mobile number</h2>
        @switch (mode()) {
          @case ('view') {
            <p class="number">{{ s.phone }}</p>
            @if (s.verified) {
              <p class="muted small">Verified. To change it, send a request from <a routerLink="/support">Help and support</a>.</p>
            } @else {
              <p class="muted small">
                Not verified yet. Verifying is optional: it completes your profile and lets you sign in with this number.
              </p>
              <div class="actions">
                <button mat-flat-button type="button" (click)="sendCode()" [disabled]="busy()">Verify by SMS</button>
                <button mat-stroked-button type="button" (click)="startEdit(s)" [disabled]="busy()">Change number</button>
              </div>
            }
          }
          @case ('edit') {
            <form [formGroup]="phoneForm" (ngSubmit)="savePhone()" novalidate>
              <mat-form-field appearance="outline">
                <mat-label>Mobile number</mat-label>
                <input matInput type="tel" formControlName="phone" autocomplete="tel" />
                <mat-hint>10-digit number, or start with + and your country code</mat-hint>
                <mat-error>Enter a valid mobile number</mat-error>
              </mat-form-field>
              <div class="actions">
                <button mat-stroked-button type="button" (click)="mode.set('view')">Cancel</button>
                <button mat-flat-button type="submit" [disabled]="busy()">Save number</button>
              </div>
            </form>
          }
          @case ('code') {
            <form [formGroup]="codeForm" (ngSubmit)="verify()" novalidate>
              <p>We sent a 6-digit code by SMS to <strong>{{ s.phone }}</strong>.</p>
              <mat-form-field appearance="outline">
                <mat-label>Code from SMS</mat-label>
                <input matInput formControlName="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" />
                <mat-error>Enter the 6-digit code</mat-error>
              </mat-form-field>
              <p class="links">
                <button type="button" class="link" (click)="sendCode()" [disabled]="cooldown() > 0 || busy()">Resend code</button>
                @if (cooldown() > 0) { <span class="muted small">You can ask again in {{ cooldown() }}s</span> }
              </p>
              <div class="actions">
                <button mat-stroked-button type="button" (click)="mode.set('view')">Back</button>
                <button mat-flat-button type="submit" [disabled]="busy()">Verify</button>
              </div>
            </form>
          }
        }
        @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      </div>
    }
  `,
  styles: `
    .number { font-size: 18px; margin: 0 0 4px; }
  `,
})
export class PhoneVerify implements OnDestroy {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);
  private timer: ReturnType<typeof setInterval> | null = null;

  /** Emitted once the number has been verified, so the page can refresh the completion meter. */
  readonly verified = output<void>();

  protected readonly status = signal<PhoneStatus | null>(null);
  protected readonly mode = signal<Mode>('view');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly cooldown = signal(0);

  protected readonly phoneForm = this.fb.group({ phone: ['', [Validators.required, Validators.pattern(/^\+?[\d\s-]{8,18}$/)]] });
  protected readonly codeForm = this.fb.group({ code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]] });

  constructor() {
    this.api.invoke(apiV1MePhoneGet).then((s) => this.status.set(s), (e) => this.error.set(errorMessage(e)));
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  protected startEdit(s: PhoneStatus): void {
    this.error.set('');
    this.phoneForm.setValue({ phone: s.phone });
    this.mode.set('edit');
  }

  protected async savePhone(): Promise<void> {
    this.phoneForm.markAllAsTouched();
    if (this.phoneForm.invalid || this.busy()) return;
    await this.run(async () => {
      this.status.set(await this.api.invoke(apiV1MePhonePut, { body: { phone: this.phoneForm.getRawValue().phone.trim() } }));
      this.mode.set('view');
      this.snack.open('Mobile number saved.', 'OK', { duration: 3000 });
    });
  }

  protected async sendCode(): Promise<void> {
    await this.run(async () => {
      await this.api.invoke(apiV1MePhoneSendCodePost);
      this.codeForm.reset({ code: '' });
      this.mode.set('code');
      this.startCooldown();
      this.snack.open('SMS code sent.', 'OK', { duration: 3000 });
    });
  }

  protected async verify(): Promise<void> {
    this.codeForm.markAllAsTouched();
    if (this.codeForm.invalid || this.busy()) return;
    await this.run(async () => {
      this.status.set(await this.api.invoke(apiV1MePhoneVerifyPost, { body: { code: this.codeForm.getRawValue().code } }));
      this.mode.set('view');
      this.snack.open('Mobile number verified.', 'OK', { duration: 4000 });
      this.verified.emit();
    });
  }

  private startCooldown(): void {
    this.cooldown.set(RESEND_SECONDS);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.cooldown.update((n) => Math.max(0, n - 1));
      if (this.cooldown() === 0 && this.timer) { clearInterval(this.timer); this.timer = null; }
    }, 1000);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
