import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AdminMetadataItem } from '../../api/models/admin-metadata-item';
import { MetadataCategory } from '../../api/models/metadata-category';
import { ListPanel } from './list-panel';

type Group = 'castes' | 'locations' | MetadataCategory;

const SIMPLE: { key: MetadataCategory; label: string; singular: string }[] = [
  { key: 'MotherTongue', label: 'Mother tongues', singular: 'language' },
  { key: 'Education', label: 'Education', singular: 'qualification' },
  { key: 'OccupationType', label: 'Occupation types', singular: 'type' },
  { key: 'Occupation', label: 'Occupations', singular: 'occupation' },
  { key: 'Diet', label: 'Food habits', singular: 'habit' },
  { key: 'Star', label: 'Stars (nakshatram)', singular: 'star' },
  { key: 'Rasi', label: 'Rasi', singular: 'rasi' },
];

/** Site Admin screen for every dropdown list. Hierarchical lists drill down left to right. */
@Component({
  selector: 'app-lists-page',
  imports: [ListPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="muted intro">
      These lists feed every dropdown in the app. Renaming updates profiles that use the value.
      A value that profiles use cannot be deleted. Hide it instead so new members cannot pick it.
      Religion is fixed to Hindu.
    </p>

    <div class="chips" role="tablist" aria-label="Lists">
      <button role="tab" [attr.aria-selected]="group() === 'castes'" (click)="choose('castes')">🪔 Castes</button>
      <button role="tab" [attr.aria-selected]="group() === 'locations'" (click)="choose('locations')">📍 Locations</button>
      @for (s of simple; track s.key) {
        <button role="tab" [attr.aria-selected]="group() === s.key" (click)="choose(s.key)">{{ s.label }}</button>
      }
    </div>

    @switch (group()) {
      @case ('castes') {
        <div class="panels two">
          <app-list-panel category="Caste" title="Castes" singular="caste" [selectable]="true"
                          [selectedId]="caste()?.id ?? null" (selected)="caste.set($event)" />
          @if (caste(); as c) {
            <app-list-panel category="SubCaste" [parentId]="c.id" [title]="'Sub-castes of ' + c.name" singular="sub-caste" />
          } @else {
            <p class="hint">Choose a caste to see and manage its sub-castes.</p>
          }
        </div>
      }
      @case ('locations') {
        <div class="panels four">
          <app-list-panel category="Country" title="Countries" singular="country" [selectable]="true"
                          [selectedId]="country()?.id ?? null" (selected)="pickCountry($event)" />
          @if (country(); as c) {
            <app-list-panel category="State" [parentId]="c.id" [title]="'States in ' + c.name" singular="state" [selectable]="true"
                            [selectedId]="state()?.id ?? null" (selected)="pickState($event)" />
          } @else { <p class="hint">Choose a country.</p> }
          @if (state(); as s) {
            <app-list-panel category="City" [parentId]="s.id" [title]="'Cities in ' + s.name" singular="city" [selectable]="true"
                            [selectedId]="city()?.id ?? null" (selected)="city.set($event)" />
          } @else if (country()) { <p class="hint">Choose a state.</p> }
          @if (city(); as ci) {
            <app-list-panel category="Town" [parentId]="ci.id" [title]="'Towns in ' + ci.name" singular="town" />
          } @else if (state()) { <p class="hint">Choose a city.</p> }
        </div>
      }
      @default {
        @for (s of simple; track s.key) {
          @if (group() === s.key) {
            <div class="panels one">
              <app-list-panel [category]="s.key" [title]="s.label" [singular]="s.singular" />
            </div>
          }
        }
      }
    }
  `,
  styles: `
    .intro { max-width: 72ch; margin: 0 0 16px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .chips button { border: 1.5px solid var(--mat-sys-outline-variant); background: var(--mat-sys-surface); color: inherit; border-radius: 999px; padding: 6px 14px; font: inherit; font-size: 14px; cursor: pointer; }
    .chips button[aria-selected='true'] { background: var(--mat-sys-primary); border-color: var(--mat-sys-primary); color: var(--mat-sys-on-primary); }
    .panels { display: grid; gap: 16px; align-items: start; }
    .panels.one { grid-template-columns: minmax(0, 560px); }
    .panels.two { grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
    .panels.four { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
    .hint { color: var(--mat-sys-on-surface-variant); border: 1.5px dashed var(--mat-sys-outline-variant); border-radius: 18px; padding: 24px; margin: 0; }
  `,
})
export class ListsPage {
  protected readonly simple = SIMPLE;
  protected readonly group = signal<Group>('castes');
  protected readonly caste = signal<AdminMetadataItem | null>(null);
  protected readonly country = signal<AdminMetadataItem | null>(null);
  protected readonly state = signal<AdminMetadataItem | null>(null);
  protected readonly city = signal<AdminMetadataItem | null>(null);

  protected choose(group: Group): void {
    this.group.set(group);
  }

  protected pickCountry(item: AdminMetadataItem): void {
    this.country.set(item);
    this.state.set(null);
    this.city.set(null);
  }

  protected pickState(item: AdminMetadataItem): void {
    this.state.set(item);
    this.city.set(null);
  }
}
