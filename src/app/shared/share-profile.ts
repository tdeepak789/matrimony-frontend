import { ChangeDetectionStrategy, Component, Injectable, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ShareLinkStore } from '../core/share-link.store';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

/** Copies text to the clipboard and tells the member. */
async function copyLink(snack: MatSnackBar, url: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
    snack.open('Link copied', 'OK', { duration: 2500 });
  } catch {
    snack.open('Could not copy. Select the link and copy it.', 'OK', { duration: 4000 });
  }
}

/** Fallback for browsers without the native share sheet (most desktops): links to common apps plus Copy. */
@Component({
  selector: 'app-share-menu',
  imports: [MatButtonModule, MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Share profile</h2>
    <mat-dialog-content>
      <p class="muted small">Only signed-in members can open this link, and they see what their own plan and the photo privacy allow.</p>
      <div class="apps">
        <a mat-stroked-button [href]="whatsapp" target="_blank" rel="noopener noreferrer" (click)="close()">WhatsApp</a>
        <a mat-stroked-button [href]="telegram" target="_blank" rel="noopener noreferrer" (click)="close()">Telegram</a>
        <a mat-stroked-button [href]="email" (click)="close()">Email</a>
        <a mat-stroked-button [href]="sms" (click)="close()">SMS</a>
        <button mat-stroked-button type="button" (click)="copy()">Copy link</button>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end"><button mat-button type="button" mat-dialog-close>Close</button></mat-dialog-actions>
  `,
  styles: `
    .apps { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  `,
})
export class ShareMenu {
  private readonly data = inject<SharePayload>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ShareMenu>);
  private readonly snack = inject(MatSnackBar);

  private readonly message = `${this.data.text} ${this.data.url}`;
  protected readonly whatsapp = `https://wa.me/?text=${encodeURIComponent(this.message)}`;
  protected readonly telegram = `https://t.me/share/url?url=${encodeURIComponent(this.data.url)}&text=${encodeURIComponent(this.data.text)}`;
  protected readonly email = `mailto:?subject=${encodeURIComponent(this.data.title)}&body=${encodeURIComponent(this.message)}`;
  protected readonly sms = `sms:?&body=${encodeURIComponent(this.message)}`;

  protected close(): void {
    this.ref.close();
  }

  protected async copy(): Promise<void> {
    await copyLink(this.snack, this.data.url);
    this.ref.close();
  }
}

/** "Share profile": the phone's share sheet where there is one, otherwise a small menu of apps. */
@Injectable({ providedIn: 'root' })
export class ShareProfileService {
  private readonly dialog = inject(MatDialog);
  private readonly links = inject(ShareLinkStore);

  /**
   * Payload for the member's own profile. Uses the link already loaded when there is one, so the share sheet opens
   * straight from the tap (phones only allow it right after a user gesture); otherwise creates the first link.
   */
  async mine(): Promise<SharePayload> {
    const link = this.links.link() ?? (await this.links.ensure());
    return {
      title: 'My profile on Shubh Vivah',
      text: 'Please have a look at my profile on Shubh Vivah (you need to sign in as a member to view it).',
      url: this.links.url(link),
    };
  }

  /** Payload for another member's profile page (no token: the recipient signs in and sees what their own plan allows). */
  other(userId: string, displayName: string): SharePayload {
    return {
      title: `${displayName} on Shubh Vivah`,
      text: `Have a look at ${displayName}'s profile on Shubh Vivah (sign in as a member to view it).`,
      url: `${location.origin}/profiles/${userId}`,
    };
  }

  async share(payload: SharePayload): Promise<void> {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(payload);
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return; // member closed the sheet
        // Any other failure: fall through to the menu.
      }
    }
    this.dialog.open(ShareMenu, { data: payload, width: '420px', maxWidth: '92vw' });
  }
}
