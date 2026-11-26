import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Api } from '../../api/api';
import { apiV1AdminMetadataGet } from '../../api/fn/admin-metadata/api-v-1-admin-metadata-get';
import { apiV1AdminMetadataIdDelete } from '../../api/fn/admin-metadata/api-v-1-admin-metadata-id-delete';
import { apiV1AdminMetadataIdPut } from '../../api/fn/admin-metadata/api-v-1-admin-metadata-id-put';
import { apiV1AdminMetadataPost } from '../../api/fn/admin-metadata/api-v-1-admin-metadata-post';
import { AdminMetadataItem } from '../../api/models/admin-metadata-item';
import { MetadataCategory } from '../../api/models/metadata-category';
import { MetadataStore } from '../../core/metadata.store';
import { errorMessage } from '../../core/problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';

/**
 * Manages one list (optionally the values under one parent): search, add, rename, hide/show and delete.
 * The server enforces every rule (duplicates, in-use, has-children); this panel shows its answers.
 */
@Component({
  selector: 'app-list-panel',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel">
      <header>
        <h3>{{ title() }}</h3>
        <span class="count">{{ items().length }}</span>
      </header>

      <mat-form-field class="search" subscriptSizing="dynamic">
        <mat-icon matIconPrefix>search</mat-icon>
        <input matInput [ngModel]="search()" (ngModelChange)="onSearch($event)" placeholder="Search" [attr.aria-label]="'Search ' + title()" />
      </mat-form-field>

      <form class="add" (ngSubmit)="add()">
        <mat-form-field subscriptSizing="dynamic">
          <input matInput name="newName" [ngModel]="newName()" (ngModelChange)="newName.set($event)" [placeholder]="'Add ' + singular()" maxlength="80" />
        </mat-form-field>
        <button mat-flat-button type="submit" [disabled]="busy()">Add</button>
      </form>

      @if (error()) { <p class="error-banner" role="alert">{{ error() }}</p> }

      <ul class="rows" role="list">
        @for (item of items(); track item.id) {
          <li [class.selected]="item.id === selectedId()" [class.hidden-row]="!item.isActive">
            @if (editingId() === item.id) {
              <form class="edit" (ngSubmit)="saveEdit(item)">
                <input class="edit-input" name="editName" [ngModel]="editName()" (ngModelChange)="editName.set($event)" maxlength="80" aria-label="New name" />
                <button mat-icon-button type="submit" aria-label="Save" matTooltip="Save"><mat-icon>check</mat-icon></button>
                <button mat-icon-button type="button" (click)="editingId.set(null)" aria-label="Cancel" matTooltip="Cancel"><mat-icon>close</mat-icon></button>
              </form>
            } @else {
              <button class="name" type="button" (click)="pick(item)" [disabled]="!selectable()">
                {{ item.name }}
                @if (item.code) { <small>{{ item.code }}</small> }
                @if (!item.isActive) { <small class="tag">hidden</small> }
              </button>
              <span class="meta">
                @if (item.childCount) { <span matTooltip="Values under this one">{{ item.childCount }} ▸</span> }
                @if (item.usageCount) { <span matTooltip="Profiles using this value">{{ item.usageCount }} 👤</span> }
              </span>
              <span class="row-actions">
                <button mat-icon-button type="button" (click)="startEdit(item)" [attr.aria-label]="'Rename ' + item.name" matTooltip="Rename"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button type="button" (click)="toggleActive(item)"
                        [attr.aria-label]="(item.isActive ? 'Hide ' : 'Show ') + item.name"
                        [matTooltip]="item.isActive ? 'Hide from members' : 'Show to members'">
                  <mat-icon>{{ item.isActive ? 'visibility' : 'visibility_off' }}</mat-icon>
                </button>
                <button mat-icon-button type="button" (click)="remove(item)" [attr.aria-label]="'Delete ' + item.name" matTooltip="Delete"><mat-icon>delete</mat-icon></button>
              </span>
            }
          </li>
        } @empty {
          <li class="empty">{{ loading() ? 'Loading…' : 'Nothing here yet.' }}</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .panel { background: var(--mat-sys-surface-container-low); border: 1.5px solid var(--mat-sys-outline-variant); border-radius: 18px; padding: 14px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    header { display: flex; align-items: center; gap: 8px; }
    h3 { margin: 0; font-family: var(--font-display); font-size: 22px; color: var(--brand-accent); }
    .count { margin-left: auto; font-size: 12px; background: var(--mat-sys-surface-container-high); border-radius: 99px; padding: 2px 10px; }
    .search, .add mat-form-field { width: 100%; }
    .add { display: flex; gap: 8px; align-items: center; }
    .rows { list-style: none; margin: 0; padding: 0; max-height: 440px; overflow: auto; }
    li { display: flex; align-items: center; gap: 4px; border-radius: 10px; padding: 0 4px; min-height: 44px; }
    li:hover { background: var(--mat-sys-surface-container); }
    li.selected { background: var(--mat-sys-secondary-container); }
    li.hidden-row .name { opacity: .55; }
    .name { flex: 1; text-align: left; background: none; border: 0; font: inherit; color: inherit; padding: 8px 4px; cursor: pointer; min-width: 0; overflow-wrap: anywhere; }
    .name:disabled { cursor: default; }
    .name small { margin-left: 6px; color: var(--mat-sys-on-surface-variant); }
    .tag { border: 1px solid currentColor; border-radius: 6px; padding: 0 4px; }
    .meta { display: flex; gap: 8px; font-size: 12px; color: var(--mat-sys-on-surface-variant); white-space: nowrap; }
    .row-actions { display: flex; }
    .edit { display: flex; align-items: center; gap: 4px; flex: 1; }
    .edit-input { flex: 1; min-width: 0; padding: 8px 10px; border-radius: 8px; border: 1.5px solid var(--mat-sys-outline); background: var(--mat-sys-surface); color: inherit; font: inherit; }
    .empty { color: var(--mat-sys-on-surface-variant); justify-content: center; }
  `,
})
export class ListPanel {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly metadata = inject(MetadataStore);

  readonly category = input.required<MetadataCategory>();
  readonly parentId = input<string | null>(null);
  readonly title = input.required<string>();
  readonly singular = input('value');
  readonly selectable = input(false);
  readonly selectedId = input<string | null>(null);
  readonly selected = output<AdminMetadataItem>();

  protected readonly items = signal<AdminMetadataItem[]>([]);
  protected readonly search = signal('');
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly editingId = signal<string | null>(null);
  protected readonly newName = signal('');
  protected readonly editName = signal('');
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Reload whenever the list or its parent changes.
    effect(() => {
      this.category();
      this.parentId();
      untracked(() => {
        this.search.set('');
        this.editingId.set(null);
        this.error.set('');
        void this.load();
      });
    });
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.load(), 250);
  }

  protected pick(item: AdminMetadataItem): void {
    if (this.selectable()) this.selected.emit(item);
  }

  protected async add(): Promise<void> {
    const name = this.newName().trim();
    if (!name) return;
    await this.run(async () => {
      await this.api.invoke(apiV1AdminMetadataPost, {
        body: { category: this.category(), name, code: null, parentId: this.parentId() },
      });
      this.newName.set('');
      this.snack.open(`${name} added`, 'OK', { duration: 3000 });
    });
  }

  protected startEdit(item: AdminMetadataItem): void {
    this.editName.set(item.name);
    this.editingId.set(item.id);
  }

  protected async saveEdit(item: AdminMetadataItem): Promise<void> {
    const name = this.editName().trim();
    if (!name || name === item.name) {
      this.editingId.set(null);
      return;
    }
    await this.run(async () => {
      await this.update(item, { name });
      this.editingId.set(null);
      this.snack.open(`Renamed to ${name}. Profiles using it show the new name.`, 'OK', { duration: 4000 });
    });
  }

  protected async toggleActive(item: AdminMetadataItem): Promise<void> {
    await this.run(async () => {
      await this.update(item, { isActive: !item.isActive });
      this.snack.open(item.isActive ? `${item.name} is now hidden from members` : `${item.name} is visible again`, 'OK', { duration: 3000 });
    });
  }

  protected remove(item: AdminMetadataItem): void {
    this.dialog
      .open(ConfirmDialog, {
        data: {
          title: `Delete ${item.name}?`,
          message: 'This cannot be undone. If members use this value, the server will refuse and you can hide it instead.',
          confirmLabel: 'Delete',
        },
      })
      .afterClosed()
      .subscribe(async (ok) => {
        if (!ok) return;
        await this.run(async () => {
          await this.api.invoke(apiV1AdminMetadataIdDelete, { id: item.id });
          this.snack.open(`${item.name} deleted`, 'OK', { duration: 3000 });
        });
      });
  }

  private update(item: AdminMetadataItem, change: Partial<{ name: string; isActive: boolean }>) {
    return this.api.invoke(apiV1AdminMetadataIdPut, {
      id: item.id,
      body: {
        name: change.name ?? item.name,
        code: item.code,
        displayOrder: item.displayOrder,
        isActive: change.isActive ?? item.isActive,
      },
    });
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.items.set(
        await this.api.invoke(apiV1AdminMetadataGet, {
          category: this.category(),
          parentId: this.parentId() ?? undefined,
          search: this.search() || undefined,
        }),
      );
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Runs a change, shows the server's message on failure, and refreshes the list either way. */
  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      this.metadata.invalidate();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
      await this.load();
    }
  }
}
