import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { InterestInfo } from '../../api/models/interest-info';
import { MemberCard as Card } from '../../api/models/member-card';
import { ApiUrlPipe } from '../../shared/api-url.pipe';
import { Silhouette } from '../../shared/silhouette';
import { InterestButton } from './interest-button';
import { MemberActions } from './member-actions';

/** One profile in a result list: photo (or placeholder), key facts, match %, shortlist star, interest button. */
@Component({
  selector: 'app-member-card',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatTooltipModule, ApiUrlPipe, Silhouette, InterestButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = card();
    <article class="card">
      <a class="photo" [routerLink]="['/profiles', c.userId]" [attr.aria-label]="'View ' + c.displayName">
        @if (c.photoUrl) {
          <img [src]="c.photoUrl | apiUrl" [alt]="c.displayName" loading="lazy" />
        } @else {
          <app-silhouette [gender]="c.gender" />
          @if (c.photoAccess === 'Hidden') {
            <span class="lock"><mat-icon>lock</mat-icon> Photos shared after interest</span>
          }
        }
        @if (c.matchPercent !== null) {
          <span class="match" [class.high]="c.matchPercent >= 75">{{ c.matchPercent }}% match</span>
        }
      </a>
      <button type="button" class="star" (click)="toggleStar()" [disabled]="starBusy()"
              [attr.aria-pressed]="c.shortlisted" [attr.aria-label]="c.shortlisted ? 'Remove from shortlist' : 'Add to shortlist'"
              [matTooltip]="c.shortlisted ? 'In your shortlist' : 'Add to shortlist'">
        <mat-icon>{{ c.shortlisted ? 'star' : 'star_border' }}</mat-icon>
      </button>

      <div class="body">
        <a class="name" [routerLink]="['/profiles', c.userId]">{{ c.displayName }}</a>
        <p class="facts">{{ c.age }} yrs{{ c.heightCm ? ' · ' + c.heightCm + ' cm' : '' }}{{ c.motherTongue ? ' · ' + c.motherTongue.name : '' }}</p>
        <p class="line">🪔 {{ c.caste?.name }}{{ c.subCaste ? ' · ' + c.subCaste.name : '' }}</p>
        <p class="line">⭐ {{ c.star?.name }} · 🌙 {{ c.rasi?.name }}</p>
        @if (c.education || c.occupation) {
          <p class="line">💼 {{ [c.education?.name, c.occupation?.name].filter(isText).join(' · ') }}</p>
        }
        @if (c.workPlace) {
          <p class="line">🏢 {{ c.workPlace }}</p>
        } @else if (c.lockedFields.includes('workPlace')) {
          <p class="line locked">🏢 🔒 Work place on higher plans</p>
        }
      </div>
      <div class="foot">
        <app-interest-button [userId]="c.userId" [name]="c.displayName" [interest]="c.interest" [full]="fullActions()" (changed)="onInterest($event)" />
      </div>
    </article>
  `,
  styles: `
    .card { position: relative; display: flex; flex-direction: column; height: 100%; border-radius: 20px; overflow: hidden;
      background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant);
      box-shadow: 0 6px 24px rgb(90 15 30 / 8%); }
    .photo { position: relative; display: block; aspect-ratio: 4 / 5; background: var(--mat-sys-surface-container); }
    .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .lock { position: absolute; left: 10px; right: 10px; bottom: 10px; display: flex; align-items: center; gap: 6px; justify-content: center;
      padding: 6px 10px; border-radius: 99px; font-size: 12px; font-weight: 600;
      background: rgb(0 0 0 / 55%); color: #fff; }
    .lock mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .match { position: absolute; top: 10px; left: 10px; padding: 4px 10px; border-radius: 99px; font-weight: 700; font-size: 13px;
      background: var(--brand-gold); color: #3a0d16; }
    .match.high { background: var(--ok); color: #fff; }
    .star { position: absolute; top: 8px; right: 8px; width: 40px; height: 40px; border-radius: 50%; border: 0; cursor: pointer;
      display: grid; place-items: center; background: rgb(255 255 255 / 85%); color: var(--brand-gold); }
    .star:disabled { opacity: 0.6; }
    .body { padding: 14px 16px 4px; flex: 1; }
    .name { font-family: var(--font-display); font-size: 24px; font-weight: 700; color: inherit; text-decoration: none; }
    .name:hover { color: var(--brand-accent); }
    .facts { margin: 2px 0 8px; color: var(--mat-sys-on-surface-variant); font-size: 14px; }
    .line { margin: 2px 0; font-size: 14px; }
    .line.locked { color: var(--mat-sys-on-surface-variant); }
    .foot { padding: 10px 16px 16px; }
  `,
})
export class MemberCard {
  private readonly actions = inject(MemberActions);

  readonly card = input.required<Card>();
  /** Show withdraw / end connection on the card (Interests page). */
  readonly fullActions = input(false);
  readonly cardChange = output<Card>();

  protected readonly starBusy = signal(false);
  protected readonly isText = (s: string | undefined): s is string => !!s;

  protected async toggleStar(): Promise<void> {
    const c = this.card();
    this.starBusy.set(true);
    const state = await this.actions.shortlist(c.userId, !c.shortlisted);
    this.starBusy.set(false);
    if (state !== null) this.cardChange.emit({ ...c, shortlisted: state });
  }

  protected onInterest(interest: InterestInfo): void {
    // Withdrawn interests behave like "no interest" (the button offers to send again).
    this.cardChange.emit({ ...this.card(), interest });
  }
}
