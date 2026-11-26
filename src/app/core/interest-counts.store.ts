import { Injectable, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { apiV1InterestsCountsGet } from '../api/fn/interests/api-v-1-interests-counts-get';
import { InterestCounts } from '../api/models/interest-counts';

/** Interest counts for the navigation badge. Refreshed after sign-in and after every interest action. */
@Injectable({ providedIn: 'root' })
export class InterestCountsStore {
  private readonly api = inject(Api);
  readonly counts = signal<InterestCounts | null>(null);

  async refresh(): Promise<void> {
    try {
      this.counts.set(await this.api.invoke(apiV1InterestsCountsGet));
    } catch {
      this.counts.set(null); // the badge is a convenience; never block the page on it
    }
  }

  clear(): void {
    this.counts.set(null);
  }
}
