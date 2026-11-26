import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

export interface PickOption {
  id: string;
  name: string;
}

/**
 * Searchable dropdown for long lists (stars, occupations, cities...). Type to filter, then pick.
 * The form value is the option id; free text that does not match an option is never saved.
 */
@Component({
  selector: 'app-meta-picker',
  imports: [MatAutocompleteModule, MatFormFieldModule, MatIconModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MetaPicker), multi: true }],
  template: `
    <mat-form-field>
      <mat-label>{{ label() }}</mat-label>
      <input matInput [matAutocomplete]="auto" [value]="shownText()" (input)="onType($event)" (blur)="onBlur()"
             [disabled]="disabled()" [placeholder]="placeholder()" autocomplete="off" />
      @if (value() && !disabled()) {
        <button matIconSuffix type="button" class="clear" (click)="clear()" [attr.aria-label]="'Clear ' + label()">
          <mat-icon>close</mat-icon>
        </button>
      }
      <mat-autocomplete #auto="matAutocomplete" (optionSelected)="choose($event)" [hideSingleSelectionIndicator]="true">
        @for (o of filtered(); track o.id) {
          <mat-option [value]="o.id">{{ o.name }}</mat-option>
        } @empty {
          <mat-option disabled>{{ options().length ? 'No match' : emptyText() }}</mat-option>
        }
      </mat-autocomplete>
      @if (hint()) { <mat-hint>{{ hint() }}</mat-hint> }
    </mat-form-field>
  `,
  styles: `
    :host { display: block; }
    mat-form-field { width: 100%; }
    .clear { background: none; border: 0; color: inherit; cursor: pointer; padding: 0 8px; display: inline-flex; }
  `,
})
export class MetaPicker implements ControlValueAccessor {
  readonly options = input<PickOption[]>([]);
  readonly label = input.required<string>();
  readonly hint = input('');
  readonly placeholder = input('Type to search');
  readonly emptyText = input('Nothing to choose yet');

  protected readonly value = signal<string | null>(null);
  protected readonly disabled = signal(false);
  /** Text the member is typing; null when not typing (the chosen name is shown instead). */
  private readonly typing = signal<string | null>(null);

  protected readonly selectedName = computed(() => this.options().find((o) => o.id === this.value())?.name ?? '');
  protected readonly shownText = computed(() => this.typing() ?? this.selectedName());
  protected readonly filtered = computed(() => {
    const q = (this.typing() ?? '').trim().toLowerCase();
    const all = this.options();
    return q ? all.filter((o) => o.name.toLowerCase().includes(q)).slice(0, 100) : all.slice(0, 100);
  });

  private onChange: (v: string | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(v: string | null): void {
    this.value.set(v ?? null);
    this.typing.set(null);
  }
  registerOnChange(fn: (v: string | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  protected onType(e: Event): void {
    this.typing.set((e.target as HTMLInputElement).value);
  }

  protected choose(e: MatAutocompleteSelectedEvent): void {
    const id = e.option.value as string;
    this.typing.set(null);
    if (id !== this.value()) {
      this.value.set(id);
      this.onChange(id);
    }
  }

  protected clear(): void {
    this.typing.set(null);
    this.value.set(null);
    this.onChange(null);
  }

  /** Leaving the field with unmatched text puts back the chosen value instead of saving the text. */
  protected onBlur(): void {
    this.onTouched();
    setTimeout(() => this.typing.set(null), 150);
  }
}
