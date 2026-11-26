import { Injectable, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { apiV1MetadataGet } from '../api/fn/metadata/api-v-1-metadata-get';
import { apiV1MetadataOptionsGet } from '../api/fn/metadata/api-v-1-metadata-options-get';
import { MetadataBundle } from '../api/models/metadata-bundle';
import { MetadataCategory } from '../api/models/metadata-category';
import { MetadataItem } from '../api/models/metadata-item';

/**
 * Dropdown lists from the API. The short lists are loaded once per session; locations below
 * country level are fetched on demand because there are many of them.
 */
@Injectable({ providedIn: 'root' })
export class MetadataStore {
  private readonly api = inject(Api);
  private loading: Promise<MetadataBundle> | null = null;

  readonly bundle = signal<MetadataBundle | null>(null);

  /** Loads the short lists (once). Safe to call from every component that needs them. */
  load(): Promise<MetadataBundle> {
    this.loading ??= this.api.invoke(apiV1MetadataGet).then((b) => {
      this.bundle.set(b);
      return b;
    });
    this.loading.catch(() => (this.loading = null));
    return this.loading;
  }

  /** Forget the cached lists so the next load sees admin changes. */
  invalidate(): void {
    this.loading = null;
    this.bundle.set(null);
  }

  options(category: MetadataCategory, parentId?: string | null, search?: string): Promise<MetadataItem[]> {
    return this.api.invoke(apiV1MetadataOptionsGet, {
      category,
      parentId: parentId ?? undefined,
      search: search || undefined,
    });
  }
}
