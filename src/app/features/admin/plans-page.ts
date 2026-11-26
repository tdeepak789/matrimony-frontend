import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1AdminPlansCatalogGet } from '../../api/fn/admin-subscriptions/api-v-1-admin-plans-catalog-get';
import { apiV1AdminPlansGet } from '../../api/fn/admin-subscriptions/api-v-1-admin-plans-get';
import { apiV1AdminPlansIdMakeDefaultPost } from '../../api/fn/admin-subscriptions/api-v-1-admin-plans-id-make-default-post';
import { apiV1AdminPlansIdPut } from '../../api/fn/admin-subscriptions/api-v-1-admin-plans-id-put';
import { PlanCatalog } from '../../api/models/plan-catalog';
import { PlanContactAccess } from '../../api/models/plan-contact-access';
import { PlanPhotoAccess } from '../../api/models/plan-photo-access';
import { PlanSummary } from '../../api/models/plan-summary';
import { errorMessage } from '../../core/problem';
import { CONTACT_ACCESS_LABELS, PHOTO_ACCESS_LABELS } from '../../shared/plan-labels';

interface Draft extends PlanSummary {
  dirty: boolean;
}

/**
 * The permission matrix: one column per plan. Field rows are "visible" checkboxes (unticked = locked for
 * that plan). Feature rows switch an option on or off (off = hidden from members).
 */
@Component({
  selector: 'app-plans-page',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }
    @if (catalog(); as cat) {
      <p class="muted small">
        Untick a field to lock it for that plan: members see 🔒 instead of the value, and filters on it are disabled.
        Features that are off are hidden completely. Changes apply within a few minutes.
      </p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Plan</th>
              @for (p of drafts(); track p.id; let i = $index) {
                <th scope="col">
                  <input class="name" [value]="p.name" (input)="patch(i, { name: val($event) })" aria-label="Plan name" maxlength="40" />
                  @if (p.isDefault) { <span class="tag ok">Default</span> }
                  @if (p.isHidden) { <span class="tag">Hidden</span> }
                </th>
              }
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Description</th>
              @for (p of drafts(); track p.id; let i = $index) {
                <td><textarea rows="3" maxlength="300" [value]="p.description ?? ''" (input)="patch(i, { description: val($event) })" aria-label="Description"></textarea></td>
              }
            </tr>
            <tr>
              <th scope="row">Hidden from members (VVIP)</th>
              @for (p of drafts(); track p.id; let i = $index) {
                <td><input type="checkbox" [checked]="p.isHidden" [disabled]="p.isDefault" (change)="patch(i, { isHidden: checked($event) })" aria-label="Hidden" /></td>
              }
            </tr>
            <tr>
              <th scope="row">Usual length (days)</th>
              @for (p of drafts(); track p.id; let i = $index) {
                <td>
                  @if (p.isDefault) { <span class="muted">Always</span> }
                  @else { <input type="number" min="1" max="3650" class="days" [value]="p.durationDays ?? ''" (change)="patch(i, { durationDays: num($event) })" aria-label="Days" /> }
                </td>
              }
            </tr>
            <tr>
              <th scope="row">📷 Photos</th>
              @for (p of drafts(); track p.id; let i = $index) {
                <td>
                  <select [value]="p.photoAccess" (change)="patch(i, { photoAccess: val($event) })" aria-label="Photos">
                    @for (o of photoOptions; track o) { <option [value]="o" [selected]="o === p.photoAccess">{{ photoLabels[o] }}</option> }
                  </select>
                </td>
              }
            </tr>
            <tr>
              <th scope="row">📱 Contact details</th>
              @for (p of drafts(); track p.id; let i = $index) {
                <td>
                  <select [value]="p.contactAccess" (change)="patch(i, { contactAccess: val($event) })" aria-label="Contact">
                    @for (o of contactOptions; track o) { <option [value]="o" [selected]="o === p.contactAccess">{{ contactLabels[o] }}</option> }
                  </select>
                </td>
              }
            </tr>
            <tr class="section"><th [attr.colspan]="drafts().length + 1">Profile fields (ticked = visible)</th></tr>
            @for (f of cat.fields; track f.key) {
              <tr>
                <th scope="row">{{ f.label }}</th>
                @for (p of drafts(); track p.id; let i = $index) {
                  <td>
                    <input type="checkbox" [checked]="!p.lockedFields.includes(f.key)" (change)="toggleField(i, f.key, checked($event))"
                           [attr.aria-label]="f.label + ' visible on ' + p.name" />
                  </td>
                }
              </tr>
            }
            <tr class="section"><th [attr.colspan]="drafts().length + 1">Features (off = hidden)</th></tr>
            @for (f of cat.features; track f.key) {
              <tr>
                <th scope="row">{{ f.label }}</th>
                @for (p of drafts(); track p.id; let i = $index) {
                  <td>
                    <input type="checkbox" [checked]="p.features.includes(f.key)" (change)="toggleFeature(i, f.key, checked($event))"
                           [attr.aria-label]="f.label + ' on ' + p.name" />
                  </td>
                }
              </tr>
            }
            <tr>
              <th scope="row"></th>
              @for (p of drafts(); track p.id; let i = $index) {
                <td class="buttons">
                  <button mat-flat-button type="button" (click)="save(i)" [disabled]="!p.dirty || busy()">Save</button>
                  @if (!p.isDefault) {
                    <button mat-button type="button" (click)="makeDefault(p)" [disabled]="p.isHidden || p.dirty || busy()">Make default</button>
                  }
                </td>
              }
            </tr>
          </tbody>
        </table>
      </div>
    } @else if (!error()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .table-wrap { overflow-x: auto; border-radius: 16px; border: 1.5px solid var(--mat-sys-outline-variant); background: var(--mat-sys-surface-container-low); }
    table { width: 100%; border-collapse: collapse; min-width: 640px; }
    th, td { padding: 8px 12px; border-bottom: 1px solid var(--mat-sys-outline-variant); text-align: center; vertical-align: middle; }
    th[scope='row'] { text-align: left; font-weight: 500; white-space: nowrap; }
    tr.section th { text-align: left; background: var(--mat-sys-surface-container); color: var(--brand-accent); font-weight: 700; }
    input.name { font: inherit; font-weight: 700; font-size: 18px; width: 120px; text-align: center; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 4px;
      background: transparent; color: inherit; }
    textarea, select, input.days { font: inherit; font-size: 13px; width: 100%; max-width: 220px; border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; padding: 4px 6px;
      background: transparent; color: inherit; }
    input.days { max-width: 90px; }
    input[type='checkbox'] { width: 18px; height: 18px; accent-color: var(--brand-accent); }
    .tag { display: inline-block; margin: 4px 2px 0; padding: 0 8px; border-radius: 99px; font-size: 12px; background: var(--mat-sys-surface-container-high); }
    .tag.ok { background: color-mix(in srgb, var(--ok) 18%, transparent); color: var(--ok); }
    .buttons { display: flex; flex-direction: column; gap: 4px; align-items: center; }
  `,
})
export class PlansPage {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);

  protected readonly catalog = signal<PlanCatalog | null>(null);
  protected readonly drafts = signal<Draft[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly photoLabels = PHOTO_ACCESS_LABELS;
  protected readonly contactLabels = CONTACT_ACCESS_LABELS;
  protected readonly photoOptions = Object.keys(PHOTO_ACCESS_LABELS) as PlanPhotoAccess[];
  protected readonly contactOptions = Object.keys(CONTACT_ACCESS_LABELS) as PlanContactAccess[];

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [catalog, plans] = await Promise.all([this.api.invoke(apiV1AdminPlansCatalogGet), this.api.invoke(apiV1AdminPlansGet)]);
      this.catalog.set(catalog);
      this.drafts.set(plans.map((p) => ({ ...p, dirty: false })));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected val(e: Event): never {
    return (e.target as HTMLInputElement).value as never;
  }

  protected checked(e: Event): boolean {
    return (e.target as HTMLInputElement).checked;
  }

  protected num(e: Event): number | null {
    const v = (e.target as HTMLInputElement).value.trim();
    return v === '' ? null : Math.max(1, Math.min(3650, Math.round(Number(v))));
  }

  protected patch(i: number, changes: Partial<PlanSummary>): void {
    this.drafts.update((list) => list.map((d, j) => (j === i ? { ...d, ...changes, dirty: true } : d)));
  }

  protected toggleField(i: number, key: string, visible: boolean): void {
    const locked = this.drafts()[i].lockedFields.filter((k) => k !== key);
    this.patch(i, { lockedFields: visible ? locked : [...locked, key] });
  }

  protected toggleFeature(i: number, key: string, on: boolean): void {
    const features = this.drafts()[i].features.filter((k) => k !== key);
    this.patch(i, { features: on ? [...features, key] : features });
  }

  protected async save(i: number): Promise<void> {
    const d = this.drafts()[i];
    if (d.name.trim().length < 2) {
      this.snack.open('A plan name needs at least 2 characters.', 'OK', { duration: 4000 });
      return;
    }
    this.busy.set(true);
    try {
      const saved = await this.api.invoke(apiV1AdminPlansIdPut, {
        id: d.id,
        body: {
          name: d.name,
          description: d.description,
          isHidden: d.isHidden,
          durationDays: d.isDefault ? null : d.durationDays,
          lockedFields: d.lockedFields,
          photoAccess: d.photoAccess,
          contactAccess: d.contactAccess,
          features: d.features,
        },
      });
      this.drafts.update((list) => list.map((x, j) => (j === i ? { ...saved, dirty: false } : x)));
      this.snack.open(`✅ ${saved.name} saved`, 'OK', { duration: 3000 });
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
    } finally {
      this.busy.set(false);
    }
  }

  protected async makeDefault(p: Draft): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.invoke(apiV1AdminPlansIdMakeDefaultPost, { id: p.id });
      this.snack.open(`${p.name} is now the default plan`, 'OK', { duration: 4000 });
      await this.load();
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
    } finally {
      this.busy.set(false);
    }
  }
}
