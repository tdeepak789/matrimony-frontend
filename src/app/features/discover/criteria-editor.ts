import {
  ChangeDetectionStrategy,
  Component,
  Signal,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { PartnerCriteria } from '../../api/models/partner-criteria';
import { MetadataStore } from '../../core/metadata.store';
import { MARITAL_OPTIONS } from '../../shared/lookups';
import { FILTER_FIELD } from '../../shared/plan-labels';
import { PickOption } from '../../shared/meta-picker';

export type ListKey =
  | 'maritalStatuses'
  | 'motherTongueIds'
  | 'casteIds'
  | 'subCasteIds'
  | 'starIds'
  | 'rasiIds'
  | 'educationIds'
  | 'occupationTypeIds'
  | 'occupationIds'
  | 'dietIds'
  | 'workCountryIds'
  | 'nativeStateIds';
type NumKey =
  'ageMin' | 'ageMax' | 'heightMinCm' | 'heightMaxCm' | 'incomeMinLakh' | 'incomeMaxLakh';

interface ListRow {
  key: ListKey;
  emoji: string;
  label: string;
  options: Signal<PickOption[]>;
  hint?: Signal<string>;
}

interface RangeRow {
  emoji: string;
  label: string;
  min: NumKey;
  max: NumKey;
  unit: string;
  floor: number;
  ceil: number;
}

/**
 * Edits partner criteria as an accordion: each collapsed row shows its current value ("Any" when empty).
 * Used for the Discover filters and for saved partner preferences.
 */
@Component({
  selector: 'app-criteria-editor',
  imports: [
    MatButtonModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-accordion multi displayMode="flat">
      @for (r of ranges; track r.min) {
        <mat-expansion-panel [disabled]="isLocked(r.min)" [class.locked]="isLocked(r.min)">
          <mat-expansion-panel-header>
            <mat-panel-title>{{ r.emoji }} {{ r.label }}</mat-panel-title>
            @if (isLocked(r.min)) {
              <mat-panel-description class="lock" title="Upgrade your plan to use this filter">🔒 Upgrade</mat-panel-description>
            } @else {
              <mat-panel-description [class.set]="rangeSummary(r) !== 'Any'">{{ rangeSummary(r) }}</mat-panel-description>
            }
          </mat-expansion-panel-header>
          <ng-template matExpansionPanelContent>
            <div class="range">
              <mat-form-field subscriptSizing="fixed">
                <mat-label>From</mat-label>
                <input
                  matInput
                  type="number"
                  inputmode="numeric"
                  [min]="r.floor"
                  [max]="r.ceil"
                  [value]="value()[r.min] ?? ''"
                  (change)="setNum(r.min, $event, r)"
                />
                <span matTextSuffix>{{ r.unit }}</span>
              </mat-form-field>
              <mat-form-field subscriptSizing="fixed">
                <mat-label>To</mat-label>
                <input
                  matInput
                  type="number"
                  inputmode="numeric"
                  [min]="r.floor"
                  [max]="r.ceil"
                  [value]="value()[r.max] ?? ''"
                  (change)="setNum(r.max, $event, r)"
                />
                <span matTextSuffix>{{ r.unit }}</span>
              </mat-form-field>
            </div>
            <button mat-button type="button" (click)="clearRange(r)">Any</button>
          </ng-template>
        </mat-expansion-panel>
      }
      @for (r of lists; track r.key) {
        <mat-expansion-panel [disabled]="isLocked(r.key)" [class.locked]="isLocked(r.key)">
          <mat-expansion-panel-header>
            <mat-panel-title>{{ r.emoji }} {{ r.label }}</mat-panel-title>
            @if (isLocked(r.key)) {
              <mat-panel-description class="lock" title="Upgrade your plan to use this filter">🔒 Upgrade</mat-panel-description>
            } @else {
              <mat-panel-description [class.set]="list(r.key).length > 0">{{ listSummary(r) }}</mat-panel-description>
            }
          </mat-expansion-panel-header>
          <ng-template matExpansionPanelContent>
            <mat-form-field subscriptSizing="dynamic">
              <mat-label>{{ r.label }}</mat-label>
              <mat-select
                multiple
                [value]="list(r.key)"
                (selectionChange)="setList(r.key, $event.value)"
                [disabled]="r.options().length === 0"
              >
                @for (o of r.options(); track o.id) {
                  <mat-option [value]="o.id">{{ o.name }}</mat-option>
                }
              </mat-select>
              @if (r.hint?.(); as h) {
                <mat-hint>{{ h }}</mat-hint>
              }
            </mat-form-field>
            <button mat-button type="button" (click)="setList(r.key, [])">Any</button>
          </ng-template>
        </mat-expansion-panel>
      }
    </mat-accordion>
  `,
  styles: `
    :host {
      display: block;
    }
    mat-form-field {
      width: 100%;
    }
    .range {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    mat-panel-title {
      flex: 1 1 auto;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: block;
    }
    mat-panel-description {
      flex: 0 1 auto;
      min-width: 2.6em;
      max-width: 55%;
      margin-right: 8px;
      text-align: right;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      display: block;
    }
    mat-panel-description.lock {
      color: var(--mat-sys-on-surface-variant);
      font-size: 13px;
    }
    .locked mat-panel-title {
      opacity: 0.6;
    }
    mat-panel-description.set {
      color: var(--brand-accent);
      font-weight: 600;
    }
  `,
})
export class CriteriaEditor {
  private readonly metadata = inject(MetadataStore);

  readonly value = model.required<PartnerCriteria>();
  /** Which list rows to show; all by default. */
  readonly only = input<ListKey[] | null>(null);
  /** Plan-locked field keys. Rows that read them are disabled (the API rejects such filters too). */
  readonly lockedFields = input<string[]>([]);

  private readonly states = signal<PickOption[]>([]);
  private readonly bundle = this.metadata.bundle;

  protected readonly ranges: RangeRow[] = [
    { emoji: '🎂', label: 'Age', min: 'ageMin', max: 'ageMax', unit: 'yrs', floor: 18, ceil: 100 },
    {
      emoji: '📏',
      label: 'Height',
      min: 'heightMinCm',
      max: 'heightMaxCm',
      unit: 'cm',
      floor: 120,
      ceil: 230,
    },
    {
      emoji: '💰',
      label: 'Income',
      min: 'incomeMinLakh',
      max: 'incomeMaxLakh',
      unit: 'LPA',
      floor: 0,
      ceil: 10000,
    },
  ];

  private readonly allLists: ListRow[] = [
    {
      key: 'maritalStatuses',
      emoji: '💍',
      label: 'Marital status',
      options: signal(MARITAL_OPTIONS.map((m) => ({ id: m.value, name: m.label }))),
    },
    {
      key: 'motherTongueIds',
      emoji: '🗣️',
      label: 'Mother tongue',
      options: computed(() => this.bundle()?.motherTongues ?? []),
    },
    {
      key: 'casteIds',
      emoji: '🪔',
      label: 'Caste',
      options: computed(() => this.bundle()?.castes ?? []),
    },
    {
      key: 'subCasteIds',
      emoji: '🧬',
      label: 'Sub-caste',
      options: computed(() => {
        const chosen = new Set(this.list('casteIds'));
        return (this.bundle()?.castes ?? [])
          .filter((c) => chosen.has(c.id))
          .flatMap((c) => c.subCastes.map((s) => ({ id: s.id, name: `${s.name} (${c.name})` })));
      }),
      hint: computed(() => (this.list('casteIds').length === 0 ? 'Choose a caste first' : '')),
    },
    {
      key: 'starIds',
      emoji: '⭐',
      label: 'Star',
      options: computed(() => this.bundle()?.stars ?? []),
    },
    {
      key: 'rasiIds',
      emoji: '🌙',
      label: 'Rasi',
      options: computed(() => this.bundle()?.rasis ?? []),
    },
    {
      key: 'educationIds',
      emoji: '🎓',
      label: 'Education',
      options: computed(() => this.bundle()?.educations ?? []),
    },
    {
      key: 'occupationTypeIds',
      emoji: '🏷️',
      label: 'Occupation type',
      options: computed(() => this.bundle()?.occupationTypes ?? []),
    },
    {
      key: 'occupationIds',
      emoji: '💼',
      label: 'Occupation',
      options: computed(() => this.bundle()?.occupations ?? []),
    },
    {
      key: 'dietIds',
      emoji: '🍽️',
      label: 'Food habit',
      options: computed(() => this.bundle()?.diets ?? []),
    },
    {
      key: 'workCountryIds',
      emoji: '🏢',
      label: 'Works in (country)',
      options: computed(() => this.bundle()?.countries ?? []),
    },
    { key: 'nativeStateIds', emoji: '🏡', label: 'Native state', options: this.states },
  ];

  protected get lists(): ListRow[] {
    const only = this.only();
    return only ? this.allLists.filter((r) => only.includes(r.key)) : this.allLists;
  }

  constructor() {
    void this.metadata.load().then(async (b) => {
      const india = b.countries.find((c) => c.code === 'IN');
      if (india) this.states.set(await this.metadata.options('State', india.id));
    });
  }

  protected isLocked(rowKey: string): boolean {
    const field = FILTER_FIELD[rowKey];
    return !!field && this.lockedFields().includes(field);
  }

  protected list(key: ListKey): string[] {
    return (this.value()[key] as string[] | null | undefined) ?? [];
  }

  protected setList(key: ListKey, ids: string[]): void {
    const next: PartnerCriteria = { ...this.value(), [key]: ids };
    // Sub-castes only make sense under the chosen castes.
    if (key === 'casteIds') {
      const allowed = new Set(
        (this.bundle()?.castes ?? [])
          .filter((c) => ids.includes(c.id))
          .flatMap((c) => c.subCastes.map((s) => s.id)),
      );
      next.subCasteIds = (next.subCasteIds ?? []).filter((s) => allowed.has(s));
    }
    this.value.set(next);
  }

  protected setNum(key: NumKey, event: Event, r: RangeRow): void {
    const raw = (event.target as HTMLInputElement).value.trim();
    let n: number | null = raw === '' ? null : Math.round(Number(raw));
    if (n !== null && (Number.isNaN(n) || n < r.floor)) n = r.floor;
    if (n !== null && n > r.ceil) n = r.ceil;
    (event.target as HTMLInputElement).value = n === null ? '' : String(n);
    this.value.set({ ...this.value(), [key]: n });
  }

  protected clearRange(r: RangeRow): void {
    this.value.set({ ...this.value(), [r.min]: null, [r.max]: null });
  }

  protected listSummary(r: ListRow): string {
    const ids = this.list(r.key);
    if (ids.length === 0) return 'Any';
    const names = ids.map((id) => r.options().find((o) => o.id === id)?.name ?? '').filter(Boolean);
    return names.length > 2
      ? `${names.slice(0, 2).join(', ')} +${names.length - 2}`
      : names.join(', ') || `${ids.length} chosen`;
  }

  protected rangeSummary(r: RangeRow): string {
    const min = this.value()[r.min];
    const max = this.value()[r.max];
    if (min == null && max == null) return 'Any';
    if (min != null && max != null) return `${min} – ${max} ${r.unit}`;
    return min != null ? `${min}+ ${r.unit}` : `Up to ${max} ${r.unit}`;
  }
}
