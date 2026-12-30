import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AuthChangePasswordPost } from '../../api/fn/auth/api-v-1-auth-change-password-post';
import { apiV1MeDeactivatePost } from '../../api/fn/me/api-v-1-me-deactivate-post';
import { AuthStore } from '../../core/auth/auth.store';
import { errorCode, errorMessage } from '../../core/problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { BlockedMembers } from './blocked-members';
import { PhoneVerify } from './phone-verify';

@Component({
  selector: 'app-account',
  imports: [RouterLink, ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, BlockedMembers, PhoneVerify],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-page wide">
      <p class="eyebrow">My account</p>
      <h1>Account and security</h1>

      <div class="auth-card">
        <h2>Sign-in details</h2>
        <dl class="kv">
          <dt>✉️ Email</dt><dd>{{ store.user()?.email }}</dd>
        </dl>
        <p class="muted small">You sign in with your email. A mobile number you have verified also works. To change your date of birth, raise a support request.</p>
        @if (!store.isStaff()) { <p><a routerLink="/plan">⭐ My plan and upgrades</a> · <a routerLink="/support">🛟 Help and support</a></p> }
      </div>

      @if (!store.isStaff()) { <app-phone-verify /> }

      <form class="auth-card" [formGroup]="pwForm" (ngSubmit)="changePassword()" novalidate>
        <h2>Change password</h2>
        <div class="form-grid">
          <mat-form-field appearance="outline">
            <mat-label>Current password</mat-label>
            <input matInput type="password" formControlName="current" autocomplete="current-password" />
            <mat-error>Required</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>New password</mat-label>
            <input matInput type="password" formControlName="next" autocomplete="new-password" />
            <mat-hint>At least 8 characters with a number</mat-hint>
            <mat-error>At least 8 characters with a number</mat-error>
          </mat-form-field>
        </div>
        @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
        <div class="actions"><button mat-flat-button type="submit" [disabled]="busy()">Update password</button></div>
      </form>

      @if (!store.isStaff()) { <app-blocked-members /> }

      <div class="auth-card">
        <h2>Deactivate my profile</h2>
        <p class="muted">Your profile is hidden from everyone. Your data is kept, and signing in again brings it back.</p>
        <div class="actions"><button mat-stroked-button type="button" (click)="deactivate()">Deactivate profile</button></div>
      </div>
    </section>
  `,
})
export class Account {
  protected readonly store = inject(AuthStore);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly pwForm = this.fb.group({
    current: ['', Validators.required],
    next: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/\d/)]],
  });

  protected async changePassword(): Promise<void> {
    this.pwForm.markAllAsTouched();
    if (this.pwForm.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { current, next } = this.pwForm.getRawValue();
      await this.api.invoke(apiV1AuthChangePasswordPost, { body: { currentPassword: current, newPassword: next } });
      // The server ended every session; ask the member to sign in with the new password.
      this.snack.open('Password changed. Please sign in again.', 'OK', { duration: 5000 });
      this.store.clear();
      await this.store.logout();
    } catch (e) {
      this.error.set(errorCode(e) === 'wrong_password' ? 'Your current password is not correct.' : errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected deactivate(): void {
    this.dialog
      .open(ConfirmDialog, {
        data: {
          title: 'Deactivate your profile?',
          message: 'Your profile will be hidden from all members and you will be signed out. Signing in again reactivates it.',
          confirmLabel: 'Deactivate',
        },
      })
      .afterClosed()
      .subscribe(async (ok) => {
        if (!ok) return;
        try {
          await this.api.invoke(apiV1MeDeactivatePost);
          this.snack.open('Profile deactivated. Sign in again to reactivate it.', 'OK', { duration: 6000 });
          this.store.clear();
          await this.store.logout();
        } catch (e) {
          this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
        }
      });
  }
}
