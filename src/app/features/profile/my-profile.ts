import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiV1MeBiodataGet } from '../../api/fn/my-biodata/api-v-1-me-biodata-get';
import { BiodataService } from '../../shared/biodata';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1MeProfileGet } from '../../api/fn/me/api-v-1-me-profile-get';
import { MyProfileResponse } from '../../api/models/my-profile-response';
import { NamedRef } from '../../api/models/named-ref';
import { AuthStore } from '../../core/auth/auth.store';
import { errorMessage } from '../../core/problem';
import { formatTime } from '../../shared/date-time';
import { CREATED_FOR_OPTIONS, MARITAL_OPTIONS } from '../../shared/lookups';
import { AboutYouForm } from './about-you-form';
import { DetailsForm } from './details-form';
import { PhotoManager } from './photo-manager';
import { PreferencesForm } from './preferences-form';
import { ShareLinkStore } from '../../core/share-link.store';
import { ShareProfileService } from '../../shared/share-profile';
import { PhoneVerify } from '../account/phone-verify';
import { ShareLinkCard } from './share-link-card';

type Tab = 'details' | 'photos' | 'preferences';
type Editing = 'none' | 'basics' | 'details';

@Component({
  selector: 'app-my-profile',
  imports: [RouterLink, MatButtonModule, AboutYouForm, DetailsForm, PhotoManager, PreferencesForm, ShareLinkCard, PhoneVerify],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <p class="eyebrow">My profile</p>
      <div class="title-row">
        <h1>{{ fullName() || 'My profile' }}</h1>
        @if (profile()?.basicsCompleted) {
          <span class="title-actions">
            @if (profile()?.visibleToOthers) {
              <button mat-flat-button type="button" (click)="shareProfile()">🔗 Share profile</button>
            }
            <button mat-stroked-button type="button" (click)="biodata()">📄 Download my biodata</button>
          </span>
        }
      </div>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

      @if (profile(); as p) {
        @if (!p.basicsCompleted) {
          <div class="banner warn">
            <span>⚠️ Your basic details are missing.</span>
            <button mat-flat-button type="button" (click)="edit('basics')">Add them now</button>
          </div>
        } @else if (!p.visibleToOthers) {
          <div class="banner warn">
            <span>⚠️ Your profile is hidden from other members. Add your {{ p.missingTradition.join(', ') }} to appear in search.</span>
            <button mat-flat-button type="button" (click)="edit('details')">Add now</button>
          </div>
        } @else {
          <div class="banner ok">✅ Your Hindu tradition details are complete. Your profile is visible to matching members.</div>
        }

        @if (!p.phoneVerified) { <app-phone-verify (verified)="reload()" /> }

        <div class="auth-card meter">
          <div class="row"><b>Profile completeness</b><b>{{ p.completionPercent }}%</b></div>
          <div class="bar" role="progressbar" [attr.aria-valuenow]="p.completionPercent" aria-valuemin="0" aria-valuemax="100">
            <i [style.width.%]="p.completionPercent" [style.background]="meterColor(p.completionPercent)"></i>
          </div>
        </div>

        <nav class="tabs" role="tablist">
          <button role="tab" [attr.aria-selected]="tab() === 'details'" (click)="tab.set('details')">🧾 My details</button>
          <button role="tab" [attr.aria-selected]="tab() === 'photos'" (click)="tab.set('photos')">📷 Photos and privacy</button>
          <button role="tab" [attr.aria-selected]="tab() === 'preferences'" (click)="tab.set('preferences')">💞 Partner preferences</button>
        </nav>

        @if (tab() === 'details') {
          @switch (editing()) {
            @case ('basics') {
              <div class="auth-card">
                <h2>✏️ Basics</h2>
                <app-about-you-form [initial]="p" submitLabel="Save changes" (saved)="onSaved($event)">
                  <button mat-stroked-button type="button" (click)="editing.set('none')">Cancel</button>
                </app-about-you-form>
              </div>
            }
            @case ('details') {
              <div class="auth-card">
                <app-details-form [initial]="p" submitLabel="Save changes" (saved)="onSaved($event)">
                  <button mat-stroked-button type="button" (click)="editing.set('none')">Cancel</button>
                </app-details-form>
              </div>
            }
            @default {
              <div class="cards">
                <div class="auth-card">
                  <div class="row"><h2>👤 Basics</h2><button mat-stroked-button type="button" (click)="edit('basics')">✏️ Edit</button></div>
                  <dl class="kv">
                    <dt>🙋 Profile created by / for</dt><dd>{{ createdFor() }}</dd>
                    <dt>🎈 Date of birth</dt><dd>{{ p.dateOfBirth ?? '—' }}</dd>
                    <dt>🕰️ Time of birth</dt><dd>{{ p.timeOfBirth ? time(p.timeOfBirth) : '—' }}</dd>
                    <dt>💍 Marital status</dt><dd>{{ marital() }}</dd>
                    <dt>🗣️ Mother tongue</dt><dd>{{ n(p.motherTongue) }}</dd>
                    <dt>📏 Height</dt><dd>{{ p.heightCm ? p.heightCm + ' cm' : '—' }}</dd>
                  </dl>
                  <p class="muted small">To change your date of birth, or a verified mobile number, <a routerLink="/support">raise a support request</a>.</p>
                </div>
                <div class="auth-card">
                  <div class="row"><h2>🪔 Tradition</h2><button mat-stroked-button type="button" (click)="edit('details')">✏️ Edit</button></div>
                  <dl class="kv">
                    <dt>🕉️ Religion</dt><dd>Hindu</dd>
                    <dt>🪔 Caste</dt><dd>{{ missing(p.caste) }}</dd>
                    <dt>Sub-caste</dt><dd>{{ n(p.subCaste) }}</dd>
                    <dt>🧬 Gothram</dt><dd>{{ p.gothram || 'Missing' }}</dd>
                    <dt>⭐ Star</dt><dd>{{ missing(p.star) }}</dd>
                    <dt>🌙 Rasi</dt><dd>{{ missing(p.rasi) }}</dd>
                  </dl>
                </div>
                <div class="auth-card">
                  <div class="row"><h2>💼 Career and places</h2><button mat-stroked-button type="button" (click)="edit('details')">✏️ Edit</button></div>
                  <dl class="kv">
                    <dt>🎓 Education</dt><dd>{{ n(p.education) }}</dd>
                    <dt>🏷️ Occupation type</dt><dd>{{ n(p.occupationType) }}</dd>
                    <dt>💼 Occupation</dt><dd>{{ n(p.occupation) }}</dd>
                    <dt>💰 Income</dt><dd>{{ p.annualIncomeLakh !== null && p.annualIncomeLakh !== undefined ? '₹ ' + p.annualIncomeLakh + ' LPA' : 'Not shared' }}</dd>
                    <dt>🏡 Native place</dt><dd>{{ place(p.nativeTown, p.nativeCity, p.nativeState) }}</dd>
                    <dt>🏢 Works in</dt><dd>{{ workPlace() }}</dd>
                    <dt>🍽️ Food</dt><dd>{{ n(p.diet) }}</dd>
                  </dl>
                </div>
                @if (p.visibleToOthers) { <app-share-link-card /> }
                <div class="auth-card">
                  <div class="row"><h2>🙂 About me</h2><button mat-stroked-button type="button" (click)="edit('details')">✏️ Edit</button></div>
                  <p>{{ p.about || 'Nothing yet. A few lines about you and your family help others get to know you.' }}</p>
                  <p class="muted small"><a routerLink="/account">Account and security</a> · change password or deactivate your profile.</p>
                </div>
              </div>
            }
          }
        } @else if (tab() === 'preferences') {
          <app-preferences-form />
        } @else {
          <app-photo-manager [profile]="p" [gender]="p.gender" (changed)="reload()" />
        }
      } @else if (!error()) {
        <p class="muted">Loading…</p>
      }
    </section>
  `,
  styles: `
    .page { max-width: 1100px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 46px); margin: 0 0 16px; }
    .title-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .title-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .banner { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 12px 16px; border-radius: 16px; margin-bottom: 16px; }
    .banner.warn { background: color-mix(in srgb, var(--brand-gold) 22%, transparent); }
    .banner.ok { background: color-mix(in srgb, var(--ok) 16%, transparent); color: var(--ok); }
    .meter .row { display: flex; justify-content: space-between; }
    .bar { height: 10px; border-radius: 99px; background: var(--mat-sys-surface-container-high); overflow: hidden; margin-top: 8px; }
    .bar i { display: block; height: 100%; border-radius: 99px; }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; border-bottom: 2px solid var(--mat-sys-outline-variant); margin: 8px 0 18px; }
    .tabs button { background: none; border: 0; padding: 10px 14px; font: inherit; font-weight: 600; color: var(--mat-sys-on-surface-variant); border-bottom: 3px solid transparent; margin-bottom: -2px; cursor: pointer; }
    .tabs button[aria-selected='true'] { color: var(--brand-accent); border-color: var(--brand-accent); }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; align-items: start; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  `,
})
export class MyProfile {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthStore);
  private readonly snack = inject(MatSnackBar);
  private readonly bio = inject(BiodataService);
  private readonly sharer = inject(ShareProfileService);
  private readonly links = inject(ShareLinkStore);

  protected readonly profile = signal<MyProfileResponse | null>(null);
  protected readonly error = signal('');
  protected readonly tab = signal<Tab>('details');
  protected readonly editing = signal<Editing>('none');

  protected readonly fullName = computed(() => [this.profile()?.firstName, this.profile()?.lastName].filter(Boolean).join(' '));
  protected readonly createdFor = computed(() => CREATED_FOR_OPTIONS.find((o) => o.value === this.profile()?.createdFor)?.label ?? '—');
  protected readonly marital = computed(() => MARITAL_OPTIONS.find((o) => o.value === this.profile()?.maritalStatus)?.label ?? '—');
  protected readonly workPlace = computed(() => {
    const p = this.profile();
    if (!p?.workCountry) return '—';
    if (p.workCityText) return `${p.workCityText}, ${p.workCountry.name}`;
    return this.place(p.workTown, p.workCity, p.workState);
  });

  constructor() {
    // Optional ?tab= query parameter, e.g. /me?tab=preferences from the Discover tip.
    const t = inject(ActivatedRoute).snapshot.queryParamMap.get('tab');
    if (t === 'details' || t === 'photos' || t === 'preferences') this.tab.set(t);
    void this.reload();
    this.links.load().catch(() => undefined); // preload so Share can open the phone's share sheet straight from the tap
  }

  protected async shareProfile(): Promise<void> {
    try {
      await this.sharer.share(await this.sharer.mine());
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 5000 });
    }
  }

  protected biodata(): void {
    this.bio.open(() => this.api.invoke(apiV1MeBiodataGet), 'my-biodata');
  }

  protected async reload(): Promise<void> {
    try {
      this.profile.set(await this.api.invoke(apiV1MeProfileGet));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected edit(what: Editing): void {
    this.tab.set('details');
    this.editing.set(what);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected async onSaved(p: MyProfileResponse): Promise<void> {
    this.profile.set(p);
    this.editing.set('none');
    await this.auth.reloadUser();
    this.snack.open(p.visibleToOthers ? '✅ Saved' : 'Saved. Some tradition details are still missing, so your profile stays hidden.', 'OK', { duration: 5000 });
  }

  protected n(ref: NamedRef | null | undefined): string {
    return ref?.name ?? '—';
  }

  protected missing(ref: NamedRef | null | undefined): string {
    return ref?.name ?? 'Missing';
  }

  protected place(town: NamedRef | null, city: NamedRef | null, state: NamedRef | null): string {
    return [town?.name, city?.name, state?.name].filter(Boolean).join(', ') || '—';
  }

  protected time(t: string): string {
    return formatTime(t);
  }

  protected meterColor(pct: number): string {
    return pct >= 85 ? 'var(--ok)' : pct >= 50 ? 'var(--brand-gold)' : 'var(--bad)';
  }
}
