import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Location } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Api } from '../../api/api';
import { apiV1ProfilesUserIdGet } from '../../api/fn/discover/api-v-1-profiles-user-id-get';
import { ProfileView as View } from '../../api/models/profile-view';
import { errorCode, errorMessage } from '../../core/problem';
import { ApiUrlPipe } from '../../shared/api-url.pipe';
import { formatTime } from '../../shared/date-time';
import { CREATED_FOR_OPTIONS, MARITAL_OPTIONS } from '../../shared/lookups';
import { Silhouette } from '../../shared/silhouette';
import { InterestButton } from './interest-button';
import { MemberActions } from './member-actions';

/** Another member's full profile, as the viewer is allowed to see it. Route: /profiles/:id */
@Component({
  selector: 'app-profile-view',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule, ApiUrlPipe, Silhouette, InterestButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <button mat-button type="button" class="back" (click)="back()"><mat-icon>arrow_back</mat-icon> Back</button>

      @if (error()) {
        <div class="auth-card">
          <p>{{ error() }}</p>
          <a mat-flat-button routerLink="/discover">Go to Discover</a>
        </div>
      } @else if (view(); as v) {
        @let c = v.card;
        <div class="top">
          <div class="gallery">
            <div class="main">
              @if (current(); as photo) {
                <img [src]="photo.largeUrl | apiUrl" [alt]="c.displayName" />
              } @else {
                <app-silhouette [gender]="c.gender" />
                @if (c.photoAccess === 'Hidden') {
                  <p class="lock"><mat-icon>lock</mat-icon> {{ c.displayName }} shares photos after an interest. </p>
                }
              }
            </div>
            @if (v.photos.length > 1) {
              <div class="thumbs">
                @for (p of v.photos; track p.id; let i = $index) {
                  <button type="button" [class.on]="i === photoIndex()" (click)="photoIndex.set(i)" [attr.aria-label]="'Photo ' + (i + 1)">
                    <img [src]="p.thumbUrl | apiUrl" alt="" />
                  </button>
                }
              </div>
            }
          </div>

          <div class="summary">
            <div class="title-row">
              <h1>{{ c.displayName }}</h1>
              <button mat-icon-button type="button" (click)="toggleStar()" [disabled]="busy()" class="star"
                      [attr.aria-pressed]="c.shortlisted" [attr.aria-label]="c.shortlisted ? 'Remove from shortlist' : 'Add to shortlist'"
                      [matTooltip]="c.shortlisted ? 'In your shortlist' : 'Add to shortlist'">
                <mat-icon>{{ c.shortlisted ? 'star' : 'star_border' }}</mat-icon>
              </button>
              <button mat-icon-button type="button" [matMenuTriggerFor]="more" aria-label="More actions"><mat-icon>more_vert</mat-icon></button>
              <mat-menu #more="matMenu">
                <button mat-menu-item type="button" (click)="block()"><mat-icon>block</mat-icon> Block</button>
                <button mat-menu-item type="button" (click)="report()"><mat-icon>flag</mat-icon> Report</button>
              </mat-menu>
            </div>
            <p class="facts">{{ c.age }} yrs · {{ c.heightCm }} cm · {{ marital() }} · {{ c.motherTongue?.name }}</p>
            @if (c.matchPercent !== null) {
              <p class="match" [class.high]="c.matchPercent >= 75">💞 {{ c.matchPercent }}% match with your preferences</p>
            }
            <div class="cta">
              <app-interest-button [userId]="c.userId" [name]="c.displayName" [interest]="c.interest" [full]="true" (changed)="onInterest()" />
            </div>
            <p class="muted small">📱 Contact details are shared according to subscription plans (coming soon).</p>
            @if (v.match.length) {
              <div class="match-list">
                @for (m of v.match; track m.criterion) {
                  <span class="chip" [class.yes]="m.matched">{{ m.matched ? '✓' : '✗' }} {{ m.criterion }}</span>
                }
              </div>
            }
          </div>
        </div>

        <div class="cards">
          <div class="auth-card">
            <h2>🪔 Tradition</h2>
            <dl class="kv">
              <dt>🕉️ Religion</dt><dd>Hindu</dd>
              <dt>🪔 Caste</dt><dd>{{ c.caste?.name }}</dd>
              <dt>Sub-caste</dt><dd>{{ c.subCaste?.name ?? '—' }}</dd>
              <dt>🧬 Gothram</dt><dd>{{ v.gothram ?? '—' }}</dd>
              <dt>⭐ Star</dt><dd>{{ c.star?.name }}</dd>
              <dt>🌙 Rasi</dt><dd>{{ c.rasi?.name }}</dd>
              <dt>🕰️ Time of birth</dt><dd>{{ v.timeOfBirth ? time(v.timeOfBirth) : 'Not shared' }}</dd>
            </dl>
          </div>
          <div class="auth-card">
            <h2>💼 Career and places</h2>
            <dl class="kv">
              <dt>🎓 Education</dt><dd>{{ c.education?.name ?? '—' }}</dd>
              <dt>🏷️ Occupation type</dt><dd>{{ v.occupationType?.name ?? '—' }}</dd>
              <dt>💼 Occupation</dt><dd>{{ c.occupation?.name ?? '—' }}</dd>
              <dt>💰 Income</dt><dd>{{ v.annualIncomeLakh !== null ? '₹ ' + v.annualIncomeLakh + ' LPA' : 'Not shared' }}</dd>
              <dt>🏢 Works in</dt><dd>{{ c.workPlace ?? '—' }}</dd>
              <dt>🏡 Native place</dt><dd>{{ c.nativePlace ?? '—' }}</dd>
              <dt>🍽️ Food</dt><dd>{{ v.diet?.name ?? '—' }}</dd>
            </dl>
          </div>
          <div class="auth-card">
            <h2>🙂 About</h2>
            <p>{{ v.about || 'Nothing written yet.' }}</p>
            <p class="muted small">Profile created by: {{ createdFor() }}</p>
          </div>
        </div>
      } @else {
        <p class="muted">Loading…</p>
      }
    </section>
  `,
  styles: `
    .page { max-width: 1100px; margin: 0 auto; padding: 20px 16px 64px; }
    .back { margin-bottom: 8px; }
    .top { display: grid; grid-template-columns: minmax(260px, 380px) 1fr; gap: 28px; margin-bottom: 24px; }
    .main { position: relative; aspect-ratio: 4 / 5; border-radius: 20px; overflow: hidden; background: var(--mat-sys-surface-container); }
    .main img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .lock { position: absolute; left: 12px; right: 12px; bottom: 12px; margin: 0; display: flex; gap: 6px; align-items: center; justify-content: center;
      padding: 8px 12px; border-radius: 99px; background: rgb(0 0 0 / 55%); color: #fff; font-size: 13px; font-weight: 600; text-align: center; }
    .thumbs { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
    .thumbs button { width: 64px; height: 80px; padding: 0; border: 2px solid transparent; border-radius: 10px; overflow: hidden; cursor: pointer; background: none; }
    .thumbs button.on { border-color: var(--brand-accent); }
    .thumbs img { width: 100%; height: 100%; object-fit: cover; }
    .title-row { display: flex; align-items: center; gap: 4px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0; flex: 1; }
    .star { color: var(--brand-gold); }
    .facts { color: var(--mat-sys-on-surface-variant); margin: 4px 0 12px; }
    .match { display: inline-block; padding: 6px 14px; border-radius: 99px; font-weight: 700; background: var(--brand-gold); color: #3a0d16; margin: 0 0 12px; }
    .match.high { background: var(--ok); color: #fff; }
    .cta { margin: 8px 0 12px; }
    .match-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
    .chip { padding: 4px 10px; border-radius: 99px; font-size: 13px; background: var(--mat-sys-surface-container-high); color: var(--mat-sys-on-surface-variant); }
    .chip.yes { background: color-mix(in srgb, var(--ok) 18%, transparent); color: var(--ok); font-weight: 600; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 18px; align-items: start; }
    h2 { font-family: var(--font-display); font-size: 24px; margin: 0 0 12px; color: var(--brand-accent); }
    @media (max-width: 760px) { .top { grid-template-columns: 1fr; } }
  `,
})
export class ProfileView {
  private readonly api = inject(Api);
  private readonly actions = inject(MemberActions);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  /** Route parameter (component input binding). */
  readonly id = input.required<string>();

  protected readonly view = signal<View | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly photoIndex = signal(0);
  protected readonly current = computed(() => this.view()?.photos[this.photoIndex()] ?? null);
  protected readonly marital = computed(() => MARITAL_OPTIONS.find((m) => m.value === this.view()?.card.maritalStatus)?.label ?? '');
  protected readonly createdFor = computed(() => CREATED_FOR_OPTIONS.find((o) => o.value === this.view()?.createdFor)?.label ?? '');

  constructor() {
    effect(() => void this.load(this.id()));
  }

  private async load(id: string): Promise<void> {
    this.view.set(null);
    this.error.set('');
    this.photoIndex.set(0);
    try {
      this.view.set(await this.api.invoke(apiV1ProfilesUserIdGet, { userId: id }));
    } catch (e) {
      this.error.set(errorCode(e) === 'not_found' ? 'This profile is not available. It may be hidden, deactivated or blocked.' : errorMessage(e));
    }
  }

  protected time(t: string): string {
    return formatTime(t);
  }

  protected back(): void {
    if (window.history.length > 1) this.location.back();
    else void this.router.navigate(['/discover']);
  }

  protected async onInterest(): Promise<void> {
    // Reload: accepting or receiving an interest can unlock photos.
    await this.load(this.id());
  }

  protected async toggleStar(): Promise<void> {
    const v = this.view();
    if (!v) return;
    this.busy.set(true);
    const state = await this.actions.shortlist(v.card.userId, !v.card.shortlisted);
    this.busy.set(false);
    if (state !== null) this.view.set({ ...v, card: { ...v.card, shortlisted: state } });
  }

  protected async block(): Promise<void> {
    const v = this.view();
    if (v && (await this.actions.block(v.card.userId, v.card.displayName))) void this.router.navigate(['/discover']);
  }

  protected async report(): Promise<void> {
    const v = this.view();
    if (!v) return;
    const r = await this.actions.report(v.card.userId, v.card.displayName);
    if (r.blocked) void this.router.navigate(['/discover']);
  }
}
