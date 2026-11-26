import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { apiV1MePhotosGet } from '../../api/fn/my-photos/api-v-1-me-photos-get';
import { apiV1MePhotosIdDelete } from '../../api/fn/my-photos/api-v-1-me-photos-id-delete';
import { apiV1MePhotosOrderPut } from '../../api/fn/my-photos/api-v-1-me-photos-order-put';
import { apiV1MeProfilePhotoVisibilityPut } from '../../api/fn/me/api-v-1-me-profile-photo-visibility-put';
import { MyProfileResponse } from '../../api/models/my-profile-response';
import { PhotoResponse } from '../../api/models/photo-response';
import { PhotoVisibility } from '../../api/models/photo-visibility';
import { RuntimeConfigService } from '../../core/runtime-config';
import { errorMessage } from '../../core/problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Silhouette } from '../../shared/silhouette';

const MAX_PHOTOS = 6;
const MAX_BYTES = 10 * 1024 * 1024;

const VISIBILITY: { value: PhotoVisibility; emoji: string; title: string; text: string }[] = [
  { value: 'AllMembers', emoji: '🌍', title: 'All members', text: 'Everyone who can see your profile can see your photos.' },
  { value: 'AcceptedOnly', emoji: '🤝', title: 'Accepted partners only', text: 'Only members whose interest you have accepted.' },
  { value: 'InterestSent', emoji: '💌', title: 'Members I sent an interest to', text: 'Members you have sent an interest to, plus accepted partners.' },
];

/** Upload, order (drag), make primary, delete, and choose who can see the photos. */
@Component({
  selector: 'app-photo-manager',
  imports: [CdkDropList, CdkDrag, MatButtonModule, MatIconModule, MatTooltipModule, Silhouette],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid2">
      <section class="auth-card">
        <h2>📷 My photos</h2>
        <p class="muted small">Up to {{ max }} photos, 10 MB each (JPG, PNG or WebP). Drag to reorder; the first photo is your primary photo.</p>

        <label class="drop" [class.over]="dragOver()" (dragover)="$event.preventDefault(); dragOver.set(true)"
               (dragleave)="dragOver.set(false)" (drop)="onDrop($event)">
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden (change)="onPick($event)" [disabled]="busy() || photos().length >= max" />
          <mat-icon>add_a_photo</mat-icon>
          <span>{{ busy() ? 'Uploading…' : photos().length >= max ? 'You have ' + max + ' photos' : 'Drag photos here or click to choose' }}</span>
        </label>

        @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

        @if (photos().length) {
          <div class="tiles" cdkDropList cdkDropListOrientation="mixed" (cdkDropListDropped)="dropped($event)">
            @for (p of photos(); track p.id; let i = $index) {
              <figure class="tile" cdkDrag [cdkDragData]="p">
                <div class="img">
                  <img [src]="src(p.thumbUrl)" [alt]="'Photo ' + (i + 1)" loading="lazy" />
                  @if (i === 0) { <span class="primary">Primary</span> }
                  <mat-icon class="grip" aria-hidden="true">drag_indicator</mat-icon>
                </div>
                <figcaption>
                  <button mat-icon-button type="button" (click)="move(i, -1)" [disabled]="i === 0" aria-label="Move left" matTooltip="Move left"><mat-icon>chevron_left</mat-icon></button>
                  <button mat-icon-button type="button" (click)="makePrimary(i)" [disabled]="i === 0" aria-label="Make primary" matTooltip="Make primary"><mat-icon>star</mat-icon></button>
                  <button mat-icon-button type="button" (click)="move(i, 1)" [disabled]="i === photos().length - 1" aria-label="Move right" matTooltip="Move right"><mat-icon>chevron_right</mat-icon></button>
                  <button mat-icon-button type="button" (click)="remove(p)" aria-label="Remove photo" matTooltip="Remove"><mat-icon>delete</mat-icon></button>
                </figcaption>
              </figure>
            }
          </div>
        } @else {
          <div class="empty"><div class="ph"><app-silhouette [gender]="gender()" /></div>
            <p class="muted small">No photos yet. Members see this placeholder until you add one.</p></div>
        }
      </section>

      <section class="auth-card">
        <h2>🔒 Who can see my photos</h2>
        <p class="muted small">You decide. Your contact details follow separate rules.</p>
        <div class="opts" role="radiogroup" aria-label="Photo visibility">
          @for (o of visibility; track o.value) {
            <label class="opt" [class.on]="current() === o.value">
              <input type="radio" name="vis" [checked]="current() === o.value" (change)="setVisibility(o.value)" />
              <span class="em" aria-hidden="true">{{ o.emoji }}</span>
              <span><b>{{ o.title }}</b><br /><span class="muted small">{{ o.text }}</span></span>
            </label>
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; align-items: start; }
    .drop { display: flex; align-items: center; justify-content: center; gap: 10px; border: 2px dashed var(--brand-gold); border-radius: 14px; padding: 12px 16px; cursor: pointer; background: var(--mat-sys-surface-container); font-size: 14px; }
    .drop.over { border-color: var(--brand-accent); background: var(--mat-sys-surface); }
    .tiles { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 16px; }
    .tile { width: 140px; margin: 0; cursor: grab; }
    .img { position: relative; aspect-ratio: 4 / 5; border-radius: 14px; overflow: hidden; border: 2px solid var(--mat-sys-outline-variant); background: var(--mat-sys-surface-container); }
    .img img { width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
    .primary { position: absolute; top: 6px; left: 6px; background: var(--brand-gold); color: #3a0d16; font-size: 11px; font-weight: 600; border-radius: 99px; padding: 2px 8px; }
    .grip { position: absolute; top: 4px; right: 4px; color: #fff8e7; text-shadow: 0 1px 3px rgb(0 0 0 / 60%); }
    figcaption { display: flex; justify-content: space-between; }
    .cdk-drag-preview .img { box-shadow: 0 8px 24px rgb(0 0 0 / 25%); }
    .cdk-drag-placeholder { opacity: 0.3; }
    .empty { display: flex; gap: 14px; align-items: center; margin-top: 14px; }
    .ph { width: 110px; aspect-ratio: 4 / 5; border-radius: 14px; overflow: hidden; flex: none; }
    .opts { display: grid; gap: 10px; }
    .opt { display: flex; gap: 12px; align-items: flex-start; padding: 12px; border: 1.5px solid var(--mat-sys-outline-variant); border-radius: 14px; cursor: pointer; }
    .opt.on { border-color: var(--brand-accent); background: var(--mat-sys-surface-container); }
    .opt input { margin-top: 4px; accent-color: var(--brand-accent); }
    .em { font-size: 24px; }
  `,
})
export class PhotoManager {
  private readonly api = inject(Api);
  private readonly http = inject(HttpClient);
  private readonly config = inject(RuntimeConfigService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  readonly profile = input<MyProfileResponse | null>(null);
  readonly gender = input<'Female' | 'Male' | null | undefined>(null);
  /** Emitted after a change that affects the profile (photo count or visibility), so the page can refresh. */
  readonly changed = output<void>();

  protected readonly max = MAX_PHOTOS;
  protected readonly visibility = VISIBILITY;
  protected readonly photos = signal<PhotoResponse[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly dragOver = signal(false);
  protected readonly visibilityOverride = signal<PhotoVisibility | null>(null);
  protected readonly current = () => this.visibilityOverride() ?? this.profile()?.photoVisibility ?? 'AcceptedOnly';

  constructor() {
    void this.reload();
  }

  protected src(url: string): string {
    return this.config.apiBaseUrl + url;
  }

  protected onPick(e: Event): void {
    const input = e.target as HTMLInputElement;
    void this.upload(Array.from(input.files ?? []));
    input.value = '';
  }

  protected onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    void this.upload(Array.from(e.dataTransfer?.files ?? []));
  }

  private async upload(files: File[]): Promise<void> {
    if (!files.length) return;
    this.error.set('');
    const room = MAX_PHOTOS - this.photos().length;
    if (files.length > room) {
      this.error.set(room ? `You can add ${room} more photo(s).` : `You already have ${MAX_PHOTOS} photos. Remove one first.`);
      files = files.slice(0, room);
    }
    this.busy.set(true);
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          this.error.set(`${file.name}: please choose a JPG, PNG or WebP photo.`);
          continue;
        }
        if (file.size > MAX_BYTES) {
          this.error.set(`${file.name} is larger than 10 MB.`);
          continue;
        }
        const body = new FormData();
        body.append('file', file, file.name);
        try {
          await firstValueFrom(this.http.post<PhotoResponse>(`${this.config.apiBaseUrl}/api/v1/me/photos`, body));
        } catch (e) {
          this.error.set(`${file.name}: ${errorMessage(e as HttpErrorResponse)}`);
        }
      }
      await this.reload();
      this.changed.emit();
    } finally {
      this.busy.set(false);
    }
  }

  protected dropped(e: CdkDragDrop<PhotoResponse[]>): void {
    if (e.previousIndex === e.currentIndex) return;
    const list = [...this.photos()];
    moveItemInArray(list, e.previousIndex, e.currentIndex);
    void this.saveOrder(list);
  }

  protected move(i: number, delta: number): void {
    const list = [...this.photos()];
    moveItemInArray(list, i, i + delta);
    void this.saveOrder(list);
  }

  protected makePrimary(i: number): void {
    const list = [...this.photos()];
    moveItemInArray(list, i, 0);
    void this.saveOrder(list, 'Primary photo updated');
  }

  private async saveOrder(list: PhotoResponse[], message?: string): Promise<void> {
    const before = this.photos();
    this.photos.set(list); // show the new order straight away
    try {
      this.photos.set(await this.api.invoke(apiV1MePhotosOrderPut, { body: { photoIds: list.map((p) => p.id) } }));
      if (message) this.snack.open(message, 'OK', { duration: 3000 });
    } catch (e) {
      this.photos.set(before);
      this.error.set(errorMessage(e));
    }
  }

  protected remove(p: PhotoResponse): void {
    this.dialog
      .open(ConfirmDialog, { data: { title: 'Remove this photo?', message: 'It will be deleted permanently.', confirmLabel: 'Remove' } })
      .afterClosed()
      .subscribe(async (ok) => {
        if (!ok) return;
        try {
          await this.api.invoke(apiV1MePhotosIdDelete, { id: p.id });
          await this.reload();
          this.changed.emit();
        } catch (e) {
          this.error.set(errorMessage(e));
        }
      });
  }

  protected async setVisibility(v: PhotoVisibility): Promise<void> {
    this.visibilityOverride.set(v);
    try {
      await this.api.invoke(apiV1MeProfilePhotoVisibilityPut, { body: { visibility: v } });
      this.snack.open('Photo privacy updated', 'OK', { duration: 3000 });
      this.changed.emit();
    } catch (e) {
      this.visibilityOverride.set(null);
      this.error.set(errorMessage(e));
    }
  }

  private async reload(): Promise<void> {
    try {
      this.photos.set(await this.api.invoke(apiV1MePhotosGet));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
