import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../api/api';
import { apiV1MeProfileDetailsPut } from '../../api/fn/me/api-v-1-me-profile-details-put';
import { MyProfileResponse } from '../../api/models/my-profile-response';
import { MetadataStore } from '../../core/metadata.store';
import { errorMessage } from '../../core/problem';
import { MetaPicker, PickOption } from '../../shared/meta-picker';

/**
 * Hindu tradition, career, native place, work place and about. Everything can be saved partially;
 * the profile becomes visible to others once caste, sub-caste, gothram, star and rasi are filled in.
 */
@Component({
  selector: 'app-details-form',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule, MetaPicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <h2 class="sec">🪔 Hindu tradition</h2>
      <p class="muted small">Religion: Hindu. These five details are needed before other members can see your profile.</p>
      <div class="form-grid">
        <mat-form-field>
          <mat-label>Caste</mat-label>
          <mat-select formControlName="casteId">
            @for (c of castes(); track c.id) { <mat-option [value]="c.id">{{ c.name }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Sub-caste</mat-label>
          <mat-select formControlName="subCasteId">
            @for (s of subCastes(); track s.id) { <mat-option [value]="s.id">{{ s.name }}</mat-option> }
          </mat-select>
          <mat-hint>{{ !form.controls.casteId.value ? 'Choose a caste first' : subCastes().length ? '' : 'No sub-castes for this caste' }}</mat-hint>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Gothram</mat-label>
          <input matInput formControlName="gothram" maxlength="60" />
        </mat-form-field>
        <app-meta-picker formControlName="starId" label="Star (nakshatram)" [options]="stars()" />
        <mat-form-field>
          <mat-label>Rasi</mat-label>
          <mat-select formControlName="rasiId">
            @for (r of rasis(); track r.id) { <mat-option [value]="r.id">{{ r.name }}</mat-option> }
          </mat-select>
        </mat-form-field>
      </div>

      <h2 class="sec">💼 Career</h2>
      <div class="form-grid">
        <app-meta-picker formControlName="educationId" label="Education" [options]="educations()" />
        <mat-form-field>
          <mat-label>Occupation type</mat-label>
          <mat-select formControlName="occupationTypeId">
            @for (o of occupationTypes(); track o.id) { <mat-option [value]="o.id">{{ o.name }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <app-meta-picker formControlName="occupationId" label="Occupation" [options]="occupations()" />
        <mat-form-field>
          <mat-label>Annual income (₹ lakh, optional)</mat-label>
          <input matInput type="number" inputmode="numeric" formControlName="annualIncomeLakh" min="0" />
          <mat-hint>Leave empty to show "not shared"</mat-hint>
          <mat-error>Enter a number from 0 to 10000</mat-error>
        </mat-form-field>
      </div>

      <h2 class="sec">🏡 Native place</h2>
      <div class="form-grid">
        <app-meta-picker formControlName="nativeStateId" label="State" [options]="states()" />
        <app-meta-picker formControlName="nativeCityId" label="City" [options]="nativeCities()" emptyText="Choose a state first" />
        <app-meta-picker formControlName="nativeTownId" label="Town (optional)" [options]="nativeTowns()" emptyText="Choose a city first" />
      </div>

      <h2 class="sec">🏢 Work place</h2>
      <mat-checkbox [checked]="sameAsNative()" (change)="setSameAsNative($event.checked)">Same as native place</mat-checkbox>
      <div class="form-grid">
        <mat-form-field>
          <mat-label>Country</mat-label>
          <mat-select formControlName="workCountryId">
            @for (c of countries(); track c.id) { <mat-option [value]="c.id">{{ c.name }}</mat-option> }
          </mat-select>
        </mat-form-field>
        @if (worksInIndia()) {
          <app-meta-picker formControlName="workStateId" label="State" [options]="states()" />
          <app-meta-picker formControlName="workCityId" label="City" [options]="workCities()" emptyText="Choose a state first" />
          <app-meta-picker formControlName="workTownId" label="Town (optional)" [options]="workTowns()" emptyText="Choose a city first" />
        } @else if (form.controls.workCountryId.value) {
          <mat-form-field>
            <mat-label>City</mat-label>
            <input matInput formControlName="workCityText" maxlength="80" />
          </mat-form-field>
        }
      </div>

      <h2 class="sec">🙂 About</h2>
      <div class="form-grid">
        <mat-form-field>
          <mat-label>Food habits</mat-label>
          <mat-select formControlName="dietId">
            @for (d of diets(); track d.id) { <mat-option [value]="d.id">{{ d.name }}</mat-option> }
          </mat-select>
        </mat-form-field>
      </div>
      <mat-form-field class="full">
        <mat-label>About me</mat-label>
        <textarea matInput formControlName="about" rows="4" maxlength="1000"></textarea>
        <mat-hint align="end">{{ form.controls.about.value?.length ?? 0 }}/1000</mat-hint>
      </mat-form-field>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
      <div class="actions">
        <ng-content />
        <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : submitLabel() }}</button>
      </div>
    </form>
  `,
  styles: `
    .sec { font-family: var(--font-display); font-size: 22px; color: var(--brand-accent); margin: 18px 0 6px; }
    .sec:first-child { margin-top: 0; }
    .full { width: 100%; }
    mat-checkbox { display: block; margin-bottom: 8px; }
  `,
})
export class DetailsForm {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(Api);
  private readonly metadata = inject(MetadataStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly initial = input<MyProfileResponse | null>(null);
  readonly submitLabel = input('Save');
  readonly saved = output<MyProfileResponse>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sameAsNative = signal(false);

  private readonly bundle = this.metadata.bundle;
  protected readonly castes = computed(() => this.bundle()?.castes ?? []);
  protected readonly stars = computed<PickOption[]>(() => this.bundle()?.stars ?? []);
  protected readonly rasis = computed(() => this.bundle()?.rasis ?? []);
  protected readonly educations = computed<PickOption[]>(() => this.bundle()?.educations ?? []);
  protected readonly occupationTypes = computed(() => this.bundle()?.occupationTypes ?? []);
  protected readonly occupations = computed<PickOption[]>(() => this.bundle()?.occupations ?? []);
  protected readonly diets = computed(() => this.bundle()?.diets ?? []);
  protected readonly countries = computed(() => this.bundle()?.countries ?? []);
  private readonly indiaId = computed(() => this.countries().find((c) => c.code === 'IN')?.id ?? null);

  protected readonly states = signal<PickOption[]>([]);
  protected readonly nativeCities = signal<PickOption[]>([]);
  protected readonly nativeTowns = signal<PickOption[]>([]);
  protected readonly workCities = signal<PickOption[]>([]);
  protected readonly workTowns = signal<PickOption[]>([]);
  private readonly casteId = signal<string | null>(null);
  private readonly workCountryId = signal<string | null>(null);

  protected readonly subCastes = computed(() => this.castes().find((c) => c.id === this.casteId())?.subCastes ?? []);
  protected readonly worksInIndia = computed(() => !!this.workCountryId() && this.workCountryId() === this.indiaId());

  protected readonly form = this.fb.group({
    casteId: this.fb.control<string | null>(null),
    subCasteId: this.fb.control<string | null>(null),
    gothram: this.fb.control<string | null>(null, Validators.maxLength(60)),
    starId: this.fb.control<string | null>(null),
    rasiId: this.fb.control<string | null>(null),
    educationId: this.fb.control<string | null>(null),
    occupationTypeId: this.fb.control<string | null>(null),
    occupationId: this.fb.control<string | null>(null),
    annualIncomeLakh: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(10000)]),
    nativeStateId: this.fb.control<string | null>(null),
    nativeCityId: this.fb.control<string | null>(null),
    nativeTownId: this.fb.control<string | null>(null),
    workCountryId: this.fb.control<string | null>(null),
    workStateId: this.fb.control<string | null>(null),
    workCityId: this.fb.control<string | null>(null),
    workTownId: this.fb.control<string | null>(null),
    workCityText: this.fb.control<string | null>(null, Validators.maxLength(80)),
    dietId: this.fb.control<string | null>(null),
    about: this.fb.control<string | null>(null, Validators.maxLength(1000)),
  });

  /** While a saved profile is being loaded into the form, dependent fields must not be cleared. */
  private patching = false;

  constructor() {
    void this.load();
    const c = this.form.controls;
    const on = <T>(ctrl: { valueChanges: import('rxjs').Observable<T> }, fn: (v: T) => void) =>
      ctrl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(fn);

    on(c.casteId, (v) => {
      this.casteId.set(v);
      if (!this.patching) c.subCasteId.setValue(null);
    });
    on(c.nativeStateId, (v) => {
      if (!this.patching) { c.nativeCityId.setValue(null); c.nativeTownId.setValue(null); }
      void this.loadCities(v, this.nativeCities);
      this.syncWork();
    });
    on(c.nativeCityId, (v) => {
      if (!this.patching) c.nativeTownId.setValue(null);
      void this.loadTowns(v, this.nativeTowns);
      this.syncWork();
    });
    on(c.nativeTownId, () => this.syncWork());
    on(c.workCountryId, (v) => {
      this.workCountryId.set(v);
      if (!this.patching && !this.sameAsNative()) { c.workStateId.setValue(null); c.workCityId.setValue(null); c.workTownId.setValue(null); }
    });
    on(c.workStateId, (v) => {
      if (!this.patching && !this.sameAsNative()) { c.workCityId.setValue(null); c.workTownId.setValue(null); }
      void this.loadCities(v, this.workCities);
    });
    on(c.workCityId, (v) => {
      if (!this.patching && !this.sameAsNative()) c.workTownId.setValue(null);
      void this.loadTowns(v, this.workTowns);
    });

    effect(() => {
      const p = this.initial();
      if (p) untracked(() => this.patch(p));
    });
  }

  protected setSameAsNative(on: boolean): void {
    this.sameAsNative.set(on);
    const c = this.form.controls;
    for (const k of ['workCountryId', 'workStateId', 'workCityId', 'workTownId'] as const) {
      if (on) c[k].disable({ emitEvent: false });
      else c[k].enable({ emitEvent: false });
    }
    this.syncWork();
  }

  /** Copies the native place into the work place while "Same as native place" is ticked. */
  private syncWork(): void {
    if (!this.sameAsNative()) return;
    const c = this.form.controls;
    c.workCountryId.setValue(this.indiaId());
    c.workStateId.setValue(c.nativeStateId.value);
    c.workCityId.setValue(c.nativeCityId.value);
    c.workTownId.setValue(c.nativeTownId.value);
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const v = this.form.getRawValue();
      const india = this.worksInIndia();
      const res = await this.api.invoke(apiV1MeProfileDetailsPut, {
        body: {
          ...v,
          workStateId: india ? v.workStateId : null,
          workCityId: india ? v.workCityId : null,
          workTownId: india ? v.workTownId : null,
          workCityText: india ? null : v.workCityText,
          annualIncomeLakh: v.annualIncomeLakh === null || (v.annualIncomeLakh as unknown) === '' ? null : Number(v.annualIncomeLakh),
        },
      });
      this.saved.emit(res);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      await this.metadata.load();
      const india = this.indiaId();
      if (india) this.states.set(await this.metadata.options('State', india));
    } catch {
      this.error.set('Could not load the lists. Please refresh the page.');
    }
  }

  private async loadCities(stateId: string | null, target: ReturnType<typeof signal<PickOption[]>>): Promise<void> {
    target.set(stateId ? await this.metadata.options('City', stateId) : []);
  }

  private async loadTowns(cityId: string | null, target: ReturnType<typeof signal<PickOption[]>>): Promise<void> {
    target.set(cityId ? await this.metadata.options('Town', cityId) : []);
  }

  private patch(p: MyProfileResponse): void {
    this.patching = true;
    this.form.patchValue({
      casteId: p.caste?.id ?? null,
      subCasteId: p.subCaste?.id ?? null,
      gothram: p.gothram,
      starId: p.star?.id ?? null,
      rasiId: p.rasi?.id ?? null,
      educationId: p.education?.id ?? null,
      occupationTypeId: p.occupationType?.id ?? null,
      occupationId: p.occupation?.id ?? null,
      annualIncomeLakh: p.annualIncomeLakh ?? null,
      nativeStateId: p.nativeState?.id ?? null,
      nativeCityId: p.nativeCity?.id ?? null,
      nativeTownId: p.nativeTown?.id ?? null,
      workCountryId: p.workCountry?.id ?? null,
      workStateId: p.workState?.id ?? null,
      workCityId: p.workCity?.id ?? null,
      workTownId: p.workTown?.id ?? null,
      workCityText: p.workCityText,
      dietId: p.diet?.id ?? null,
      about: p.about,
    });
    this.patching = false;
    const same = !!p.nativeCity && p.workState?.id === p.nativeState?.id && p.workCity?.id === p.nativeCity?.id
      && (p.workTown?.id ?? null) === (p.nativeTown?.id ?? null);
    if (same) this.setSameAsNative(true);
  }
}
