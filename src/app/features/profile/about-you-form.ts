import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { Api } from '../../api/api';
import { apiV1MeProfileBasicsPut } from '../../api/fn/me/api-v-1-me-profile-basics-put';
import { AuthStore } from '../../core/auth/auth.store';
import { errorMessage } from '../../core/problem';
import { MetadataStore } from '../../core/metadata.store';
import { MARITAL_OPTIONS } from '../../shared/lookups';

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar date as yyyy-MM-dd (never goes through UTC, so the day cannot shift). */
const toDateOnly = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTimeOnly = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

/** Step "About you": name, gender, birth details and the basics. Used in the sign-up wizard and on /complete-profile. */
@Component({
  selector: 'app-about-you-form',
  imports: [
    ReactiveFormsModule, MatButtonModule, MatDatepickerModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatTimepickerModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="form-grid">
        <mat-form-field appearance="outline">
          <mat-label>First name</mat-label>
          <input matInput formControlName="firstName" autocomplete="given-name" />
          <mat-error>Required</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Last name</mat-label>
          <input matInput formControlName="lastName" autocomplete="family-name" />
          <mat-error>Required</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Gender</mat-label>
          <mat-select formControlName="gender">
            <mat-option value="Female">Female</mat-option>
            <mat-option value="Male">Male</mat-option>
          </mat-select>
          <mat-error>Required</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Marital status</mat-label>
          <mat-select formControlName="maritalStatus">
            @for (o of marital; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
          </mat-select>
          <mat-error>Required</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Date of birth</mat-label>
          <input matInput [matDatepicker]="dob" formControlName="dateOfBirth" [min]="minDob" [max]="maxDob" />
          <mat-datepicker-toggle matIconSuffix [for]="dob" />
          <mat-datepicker #dob startView="multi-year" [startAt]="maxDob" />
          <mat-hint>You must be 18 or older. Others see your age, not your date of birth.</mat-hint>
          <mat-error>Choose a valid date. You must be at least 18.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Time of birth (optional)</mat-label>
          <input matInput [matTimepicker]="tob" formControlName="timeOfBirth" />
          <mat-timepicker-toggle matIconSuffix [for]="tob" />
          <mat-timepicker #tob />
          <mat-hint>Used for horoscope matching</mat-hint>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Mother tongue</mat-label>
          <mat-select formControlName="motherTongueId">
            @for (l of tongues(); track l.id) { <mat-option [value]="l.id">{{ l.name }}</mat-option> }
          </mat-select>
          <mat-error>Required</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Height (cm)</mat-label>
          <input matInput type="number" inputmode="numeric" formControlName="heightCm" />
          <mat-error>Enter a height between 120 and 230 cm</mat-error>
        </mat-form-field>
      </div>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : submitLabel() }}</button>
      </div>
    </form>
  `,
})
export class AboutYouForm {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(Api);
  private readonly store = inject(AuthStore);

  readonly saved = output<void>();
  protected readonly submitLabel = signal('Save and continue');

  protected readonly marital = MARITAL_OPTIONS;
  private readonly metadata = inject(MetadataStore);
  protected readonly tongues = computed(() => this.metadata.bundle()?.motherTongues ?? []);
  protected readonly maxDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 18); return d; })();
  protected readonly minDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 100); return d; })();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.metadata.load().catch(() => this.error.set('Could not load the lists. Please refresh the page.'));
  }

  protected readonly form = this.fb.group({
    firstName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(60)]),
    lastName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(60)]),
    gender: this.fb.control<'Female' | 'Male' | null>(null, Validators.required),
    maritalStatus: this.fb.control<'NeverMarried' | 'Divorced' | 'Widowed' | null>(null, Validators.required),
    dateOfBirth: this.fb.control<Date | null>(null, Validators.required),
    timeOfBirth: this.fb.control<Date | null>(null),
    motherTongueId: this.fb.control<string | null>(null, Validators.required),
    heightCm: this.fb.control<number | null>(null, [Validators.required, Validators.min(120), Validators.max(230)]),
  });

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const v = this.form.getRawValue();
      await this.api.invoke(apiV1MeProfileBasicsPut, {
        body: {
          firstName: v.firstName,
          lastName: v.lastName,
          gender: v.gender!,
          maritalStatus: v.maritalStatus!,
          dateOfBirth: toDateOnly(v.dateOfBirth!),
          timeOfBirth: v.timeOfBirth ? toTimeOnly(v.timeOfBirth) : null,
          motherTongueId: v.motherTongueId!,
          heightCm: v.heightCm!,
        },
      });
      await this.store.reloadUser();
      this.saved.emit();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
