import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../api/api';
import { apiV1MeProfileBasicsPut } from '../../api/fn/me/api-v-1-me-profile-basics-put';
import { MyProfileResponse } from '../../api/models/my-profile-response';
import { AuthStore } from '../../core/auth/auth.store';
import { MetadataStore } from '../../core/metadata.store';
import { errorMessage } from '../../core/problem';
import { fromDateOnly, timePartsValidator, toDateOnly, toTime24, toTimeParts } from '../../shared/date-time';
import { MARITAL_OPTIONS } from '../../shared/lookups';

/** "About you": name, gender, birth details and the basics. Used in the sign-up wizard and on My profile. */
@Component({
  selector: 'app-about-you-form',
  imports: [ReactiveFormsModule, MatButtonModule, MatDatepickerModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="form-grid">
        <mat-form-field>
          <mat-label>First name</mat-label>
          <input matInput formControlName="firstName" autocomplete="given-name" />
          <mat-error>Required</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Last name</mat-label>
          <input matInput formControlName="lastName" autocomplete="family-name" />
          <mat-error>Required</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Gender</mat-label>
          <mat-select formControlName="gender">
            <mat-option value="Female">Female</mat-option>
            <mat-option value="Male">Male</mat-option>
          </mat-select>
          <mat-error>Required</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Marital status</mat-label>
          <mat-select formControlName="maritalStatus">
            @for (o of marital; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
          </mat-select>
          <mat-error>Required</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Date of birth</mat-label>
          <input matInput [matDatepicker]="dob" formControlName="dateOfBirth" [min]="minDob" [max]="maxDob" />
          <mat-datepicker-toggle matIconSuffix [for]="dob" />
          <mat-datepicker #dob startView="multi-year" [startAt]="maxDob" />
          <mat-hint>{{ dobLocked() ? 'Locked. Raise a support request to change it.' : '18 or older. Others see your age, not this date.' }}</mat-hint>
          <mat-error>Choose a valid date. You must be at least 18.</mat-error>
        </mat-form-field>
        <fieldset class="tob" formGroupName="timeOfBirth">
          <legend>Time of birth (optional)</legend>
          <div class="tob-row">
            <mat-form-field>
              <mat-label>Hour</mat-label>
              <mat-select formControlName="hour">
                <mat-option [value]="null">—</mat-option>
                @for (h of hours; track h) { <mat-option [value]="h">{{ h }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Minute</mat-label>
              <mat-select formControlName="minute">
                <mat-option [value]="null">—</mat-option>
                @for (m of minutes; track m) { <mat-option [value]="m">{{ two(m) }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>AM / PM</mat-label>
              <mat-select formControlName="meridiem">
                <mat-option [value]="null">—</mat-option>
                <mat-option value="AM">AM</mat-option>
                <mat-option value="PM">PM</mat-option>
              </mat-select>
            </mat-form-field>
          </div>
          @if (form.controls.timeOfBirth.touched && form.controls.timeOfBirth.invalid) {
            <p class="tob-error" role="alert">Choose the hour, the minutes and AM or PM, or leave all three empty.</p>
          } @else {
            <p class="muted small">Pick the exact time in 12-hour format (hh:mm). Used for horoscope matching.</p>
          }
        </fieldset>

        <mat-form-field>
          <mat-label>Mother tongue</mat-label>
          <mat-select formControlName="motherTongueId">
            @for (l of tongues(); track l.id) { <mat-option [value]="l.id">{{ l.name }}</mat-option> }
          </mat-select>
          <mat-error>Required</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Height (cm)</mat-label>
          <input matInput type="number" inputmode="numeric" formControlName="heightCm" />
          <mat-error>Enter a height between 120 and 230 cm</mat-error>
        </mat-form-field>
      </div>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      <div class="actions">
        <ng-content />
        <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : submitLabel() }}</button>
      </div>
    </form>
  `,
  styles: `
    .tob { grid-column: 1 / -1; border: 0; margin: 0; padding: 0; min-width: 0; }
    .tob legend { padding: 0; margin-bottom: 6px; color: var(--mat-sys-on-surface-variant); }
    .tob-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .tob p { margin: 0; }
    .tob-error { color: var(--mat-sys-error); font-size: 12px; }
  `,
})
export class AboutYouForm {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(Api);
  private readonly store = inject(AuthStore);
  private readonly metadata = inject(MetadataStore);

  /** Existing profile to edit. Leave empty when creating. */
  readonly initial = input<MyProfileResponse | null>(null);
  readonly submitLabel = input('Save and continue');
  readonly saved = output<MyProfileResponse>();

  protected readonly marital = MARITAL_OPTIONS;
  protected readonly hours = Array.from({ length: 12 }, (_, i) => i + 1);
  protected readonly minutes = Array.from({ length: 60 }, (_, i) => i);
  protected readonly two = (n: number) => String(n).padStart(2, '0');
  protected readonly tongues = computed(() => this.metadata.bundle()?.motherTongues ?? []);
  protected readonly maxDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d; })();
  protected readonly minDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 100); return d; })();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly dobLocked = computed(() => !!this.initial()?.dateOfBirth);

  protected readonly form = this.fb.group({
    firstName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(60)]),
    lastName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(60)]),
    gender: this.fb.control<'Female' | 'Male' | null>(null, Validators.required),
    maritalStatus: this.fb.control<'NeverMarried' | 'Divorced' | 'Widowed' | null>(null, Validators.required),
    dateOfBirth: this.fb.control<Date | null>(null, Validators.required),
    timeOfBirth: this.fb.group(
      { hour: this.fb.control<number | null>(null), minute: this.fb.control<number | null>(null), meridiem: this.fb.control<'AM' | 'PM' | null>(null) },
      { validators: timePartsValidator },
    ),
    motherTongueId: this.fb.control<string | null>(null, Validators.required),
    heightCm: this.fb.control<number | null>(null, [Validators.required, Validators.min(120), Validators.max(230)]),
  });

  constructor() {
    void this.metadata.load().catch(() => this.error.set('Could not load the lists. Please refresh the page.'));
    effect(() => {
      const p = this.initial();
      if (!p) return;
      this.form.patchValue({
        firstName: p.firstName ?? '',
        lastName: p.lastName ?? '',
        gender: p.gender ?? null,
        maritalStatus: p.maritalStatus ?? null,
        dateOfBirth: fromDateOnly(p.dateOfBirth),
        timeOfBirth: toTimeParts(p.timeOfBirth),
        motherTongueId: p.motherTongue?.id ?? null,
        heightCm: p.heightCm ?? null,
      });
      if (p.dateOfBirth) this.form.controls.dateOfBirth.disable();
    });
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const v = this.form.getRawValue();
      const res = await this.api.invoke(apiV1MeProfileBasicsPut, {
        body: {
          firstName: v.firstName,
          lastName: v.lastName,
          gender: v.gender!,
          maritalStatus: v.maritalStatus!,
          dateOfBirth: toDateOnly(v.dateOfBirth!),
          timeOfBirth: toTime24(v.timeOfBirth),
          motherTongueId: v.motherTongueId!,
          heightCm: v.heightCm!,
        },
      });
      await this.store.reloadUser();
      this.saved.emit(res);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
