import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Api } from '../../api/api';
import { apiV1ShortlistGet } from '../../api/fn/social/api-v-1-shortlist-get';
import { MemberCard as Card } from '../../api/models/member-card';
import { errorMessage } from '../../core/problem';
import { MemberCard } from './member-card';

/** Profiles the member starred. Route: /shortlist */
@Component({
  selector: 'app-shortlist',
  imports: [RouterLink, MatButtonModule, MemberCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <p class="eyebrow">Shortlist</p>
      <h1>⭐ My shortlist</h1>
      <p class="muted">Only you can see your shortlist. Profiles that become hidden drop off automatically.</p>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      @if (items() === null) {
        <p class="muted">Loading…</p>
      } @else if (items()!.length === 0) {
        <div class="empty">
          <p>Tap the ☆ on any profile to keep it here.</p>
          <a mat-stroked-button routerLink="/discover">Discover profiles</a>
        </div>
      } @else {
        <div class="grid">
          @for (c of items(); track c.userId) {
            <app-member-card [card]="c" (cardChange)="changed($event)" />
          }
        </div>
      }
    </section>
  `,
  styles: `
    .page { max-width: 1280px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0 0 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 18px; margin-top: 16px; }
    .empty { text-align: center; padding: 40px 0; }
  `,
})
export class Shortlist {
  private readonly api = inject(Api);
  protected readonly items = signal<Card[] | null>(null);
  protected readonly error = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.items.set(await this.api.invoke(apiV1ShortlistGet));
    } catch (e) {
      this.error.set(errorMessage(e));
      this.items.set([]);
    }
  }

  protected changed(card: Card): void {
    // Un-starring removes the profile from this page.
    this.items.update((list) => (list ?? []).flatMap((c) => (c.userId !== card.userId ? [c] : card.shortlisted ? [card] : [])));
  }
}
