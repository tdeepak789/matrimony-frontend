import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../../api/api';
import { AuthResponse } from '../../api/models/auth-response';
import { CurrentUser } from '../../api/models/current-user';
import { apiV1AuthLoginPost } from '../../api/fn/auth/api-v-1-auth-login-post';
import { apiV1AuthLogoutPost } from '../../api/fn/auth/api-v-1-auth-logout-post';
import { apiV1AuthRefreshPost } from '../../api/fn/auth/api-v-1-auth-refresh-post';
import { apiV1MeGet } from '../../api/fn/me/api-v-1-me-get';

/**
 * Holds the signed-in member. The access token lives in memory only; the refresh token is an
 * httpOnly cookie the browser sends to /auth/refresh. Nothing sensitive is written to storage.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  private readonly _user = signal<CurrentUser | null>(null);
  private readonly _ready = signal(false);
  private accessToken: string | null = null;
  private refreshing: Promise<boolean> | null = null;

  readonly user = this._user.asReadonly();
  /** True once the start-up silent sign-in attempt has finished (successfully or not). */
  readonly ready = this._ready.asReadonly();
  readonly isSignedIn = computed(() => this._user() !== null);
  readonly isStaff = computed(() => this._user()?.roles.some((r) => r === 'Admin' || r === 'Manager') ?? false);

  get token(): string | null {
    return this.accessToken;
  }

  /** Called once at start-up: restores the session from the refresh cookie if there is one. */
  async init(): Promise<void> {
    await this.refresh();
    this._ready.set(true);
  }

  apply(response: AuthResponse): void {
    this.accessToken = response.accessToken;
    this._user.set(response.user);
  }

  async login(identifier: string, password: string): Promise<AuthResponse> {
    const response = await this.api.invoke(apiV1AuthLoginPost, { body: { identifier, password } });
    this.apply(response);
    return response;
  }

  /** Refreshes the access token. Concurrent callers share one request. */
  refresh(): Promise<boolean> {
    this.refreshing ??= this.doRefresh().finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  async reloadUser(): Promise<void> {
    this._user.set(await this.api.invoke(apiV1MeGet));
  }

  async logout(): Promise<void> {
    try {
      await this.api.invoke(apiV1AuthLogoutPost);
    } catch {
      // Signing out locally must work even if the server is unreachable.
    }
    this.clear();
    await this.router.navigateByUrl('/login');
  }

  /** Drops the local session without calling the server (used after a failed refresh or deactivation). */
  clear(): void {
    this.accessToken = null;
    this._user.set(null);
  }

  private async doRefresh(): Promise<boolean> {
    try {
      this.apply(await this.api.invoke(apiV1AuthRefreshPost));
      return true;
    } catch {
      this.clear();
      return false;
    }
  }
}
