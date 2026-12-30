import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AuthForgotPasswordPost } from '../../api/fn/auth/api-v-1-auth-forgot-password-post';
import { apiV1AuthResetPasswordPost } from '../../api/fn/auth/api-v-1-auth-reset-password-post';
import { errorMessage } from '../../core/problem';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-page">
      <p class="eyebrow">Account recovery</p>
      <h1>Reset your password</h1>

      @if (step() === 'ask') {
        <form class="auth-card" [formGroup]="askForm" (ngSubmit)="sendCode()" novalidate>
          <p class="muted">Enter your email, or your mobile number if you have verified it. We will send a 6-digit code to it.</p>
          <mat-form-field appearance="outline">
            <mat-label>Email or verified mobile number</mat-label>
            <input matInput formControlName="identifier" autocomplete="username" />
            @if (askForm.controls.identifier.touched && askForm.controls.identifier.invalid) {
              <mat-error>Required</mat-error>
            }
          </mat-form-field>
          @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
          <div class="actions">
            <button mat-flat-button type="submit" [disabled]="busy()">Send code</button>
          </div>
          <p class="links"><a routerLink="/login">Back to sign in</a></p>
        </form>
      } @else {
        <form class="auth-card" [formGroup]="resetForm" (ngSubmit)="reset()" novalidate>
          <p class="muted">If an account exists for that number or email, a code is on its way. It expires in 10 minutes.</p>
          <mat-form-field appearance="outline">
            <mat-label>6-digit code</mat-label>
            <input matInput formControlName="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" />
            @if (resetForm.controls.code.touched && resetForm.controls.code.invalid) {
              <mat-error>Enter the 6-digit code</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>New password</mat-label>
            <input matInput type="password" formControlName="password" autocomplete="new-password" />
            <mat-hint>At least 8 characters with a number</mat-hint>
            @if (resetForm.controls.password.touched && resetForm.controls.password.invalid) {
              <mat-error>At least 8 characters with a number</mat-error>
            }
          </mat-form-field>
          @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
          <div class="actions">
            <button mat-stroked-button type="button" (click)="step.set('ask')">Back</button>
            <button mat-flat-button type="submit" [disabled]="busy()">Set new password</button>
          </div>
        </form>
      }
    </section>
  `,
})
export class ForgotPassword {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  protected readonly step = signal<'ask' | 'reset'>('ask');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly askForm = this.fb.group({ identifier: ['', Validators.required] });
  protected readonly resetForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/\d/)]],
  });

  protected async sendCode(): Promise<void> {
    this.askForm.markAllAsTouched();
    if (this.askForm.invalid || this.busy()) return;
    await this.run(async () => {
      await this.api.invoke(apiV1AuthForgotPasswordPost, { body: { identifier: this.askForm.getRawValue().identifier.trim() } });
      this.step.set('reset');
    });
  }

  protected async reset(): Promise<void> {
    this.resetForm.markAllAsTouched();
    if (this.resetForm.invalid || this.busy()) return;
    await this.run(async () => {
      const { code, password } = this.resetForm.getRawValue();
      await this.api.invoke(apiV1AuthResetPasswordPost, {
        body: { identifier: this.askForm.getRawValue().identifier.trim(), code, newPassword: password },
      });
      this.snack.open('Password updated. Please sign in.', 'OK', { duration: 5000 });
      await this.router.navigateByUrl('/login');
    });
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
