import { ChangeDetectionStrategy, Component, ElementRef, Injectable, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { toPng } from 'html-to-image';
import { BiodataResponse } from '../api/models/biodata-response';
import { RuntimeConfigService } from '../core/runtime-config';
import { errorMessage } from '../core/problem';

export interface BiodataDialogData {
  /** Fetches the card data (own biodata for members, any member's for permitted staff). */
  load: () => Promise<BiodataResponse>;
  fileName: string;
}

interface Row {
  label: string;
  value: string;
}
interface Section {
  title: string;
  rows: Row[];
}

/**
 * Shows the biodata card and saves it as a PNG image. The card is drawn here in the browser (no PDF library);
 * it never contains phone, email or date of birth because the API does not send them.
 */
@Component({
  selector: 'app-biodata-dialog',
  imports: [MatDialogModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>📄 Biodata</h2>
    <mat-dialog-content>
      @if (error()) {
        <p class="error-banner" role="alert">{{ error() }}</p>
      } @else if (data(); as d) {
        <div class="scroll">
          <div #card class="card">
            <div class="head">
              <div class="brand">Shubh Vivah</div>
              <div class="sub">॥ Shree ॥ &nbsp; Marriage Biodata</div>
            </div>
            <div class="top">
              @if (photo()) {
                <img class="photo" [src]="photo()" alt="" />
              }
              <div class="who">
                <div class="name">{{ d.fullName }}</div>
                <div class="line">{{ d.age ? d.age + ' years' : '' }}{{ d.height ? ' · ' + d.height : '' }}</div>
                <div class="line">{{ d.maritalStatus }}{{ d.motherTongue ? ' · ' + d.motherTongue : '' }}</div>
              </div>
            </div>
            @for (s of sections(d); track s.title) {
              <div class="section">
                <div class="title">{{ s.title }}</div>
                @for (r of s.rows; track r.label) {
                  <div class="row"><span class="k">{{ r.label }}</span><span class="v">{{ r.value }}</span></div>
                }
              </div>
            }
            @if (d.about) {
              <div class="section">
                <div class="title">About</div>
                <div class="about">{{ d.about }}</div>
              </div>
            }
            <div class="foot">This biodata does not include contact details.</div>
          </div>
        </div>
      } @else {
        <p class="muted">Preparing the biodata…</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
      <button mat-flat-button type="button" (click)="download()" [disabled]="!data() || busy()">{{ busy() ? 'Saving…' : 'Download image (PNG)' }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content { max-height: 75vh; }
    .scroll { overflow: auto; }
    .card { width: 560px; margin: 0 auto; padding: 24px 28px 18px; box-sizing: border-box; background: #fffaf2; color: #3a1c1c;
      border: 6px double #b3122b; font-family: 'Segoe UI', Arial, sans-serif; }
    .head { text-align: center; border-bottom: 2px solid #e8a317; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-family: Georgia, 'Times New Roman', serif; font-size: 34px; font-weight: 700; color: #b3122b; line-height: 1.1; }
    .sub { font-size: 13px; letter-spacing: 2px; text-transform: uppercase; color: #7a4b2a; margin-top: 4px; }
    .top { display: flex; gap: 18px; align-items: center; margin-bottom: 8px; }
    .photo { width: 150px; height: 190px; object-fit: cover; border-radius: 10px; border: 3px solid #e8a317; flex: none; }
    .name { font-family: Georgia, 'Times New Roman', serif; font-size: 30px; font-weight: 700; color: #b3122b; line-height: 1.15; }
    .line { font-size: 15px; margin-top: 4px; }
    .section { margin-top: 12px; }
    .title { font-weight: 700; font-size: 13px; letter-spacing: 1.5px; text-transform: uppercase; color: #fff; background: #b3122b; padding: 3px 10px; border-radius: 4px; }
    .row { display: flex; gap: 10px; padding: 4px 4px; border-bottom: 1px dotted #d9b88f; font-size: 14px; }
    .k { flex: 0 0 150px; color: #7a4b2a; }
    .v { flex: 1; font-weight: 600; }
    .about { padding: 6px 4px; font-size: 14px; line-height: 1.5; white-space: pre-wrap; }
    .foot { margin-top: 14px; text-align: center; font-size: 11px; color: #7a4b2a; }
  `,
})
export class BiodataDialog implements OnDestroy {
  private readonly cfg = inject<BiodataDialogData>(MAT_DIALOG_DATA);
  private readonly config = inject(RuntimeConfigService);
  private readonly cardEl = viewChild<ElementRef<HTMLElement>>('card');

  protected readonly data = signal<BiodataResponse | null>(null);
  protected readonly photo = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private objectUrl: string | null = null;

  constructor() {
    void this.init();
  }

  ngOnDestroy(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }

  private async init(): Promise<void> {
    try {
      const d = await this.cfg.load();
      // The photo is fetched as a blob so the saved image is not blocked by cross-origin rules.
      if (d.photoUrl) {
        try {
          const res = await fetch(this.config.apiBaseUrl + d.photoUrl);
          if (res.ok) {
            this.objectUrl = URL.createObjectURL(await res.blob());
            this.photo.set(this.objectUrl);
          }
        } catch {
          /* the card works without a photo */
        }
      }
      this.data.set(d);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected sections(d: BiodataResponse): Section[] {
    const rows = (list: [string, string | null | undefined][]): Row[] =>
      list.filter((r): r is [string, string] => !!r[1]).map(([label, value]) => ({ label, value }));
    return [
      { title: 'Personal', rows: rows([['Religion', d.religion], ['Mother tongue', d.motherTongue], ['Food habit', d.diet]]) },
      {
        title: 'Family tradition and horoscope',
        rows: rows([['Caste', d.caste], ['Sub-caste', d.subCaste], ['Gothram', d.gothram], ['Star (Nakshatra)', d.star], ['Rasi', d.rasi], ['Time of birth', d.timeOfBirth]]),
      },
      { title: 'Education and career', rows: rows([['Education', d.education], ['Occupation', d.occupation], ['Annual income', d.income]]) },
      { title: 'Places', rows: rows([['Working in', d.workPlace], ['Native place', d.nativePlace]]) },
    ].filter((s) => s.rows.length > 0);
  }

  protected async download(): Promise<void> {
    const node = this.cardEl()?.nativeElement;
    if (!node) return;
    this.busy.set(true);
    try {
      const url = await toPng(node, { pixelRatio: 2, backgroundColor: '#fffaf2', skipFonts: true });
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.cfg.fileName}.png`;
      a.click();
    } catch {
      this.error.set('Could not create the image. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}

/** Opens the biodata card in a dialog. */
@Injectable({ providedIn: 'root' })
export class BiodataService {
  private readonly dialog = inject(MatDialog);

  open(load: () => Promise<BiodataResponse>, fileName: string): void {
    this.dialog.open<BiodataDialog, BiodataDialogData>(BiodataDialog, { data: { load, fileName }, width: 'min(680px, 96vw)', maxWidth: '96vw' });
  }
}
