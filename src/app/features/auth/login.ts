import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthStore } from '../../core/auth/auth.store';
import { errorCode, errorMessage, problemOf } from '../../core/problem';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-page">
      <p class="eyebrow">Welcome back</p>
      <h1>Sign in</h1>
      <form class="auth-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <mat-form-field appearance="outline">
          <mat-label>Email or verified mobile number</mat-label>
          <input matInput formControlName="identifier" autocomplete="username" inputmode="email" />
          @if (form.controls.identifier.touched && form.controls.identifier.invalid) {
            <mat-error>Enter your email or verified mobile number</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Password</mat-label>
          <input matInput [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
          <button mat-icon-button matSuffix type="button" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'">
            <mat-icon>{{ show() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          @if (form.controls.password.touched && form.controls.password.invalid) {
            <mat-error>Enter your password</mat-error>
          }
        </mat-form-field>

        @if (error()) {
          <p class="error-banner" role="alert">{{ error() }}</p>
        }

        <div class="actions">
          <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
        </div>
        <p class="links">
          <a routerLink="/forgot-password">Forgot password?</a>
          <span>New here? <a routerLink="/register">Create a profile</a></span>
        </p>
      </form>
    </section>
  `,
})
export class Login {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snack = inject(MatSnackBar);

  protected readonly form = this.fb.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly show = signal(false);

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { identifier, password } = this.form.getRawValue();
      const res = await this.store.login(identifier.trim(), password);
      if (res.reactivated) this.snack.open('Welcome back. Your profile is active again.', 'OK', { duration: 5000 });
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const target = returnUrl?.startsWith('/')
        ? returnUrl
        : this.store.isStaff() ? '/admin' : !res.user.profileBasicsCompleted ? '/complete-profile' : '/';
      await this.router.navigateByUrl(target);
    } catch (e) {
      if (errorCode(e) === 'not_verified') {
        const id = problemOf(e)['registrationId'];
        await this.router.navigate(['/register'], { queryParams: { verify: id } });
        return;
      }
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
