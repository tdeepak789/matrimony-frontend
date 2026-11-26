import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Gender-based placeholder shown when there is no photo (or the photo is not shared with the viewer). */
@Component({
  selector: 'app-silhouette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 200 250" role="img" [attr.aria-label]="label()" preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="250" fill="var(--sil-bg)" />
      @if (gender() === 'Female') {
        <path d="M58 100C58 48 142 48 142 100C142 140 156 168 160 200L40 200C44 168 58 140 58 100Z" fill="var(--sil-hair)" />
      }
      <rect x="88" y="120" width="24" height="36" rx="10" fill="var(--sil-face)" />
      @if (gender() === 'Female') {
        <path d="M26 250C26 172 66 150 100 150s74 22 74 100Z" fill="var(--sil-body)" />
      } @else {
        <path d="M12 250C12 176 56 150 100 150s88 26 88 100Z" fill="var(--sil-body)" />
      }
      <ellipse cx="100" cy="96" rx="30" ry="35" fill="var(--sil-face)" />
      @if (gender() === 'Female') {
        <path d="M70 92C72 56 128 56 130 92C118 74 84 74 70 92Z" fill="var(--sil-hair)" />
        <circle cx="100" cy="76" r="3.5" fill="#b3122b" />
      } @else {
        <path d="M68 92C62 48 138 48 132 92C126 70 74 70 68 92Z" fill="var(--sil-hair)" />
      }
    </svg>
  `,
  styles: `
    :host { display: block; width: 100%; height: 100%;
      --sil-bg: #ebd6a4; --sil-body: #d3b66e; --sil-face: #e2c98a; --sil-hair: #b8964b; }
    svg { width: 100%; height: 100%; display: block; }
    @media (prefers-color-scheme: dark) {
      :host { --sil-bg: #4a1824; --sil-body: #6b3442; --sil-face: #7d4351; --sil-hair: #5c2433; }
    }
  `,
})
export class Silhouette {
  readonly gender = input<'Female' | 'Male' | null | undefined>(null);
  protected label = () => (this.gender() === 'Female' ? 'No photo yet (bride)' : this.gender() === 'Male' ? 'No photo yet (groom)' : 'No photo yet');
}
