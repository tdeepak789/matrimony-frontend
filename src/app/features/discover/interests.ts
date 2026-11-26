import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Api } from '../../api/api';
import { apiV1InterestsGet } from '../../api/fn/interests/api-v-1-interests-get';
import { InterestBox } from '../../api/models/interest-box';
import { InterestItem } from '../../api/models/interest-item';
import { MemberCard as Card } from '../../api/models/member-card';
import { InterestCountsStore } from '../../core/interest-counts.store';
import { errorMessage } from '../../core/problem';
import { MemberCard } from './member-card';

const TABS: { box: InterestBox; label: string; empty: string }[] = [
  { box: 'Received', label: '📥 Received', empty: 'No new interests right now. Complete your profile and add photos to stand out.' },
  { box: 'Sent', label: '📤 Sent', empty: 'You have not sent any interests yet.' },
  { box: 'Accepted', label: '🤝 Connected', empty: 'No connections yet. When an interest is accepted, it appears here.' },
];

/** Interests received, sent and accepted, with the actions for each. Route: /interests */
@Component({
  selector: 'app-interests',
  imports: [DatePipe, RouterLink, MatButtonModule, MemberCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <p class="eyebrow">Interests</p>
      <h1>Your interests</h1>

      <nav class="tabs" role="tablist">
        @for (t of tabs; track t.box) {
          <button role="tab" [attr.aria-selected]="box() === t.box" (click)="box.set(t.box)">
            {{ t.label }}
            @if (badge(t.box); as n) { <span class="badge">{{ n }}</span> }
          </button>
        }
      </nav>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      @if (loading() && !items().length) { <p class="muted">Loading…</p> }

      <div class="grid">
        @for (it of items(); track it.interest.id) {
          <div class="item">
            <p class="when muted small">
              {{ it.interest.direction === 'Sent' ? 'You sent' : 'Received' }} · {{ it.interest.updatedAt | date: 'd MMM y' }}
            </p>
            <app-member-card [card]="it.member" [fullActions]="true" (cardChange)="changed(it, $event)" />
          </div>
        }
      </div>

      @if (!loading() && !error() && items().length === 0) {
        <div class="empty">
          <p>{{ emptyText() }}</p>
          <a mat-stroked-button routerLink="/discover">Discover profiles</a>
        </div>
      }
    </section>
  `,
  styles: `
    .page { max-width: 1280px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0 0 16px; }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; border-bottom: 2px solid var(--mat-sys-outline-variant); margin: 8px 0 18px; }
    .tabs button { background: none; border: 0; padding: 10px 14px; font: inherit; font-weight: 600; color: var(--mat-sys-on-surface-variant);
      border-bottom: 3px solid transparent; margin-bottom: -2px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
    .tabs button[aria-selected='true'] { color: var(--brand-accent); border-color: var(--brand-accent); }
    .badge { min-width: 20px; padding: 0 6px; border-radius: 99px; background: var(--brand-accent); color: #fff; font-size: 12px; line-height: 20px; text-align: center; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 18px; }
    .item { display: flex; flex-direction: column; }
    .when { margin: 0 0 6px; }
    .empty { text-align: center; padding: 40px 0; }
  `,
})
export class Interests {
  private readonly api = inject(Api);
  private readonly counts = inject(InterestCountsStore);

  protected readonly tabs = TABS;
  protected readonly box = signal<InterestBox>('Received');
  protected readonly items = signal<InterestItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly emptyText = computed(() => TABS.find((t) => t.box === this.box())!.empty);

  constructor() {
    void this.counts.refresh();
    effect(() => void this.load(this.box()));
  }

  protected badge(box: InterestBox): number {
    const c = this.counts.counts();
    if (!c) return 0;
    return box === 'Received' ? c.receivedPending : box === 'Sent' ? c.sentPending : c.accepted;
  }

  private async load(box: InterestBox): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.items.set([]);
    try {
      const list = await this.api.invoke(apiV1InterestsGet, { box });
      if (box === this.box()) this.items.set(list);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** After an action the item may no longer belong in this tab, so reload it. Star changes just update the card. */
  protected changed(item: InterestItem, card: Card): void {
    if (card.interest && (card.interest.status !== item.interest.status || card.interest.id !== item.interest.id)) {
      void this.load(this.box());
    } else {
      this.items.update((list) => list.map((x) => (x === item ? { ...x, member: card } : x)));
    }
  }
}
