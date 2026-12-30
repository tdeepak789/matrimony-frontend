import { ChangeDetectionStrategy, Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AuthRegisterPost } from '../../api/fn/auth/api-v-1-auth-register-post';
import { apiV1AuthRegisterResendPost } from '../../api/fn/auth/api-v-1-auth-register-resend-post';
import { apiV1AuthRegisterVerifyPost } from '../../api/fn/auth/api-v-1-auth-register-verify-post';
import { AuthStore } from '../../core/auth/auth.store';
import { errorMessage } from '../../core/problem';
import { CREATED_FOR_OPTIONS } from '../../shared/lookups';
import { AboutYouForm } from '../profile/about-you-form';
import { DetailsForm } from '../profile/details-form';

type Step = 'account' | 'verify' | 'about' | 'details';
const RESEND_SECONDS = 60;

/**
 * Four steps: account details, verify the email with a code (the mobile number is verified later from the profile, unless
 * the API asks for an SMS code too), then the basics, then tradition and places.
 */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, AboutYouForm, DetailsForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-page" [class.wide]="true" [class.xwide]="step() === 'details'">
      <p class="eyebrow">Step {{ stepNumber() }} of 4</p>
      <h1>Create your profile</h1>
      <ol class="steps" aria-label="Progress">
        <li [class.on]="step() === 'account'" [class.done]="step() !== 'account'">Account</li>
        <li [class.on]="step() === 'verify'" [class.done]="step() === 'about' || step() === 'details'">Verify</li>
        <li [class.on]="step() === 'about'" [class.done]="step() === 'details'">About you</li>
        <li [class.on]="step() === 'details'">Tradition &amp; places</li>
      </ol>

      @switch (step()) {
        @case ('account') {
          <form class="auth-card" [formGroup]="accountForm" (ngSubmit)="start()" novalidate>
            <div class="form-grid">
              <mat-form-field appearance="outline">
                <mat-label>Mobile number</mat-label>
                <input matInput type="tel" formControlName="phone" autocomplete="tel" placeholder="98765 43210" />
                <mat-hint>10-digit number, or start with + and your country code</mat-hint>
                @if (accountForm.controls.phone.touched && accountForm.controls.phone.invalid) {
                  <mat-error>Enter a valid mobile number</mat-error>
                }
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Email</mat-label>
                <input matInput type="email" formControlName="email" autocomplete="email" />
                @if (accountForm.controls.email.touched && accountForm.controls.email.invalid) {
                  <mat-error>Enter a valid email</mat-error>
                }
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Password</mat-label>
                <input matInput type="password" formControlName="password" autocomplete="new-password" />
                <mat-hint>At least 8 characters with a number</mat-hint>
                @if (accountForm.controls.password.touched && accountForm.controls.password.invalid) {
                  <mat-error>At least 8 characters with a number</mat-error>
                }
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Profile created by / for</mat-label>
                <mat-select formControlName="createdFor">
                  @for (o of createdFor; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
                </mat-select>
              </mat-form-field>
            </div>
            <p class="muted small">Your profile goes live as soon as your Hindu tradition details are complete. There is no waiting for approval.</p>
            @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
            <div class="actions">
              <a mat-stroked-button routerLink="/login">Cancel</a>
              <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Sending code…' : 'Continue' }}</button>
            </div>
          </form>
        }
        @case ('verify') {
          <form class="auth-card" [formGroup]="verifyForm" (ngSubmit)="verify()" novalidate>
            @if (phoneRequired()) {
              <p>
                We sent a 6-digit code to
                <strong>{{ phoneMasked() || 'your mobile number' }}</strong> and another to
                <strong>{{ emailMasked() || 'your email' }}</strong>. Enter both below.
              </p>
            } @else {
              <p>
                We sent a 6-digit code to <strong>{{ emailMasked() || 'your email' }}</strong>. Enter it below.
                You can verify your mobile number later from your profile.
              </p>
            }
            <div class="form-grid">
              @if (phoneRequired()) {
                <mat-form-field appearance="outline">
                  <mat-label>Code from SMS</mat-label>
                  <input matInput formControlName="phoneCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" />
                  <mat-error>Enter the 6-digit code</mat-error>
                </mat-form-field>
              }
              <mat-form-field appearance="outline">
                <mat-label>Code from email</mat-label>
                <input matInput formControlName="emailCode" inputmode="numeric" maxlength="6" />
                <mat-error>Enter the 6-digit code</mat-error>
              </mat-form-field>
            </div>
            <p class="links">
              @if (phoneRequired()) {
                <button type="button" class="link" (click)="resend('Phone')" [disabled]="cooldown() > 0">Resend SMS code</button>
              }
              <button type="button" class="link" (click)="resend('Email')" [disabled]="cooldown() > 0">Resend email code</button>
              @if (cooldown() > 0) { <span class="muted small">You can ask again in {{ cooldown() }}s</span> }
            </p>
            @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
            <div class="actions">
              <button mat-stroked-button type="button" (click)="step.set('account')">Back</button>
              <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Checking…' : 'Verify' }}</button>
            </div>
          </form>
        }
        @case ('about') {
          <div class="auth-card">
            <app-about-you-form (saved)="step.set('details')" />
          </div>
        }
        @case ('details') {
          <div class="auth-card">
            <app-details-form submitLabel="Finish" (saved)="finish()">
              <button mat-stroked-button type="button" (click)="finish()">Skip for now</button>
            </app-details-form>
          </div>
        }
      }
    </section>
  `,
})
export class Register implements OnDestroy {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(Api);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);
  private timer: ReturnType<typeof setInterval> | null = null;

  protected readonly createdFor = CREATED_FOR_OPTIONS;
  protected readonly step = signal<Step>('account');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly cooldown = signal(0);
  protected readonly phoneMasked = signal('');
  protected readonly emailMasked = signal('');
  protected readonly phoneRequired = signal(false);
  private registrationId = '';

  protected readonly accountForm = this.fb.group({
    phone: ['', [Validators.required, Validators.pattern(/^\+?[\d\s-]{8,18}$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/\d/)]],
    createdFor: ['Self' as (typeof CREATED_FOR_OPTIONS)[number]['value'], Validators.required],
  });
  protected readonly verifyForm = this.fb.group({
    phoneCode: [''],
    emailCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  constructor() {
    // Coming back from sign-in with an unverified account: jump straight to the code step.
    const pending = inject(ActivatedRoute).snapshot.queryParamMap.get('verify');
    if (pending) {
      this.registrationId = pending;
      this.step.set('verify');
      this.snack.open('Please verify your email. Tap "Resend" if you need a new code.', 'OK', { duration: 6000 });
    }
  }

  protected stepNumber(): number {
    return { account: 1, verify: 2, about: 3, details: 4 }[this.step()];
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  protected async start(): Promise<void> {
    this.accountForm.markAllAsTouched();
    if (this.accountForm.invalid || this.busy()) return;
    await this.run(async () => {
      const v = this.accountForm.getRawValue();
      const res = await this.api.invoke(apiV1AuthRegisterPost, {
        body: { phone: v.phone.trim(), email: v.email.trim(), password: v.password, createdFor: v.createdFor },
      });
      this.registrationId = res.registrationId;
      this.phoneMasked.set(res.phoneMasked);
      this.emailMasked.set(res.emailMasked);
      this.phoneRequired.set(res.phoneVerificationRequired);
      this.verifyForm.controls.phoneCode.setValidators(res.phoneVerificationRequired ? [Validators.required, Validators.pattern(/^\d{6}$/)] : []);
      this.verifyForm.controls.phoneCode.updateValueAndValidity();
      this.startCooldown();
      this.step.set('verify');
    });
  }

  protected async verify(): Promise<void> {
    this.verifyForm.markAllAsTouched();
    if (this.verifyForm.invalid || this.busy()) return;
    await this.run(async () => {
      const res = await this.api.invoke(apiV1AuthRegisterVerifyPost, {
        body: {
          registrationId: this.registrationId,
          emailCode: this.verifyForm.controls.emailCode.value,
          phoneCode: this.phoneRequired() ? this.verifyForm.controls.phoneCode.value : null,
        },
      });
      this.store.apply(res);
      this.step.set('about');
    });
  }

  protected async resend(channel: 'Phone' | 'Email'): Promise<void> {
    await this.run(async () => {
      await this.api.invoke(apiV1AuthRegisterResendPost, { body: { registrationId: this.registrationId, channel } });
      this.startCooldown();
      this.snack.open(channel === 'Phone' ? 'New SMS code sent.' : 'New email code sent.', 'OK', { duration: 4000 });
    });
  }

  protected async finish(): Promise<void> {
    this.snack.open('Welcome! Your account is ready.', 'OK', { duration: 5000 });
    await this.router.navigateByUrl('/me');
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
