import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1MePreferencesGet } from '../../api/fn/discover/api-v-1-me-preferences-get';
import { apiV1MePreferencesPut } from '../../api/fn/discover/api-v-1-me-preferences-put';
import { PartnerCriteria } from '../../api/models/partner-criteria';
import { errorMessage } from '../../core/problem';
import { CriteriaEditor } from '../discover/criteria-editor';

/** "What I am looking for". Drives the match % shown on every profile. "Any" leaves a criterion out. */
@Component({
  selector: 'app-preferences-form',
  imports: [MatButtonModule, CriteriaEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-card">
      <h2>💞 Partner preferences</h2>
      <p class="muted small">
        Choose what matters to you. Every profile shows a match % based on these choices. Leave a row as <b>Any</b> if it does not matter;
        you can pick several values in one row. Preferences do not hide anyone from search.
      </p>
      @if (loaded()) {
        <app-criteria-editor [(value)]="value" />
        @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
        <div class="actions">
          <button mat-stroked-button type="button" (click)="value.set({})" [disabled]="busy()">Reset all to Any</button>
          <button mat-flat-button type="button" (click)="save()" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save preferences' }}</button>
        </div>
      } @else {
        <p class="muted">Loading…</p>
      }
    </div>
  `,
})
export class PreferencesForm {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);

  protected readonly value = signal<PartnerCriteria>({});
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.api.invoke(apiV1MePreferencesGet).then(
      (p) => {
        this.value.set(p);
        this.loaded.set(true);
      },
      (e) => {
        this.error.set(errorMessage(e));
        this.loaded.set(true);
      },
    );
  }

  protected async save(): Promise<void> {
    const v = this.value();
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.value.set(await this.api.invoke(apiV1MePreferencesPut, { body: v }));
      this.snack.open('✅ Preferences saved. Match % is updated everywhere.', 'OK', { duration: 4000 });
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
