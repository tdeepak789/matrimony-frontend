import { Injectable, inject, signal } from '@angular/core';
import { Api } from '../api/api';
import { apiV1MeShareLinkDelete } from '../api/fn/my-subscription/api-v-1-me-share-link-delete';
import { apiV1MeShareLinkGet } from '../api/fn/my-subscription/api-v-1-me-share-link-get';
import { apiV1MeShareLinkPost } from '../api/fn/my-subscription/api-v-1-me-share-link-post';
import { ShareLinkResponse } from '../api/models/share-link-response';

/** The signed-in member's own profile share link, shared by the My profile header button and the share card. */
@Injectable({ providedIn: 'root' })
export class ShareLinkStore {
  private readonly api = inject(Api);

  readonly link = signal<ShareLinkResponse | null>(null);

  url(l: ShareLinkResponse): string {
    return `${location.origin}/p/${l.token}`;
  }

  /** Fetches the current link (always from the server, so a different member signing in never sees a stale one). */
  async load(): Promise<ShareLinkResponse | null> {
    const l = (await this.api.invoke(apiV1MeShareLinkGet)) ?? null;
    this.link.set(l);
    return l;
  }

  /** The existing link, or a new one if there is none. Never replaces a working link. */
  async ensure(): Promise<ShareLinkResponse> {
    return (await this.load()) ?? (await this.create());
  }

  /** Creates a new link; the previous one stops working. */
  async create(): Promise<ShareLinkResponse> {
    const l = await this.api.invoke(apiV1MeShareLinkPost);
    this.link.set(l);
    return l;
  }

  async revoke(): Promise<void> {
    await this.api.invoke(apiV1MeShareLinkDelete);
    this.link.set(null);
  }
}
