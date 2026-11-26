import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Api } from '../../api/api';
import { apiV1BlocksGet } from '../../api/fn/social/api-v-1-blocks-get';
import { apiV1BlocksUserIdDelete } from '../../api/fn/social/api-v-1-blocks-user-id-delete';
import { BlockedMember } from '../../api/models/blocked-member';
import { errorMessage } from '../../core/problem';

/** Members I blocked, with unblock. */
@Component({
  selector: 'app-blocked-members',
  imports: [DatePipe, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-card">
      <h2>🚫 Blocked members</h2>
      @if (list() === null) {
        <p class="muted">Loading…</p>
      } @else if (list()!.length === 0) {
        <p class="muted">You have not blocked anyone.</p>
      } @else {
        <ul>
          @for (b of list(); track b.userId) {
            <li>
              <span><b>{{ b.displayName }}</b> <span class="muted small">since {{ b.blockedAt | date: 'd MMM y' }}</span></span>
              <button mat-stroked-button type="button" (click)="unblock(b)">Unblock</button>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    ul { list-style: none; padding: 0; margin: 0; }
    li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--mat-sys-outline-variant); }
    li:last-child { border-bottom: 0; }
  `,
})
export class BlockedMembers {
  private readonly api = inject(Api);
  private readonly snack = inject(MatSnackBar);
  protected readonly list = signal<BlockedMember[] | null>(null);

  constructor() {
    this.api.invoke(apiV1BlocksGet).then(
      (l) => this.list.set(l),
      () => this.list.set([]),
    );
  }

  protected async unblock(b: BlockedMember): Promise<void> {
    try {
      await this.api.invoke(apiV1BlocksUserIdDelete, { userId: b.userId });
      this.list.update((l) => (l ?? []).filter((x) => x.userId !== b.userId));
      this.snack.open(`${b.displayName} is unblocked`, 'OK', { duration: 4000 });
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
    }
  }
}
