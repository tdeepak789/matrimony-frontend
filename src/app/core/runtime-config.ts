import { Injectable } from '@angular/core';

export interface RuntimeConfig {
  /** Base URL of the API, without a trailing slash. */
  apiBaseUrl: string;
}

/**
 * Settings loaded from /config.json at start-up, so one build can be deployed to
 * staging and production by swapping a file instead of rebuilding.
 */
@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private config: RuntimeConfig = { apiBaseUrl: '' };

  get apiBaseUrl(): string {
    return this.config.apiBaseUrl;
  }

  async load(): Promise<void> {
    const response = await fetch('/config.json', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Could not load /config.json (${response.status})`);
    }
    const loaded = (await response.json()) as RuntimeConfig;
    this.config = { ...loaded, apiBaseUrl: loaded.apiBaseUrl.replace(/\/+$/, '') };
  }
}
