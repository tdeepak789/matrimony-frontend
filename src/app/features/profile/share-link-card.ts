import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1MeShareLinkDelete } from '../../api/fn/my-subscription/api-v-1-me-share-link-delete';
import { apiV1MeShareLinkGet } from '../../api/fn/my-subscription/api-v-1-me-share-link-get';
import { apiV1MeShareLinkPost } from '../../api/fn/my-subscription/api-v-1-me-share-link-post';
import { ShareLinkResponse } from '../../api/models/share-link-response';
import { errorMessage } from '../../core/problem';
import { SubscriptionStore } from '../../core/subscription.store';
import { SHARE_PROFILE_LINK } from '../../shared/plan-labels';

/**
 * "Share my profile". A plan feature switch: when the member's plan does not include it, nothing is shown
 * at all (hidden, not locked).
 */
@Component({
  selector: 'app-share-link-card',
  imports: [DatePipe, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (enabled()) {
      <div class="auth-card">
        <h2>🔗 Share my profile</h2>
        <p class="muted small">
          Send this link to family or friends who are members. They need to sign in, and they see only what their own plan
          and your photo privacy allow. Creating a new link stops the old one.
        </p>
        @if (link(); as l) {
          <div class="link">
            <code>{{ url(l) }}</code>
            <button mat-flat-button type="button" (click)="copy(l)">Copy</button>
          </div>
          <p class="muted small">Created {{ l.createdAt | date: 'd MMM y' }}</p>
          <div class="actions">
            <button mat-stroked-button type="button" (click)="create()" [disabled]="busy()">New link</button>
            <button mat-stroked-button type="button" (click)="revoke()" [disabled]="busy()">Stop sharing</button>
          </div>
        } @else {
          <div class="actions"><button mat-flat-button type="button" (click)="create()" [disabled]="busy()">Create share link</button></div>
        }
      </div>
    }
  `,
  styles: `
    .link { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    code { flex: 1; min-width: 0; overflow-wrap: anywhere; padding: 8px 12px; border-radius: 10px; background: var(--mat-sys-surface-container); }
  `,
})
export class ShareLinkCard {
  private readonly api = inject(Api);
  private readonly subs = inject(SubscriptionStore);
  private readonly snack = inject(MatSnackBar);

  protected readonly enabled = computed(() => this.subs.current()?.plan.features.includes(SHARE_PROFILE_LINK) ?? false);
  protected readonly link = signal<ShareLinkResponse | null>(null);
  protected readonly busy = signal(false);

  constructor() {
    void this.subs.load().then((s) => {
      if (s?.plan.features.includes(SHARE_PROFILE_LINK)) {
        this.api.invoke(apiV1MeShareLinkGet).then((l) => this.link.set(l ?? null), () => undefined);
      }
    });
  }

  protected url(l: ShareLinkResponse): string {
    return `${location.origin}/p/${l.token}`;
  }

  protected async copy(l: ShareLinkResponse): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url(l));
      this.snack.open('Link copied', 'OK', { duration: 2500 });
    } catch {
      this.snack.open('Could not copy. Select the link and copy it.', 'OK', { duration: 4000 });
    }
  }

  protected async create(): Promise<void> {
    this.busy.set(true);
    try {
      this.link.set(await this.api.invoke(apiV1MeShareLinkPost));
      this.snack.open('🔗 New share link ready', 'OK', { duration: 3000 });
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 5000 });
    } finally {
      this.busy.set(false);
    }
  }

  protected async revoke(): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.invoke(apiV1MeShareLinkDelete);
      this.link.set(null);
      this.snack.open('Sharing stopped. The old link no longer works.', 'OK', { duration: 4000 });
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 5000 });
    } finally {
      this.busy.set(false);
    }
  }
}
