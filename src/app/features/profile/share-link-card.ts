import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ShareLinkResponse } from '../../api/models/share-link-response';
import { errorMessage } from '../../core/problem';
import { ShareLinkStore } from '../../core/share-link.store';
import { ShareProfileService } from '../../shared/share-profile';

/** "Share my profile": the member's own link, with Share, Copy, New link and Stop sharing. */
@Component({
  selector: 'app-share-link-card',
  imports: [DatePipe, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-card">
      <h2>🔗 Share my profile</h2>
      <p class="muted small">
        Send this link to family or friends who are members. They need to sign in, and they see only what their own plan
        and your photo privacy allow. Creating a new link stops the old one.
      </p>
      @if (store.link(); as l) {
        <div class="link">
          <code>{{ store.url(l) }}</code>
          <button mat-flat-button type="button" (click)="share()" [disabled]="busy()">Share</button>
          <button mat-stroked-button type="button" (click)="copy(l)">Copy</button>
        </div>
        <p class="muted small">Created {{ l.createdAt | date: 'd MMM y' }}</p>
        <div class="actions">
          <button mat-stroked-button type="button" (click)="create()" [disabled]="busy()">New link</button>
          <button mat-stroked-button type="button" (click)="revoke()" [disabled]="busy()">Stop sharing</button>
        </div>
      } @else {
        <div class="actions">
          <button mat-flat-button type="button" (click)="share()" [disabled]="busy()">Share profile</button>
        </div>
      }
    </div>
  `,
  styles: `
    .link { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    code { flex: 1; min-width: 0; overflow-wrap: anywhere; padding: 8px 12px; border-radius: 10px; background: var(--mat-sys-surface-container); }
  `,
})
export class ShareLinkCard {
  protected readonly store = inject(ShareLinkStore);
  private readonly sharer = inject(ShareProfileService);
  private readonly snack = inject(MatSnackBar);

  protected readonly busy = signal(false);

  constructor() {
    this.store.load().catch(() => undefined);
  }

  protected async share(): Promise<void> {
    this.busy.set(true);
    try {
      await this.sharer.share(await this.sharer.mine());
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 5000 });
    } finally {
      this.busy.set(false);
    }
  }

  protected async copy(l: ShareLinkResponse): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.store.url(l));
      this.snack.open('Link copied', 'OK', { duration: 2500 });
    } catch {
      this.snack.open('Could not copy. Select the link and copy it.', 'OK', { duration: 4000 });
    }
  }

  protected async create(): Promise<void> {
    this.busy.set(true);
    try {
      await this.store.create();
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
      await this.store.revoke();
      this.snack.open('Sharing stopped. The old link no longer works.', 'OK', { duration: 4000 });
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 5000 });
    } finally {
      this.busy.set(false);
    }
  }
}
