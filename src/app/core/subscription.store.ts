import { Injectable, computed, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { apiV1MeSubscriptionGet } from '../api/fn/my-subscription/api-v-1-me-subscription-get';
import { MySubscriptionResponse } from '../api/models/my-subscription-response';

/**
 * The signed-in member's plan. The server enforces every rule; the app only uses this to disable locked
 * filters, show lock hints and hide switched-off features.
 */
@Injectable({ providedIn: 'root' })
export class SubscriptionStore {
  private readonly api = inject(Api);
  private loading: Promise<MySubscriptionResponse | null> | null = null;

  readonly current = signal<MySubscriptionResponse | null>(null);
  readonly lockedFields = computed(() => this.current()?.plan.lockedFields ?? []);

  hasFeature(key: string): boolean {
    return this.current()?.plan.features.includes(key) ?? false;
  }

  /** Loads once; pass force after a change (upgrade approved, request sent). */
  load(force = false): Promise<MySubscriptionResponse | null> {
    if (force) this.loading = null;
    this.loading ??= this.api.invoke(apiV1MeSubscriptionGet).then(
      (s) => {
        this.current.set(s);
        return s;
      },
      () => {
        this.loading = null;
        return null;
      },
    );
    return this.loading;
  }

  clear(): void {
    this.loading = null;
    this.current.set(null);
  }
}
