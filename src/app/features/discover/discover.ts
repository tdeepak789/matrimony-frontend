import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Api } from '../../api/api';
import { apiV1DiscoverPost } from '../../api/fn/discover/api-v-1-discover-post';
import { apiV1MePreferencesGet } from '../../api/fn/discover/api-v-1-me-preferences-get';
import { apiV1MeProfileGet } from '../../api/fn/me/api-v-1-me-profile-get';
import { DiscoverSort } from '../../api/models/discover-sort';
import { MemberCard as Card } from '../../api/models/member-card';
import { MyProfileResponse } from '../../api/models/my-profile-response';
import { PartnerCriteria } from '../../api/models/partner-criteria';
import { errorCode, errorMessage } from '../../core/problem';
import { SubscriptionStore } from '../../core/subscription.store';
import { FILTER_FIELD } from '../../shared/plan-labels';
import { CriteriaEditor } from './criteria-editor';
import { MemberCard } from './member-card';

const PAGE_SIZE = 12;

/** Search: filters on the left (collapsible rows), matching profiles on the right, best matches first. */
@Component({
  selector: 'app-discover',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatSelectModule, MatFormFieldModule, CriteriaEditor, MemberCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <p class="eyebrow">Discover</p>
      <h1>{{ me()?.gender === 'Male' ? 'Find your bride' : me()?.gender === 'Female' ? 'Find your groom' : 'Discover' }}</h1>

      @if (needsBasics()) {
        <div class="banner warn">
          <span>⚠️ Add your basic details first. We need them to show you matching profiles.</span>
          <a mat-flat-button routerLink="/complete-profile">Complete my profile</a>
        </div>
      } @else {
        @if (me() && !me()!.visibleToOthers) {
          <div class="banner warn">
            <span>👀 You can browse, but your profile is hidden until you add your {{ me()!.missingTradition.join(', ') }}. Others cannot see you or receive your interests yet.</span>
            <a mat-stroked-button routerLink="/me">Complete now</a>
          </div>
        }

        <div class="layout">
          <aside class="filters" [class.open]="filtersOpen()">
            <div class="filters-head">
              <h2>Filters</h2>
              <button mat-button type="button" (click)="clearAll()">Clear all</button>
            </div>
            <button mat-stroked-button type="button" class="prefs" (click)="usePreferences()">💞 Use my partner preferences</button>
            <app-criteria-editor [(value)]="filters" [lockedFields]="subs.lockedFields()" />
            @if (subs.lockedFields().length) {
              <p class="muted small">🔒 Some filters need a higher plan. <a routerLink="/plan">See plans</a></p>
            }
          </aside>

          <div class="results">
            <div class="toolbar">
              <button mat-stroked-button type="button" class="toggle" (click)="filtersOpen.set(!filtersOpen())">
                <mat-icon>tune</mat-icon> Filters{{ activeFilters() ? ' (' + activeFilters() + ')' : '' }}
              </button>
              <span class="count" aria-live="polite">{{ loading() && !items().length ? 'Searching…' : total() + (total() === 1 ? ' profile' : ' profiles') }}</span>
              <mat-form-field subscriptSizing="dynamic" class="sort">
                <mat-label>Sort by</mat-label>
                <mat-select [value]="sort()" (selectionChange)="sort.set($event.value)">
                  <mat-option value="BestMatch">Best match</mat-option>
                  <mat-option value="Newest">Newest</mat-option>
                </mat-select>
              </mat-form-field>
            </div>

            @if (!hasPreferences() && !loading()) {
              <p class="tip">💡 Set your <a routerLink="/me" [queryParams]="{ tab: 'preferences' }">partner preferences</a> to see a match % on every profile.</p>
            }
            @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

            <div class="grid">
              @for (c of items(); track c.userId) {
                <app-member-card [card]="c" (cardChange)="replace($event)" />
              }
            </div>

            @if (!loading() && !error() && items().length === 0) {
              <div class="empty">
                <p>🔍 No profiles match these filters yet.</p>
                <button mat-stroked-button type="button" (click)="clearAll()">Clear all filters</button>
              </div>
            }
            @if (items().length < total()) {
              <div class="more"><button mat-stroked-button type="button" (click)="loadMore()" [disabled]="loading()">{{ loading() ? 'Loading…' : 'Show more' }}</button></div>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page { max-width: 1280px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0 0 16px; }
    h2 { font-family: var(--font-display); font-size: 24px; margin: 0; color: var(--brand-accent); }
    .banner { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 12px 16px; border-radius: 16px; margin-bottom: 16px; }
    .banner.warn { background: color-mix(in srgb, var(--brand-gold) 22%, transparent); }
    .layout { display: grid; grid-template-columns: 330px 1fr; gap: 24px; align-items: start; }
    .filters { position: sticky; top: 76px; max-height: calc(100vh - 96px); overflow: auto; padding: 16px; border-radius: 20px;
      background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant); }
    .filters-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .prefs { width: 100%; margin-bottom: 12px; }
    .toolbar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .toolbar .count { flex: 1; font-weight: 600; }
    .toolbar .toggle { display: none; }
    .sort { width: 170px; }
    .tip { margin: 0 0 12px; padding: 10px 14px; border-radius: 12px; background: var(--mat-sys-surface-container); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 18px; }
    .empty { text-align: center; padding: 40px 0; }
    .more { display: flex; justify-content: center; margin-top: 24px; }
    @media (max-width: 900px) {
      .layout { grid-template-columns: 1fr; }
      .filters { display: none; position: static; max-height: none; }
      .filters.open { display: block; }
      .toolbar .toggle { display: inline-flex; }
    }
  `,
})
export class Discover {
  private readonly api = inject(Api);
  protected readonly subs = inject(SubscriptionStore);

  protected readonly me = signal<MyProfileResponse | null>(null);
  protected readonly needsBasics = computed(() => this.me() !== null && !this.me()!.basicsCompleted);
  protected readonly filters = signal<PartnerCriteria>({});
  protected readonly sort = signal<DiscoverSort>('BestMatch');
  protected readonly items = signal<Card[]>([]);
  protected readonly total = signal(0);
  protected readonly hasPreferences = signal(true);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly filtersOpen = signal(false);
  private readonly ready = signal(false);
  private page = 1;
  private requestNo = 0;

  protected readonly activeFilters = computed(() => {
    // A range (min and/or max) counts once.
    const keys = Object.entries(this.filters())
      .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v != null))
      .map(([k]) => k.replace(/M(in|ax)/, ''));
    return new Set(keys).size;
  });

  constructor() {
    void this.init();

    // Search again shortly after the filters or sort change (debounced so typing a range does not flood the API).
    effect((onCleanup) => {
      const filters = this.filters();
      const sort = this.sort();
      if (!this.ready()) return;
      const timer = setTimeout(() => untracked(() => void this.search(filters, sort, 1)), 300);
      onCleanup(() => clearTimeout(timer));
    });
  }

  private async init(): Promise<void> {
    try {
      void this.subs.load();
      const me = await this.api.invoke(apiV1MeProfileGet);
      this.me.set(me);
      if (!me.basicsCompleted) return;
      // Default view: same caste as the member (they can widen it with "Any").
      if (me.caste) this.filters.set({ casteIds: [me.caste.id] });
      this.ready.set(true);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  private async search(filters: PartnerCriteria, sort: DiscoverSort, page: number): Promise<void> {
    const no = ++this.requestNo;
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.invoke(apiV1DiscoverPost, { body: { filters, sort, page, pageSize: PAGE_SIZE } });
      if (no !== this.requestNo) return; // a newer search has started
      this.page = page;
      this.items.set(page === 1 ? res.items : [...this.items(), ...res.items]);
      this.total.set(res.total);
      this.hasPreferences.set(res.hasPreferences);
    } catch (e) {
      if (no !== this.requestNo) return;
      this.error.set(errorCode(e) === 'basics_required' ? 'Add your basic details to your profile first.' : errorMessage(e));
    } finally {
      if (no === this.requestNo) this.loading.set(false);
    }
  }

  protected loadMore(): void {
    void this.search(this.filters(), this.sort(), this.page + 1);
  }

  protected clearAll(): void {
    this.filters.set({});
  }

  protected async usePreferences(): Promise<void> {
    try {
      const prefs: PartnerCriteria = { ...(await this.api.invoke(apiV1MePreferencesGet)) };
      // Leave out preferences on fields the plan locks; the API would refuse them as filters.
      const locked = this.subs.lockedFields();
      for (const [key, field] of Object.entries(FILTER_FIELD)) {
        if (!locked.includes(field)) continue;
        const k = key as keyof PartnerCriteria;
        delete prefs[k];
        if (key.endsWith('Min') || key.endsWith('MinCm') || key.endsWith('MinLakh')) {
          delete prefs[key.replace('Min', 'Max') as keyof PartnerCriteria];
        }
      }
      this.filters.set(prefs);
      this.filtersOpen.set(true);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected replace(card: Card): void {
    this.items.update((list) => list.map((c) => (c.userId === card.userId ? card : c)));
  }
}
