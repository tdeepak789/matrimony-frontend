import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { apiV1BlocksUserIdPut } from '../../api/fn/social/api-v-1-blocks-user-id-put';
import { apiV1InterestsIdAcceptPost } from '../../api/fn/interests/api-v-1-interests-id-accept-post';
import { apiV1InterestsIdDeclinePost } from '../../api/fn/interests/api-v-1-interests-id-decline-post';
import { apiV1InterestsIdRevokePost } from '../../api/fn/interests/api-v-1-interests-id-revoke-post';
import { apiV1InterestsIdWithdrawPost } from '../../api/fn/interests/api-v-1-interests-id-withdraw-post';
import { apiV1InterestsPost } from '../../api/fn/interests/api-v-1-interests-post';
import { apiV1ReportsPost } from '../../api/fn/social/api-v-1-reports-post';
import { apiV1ShortlistUserIdDelete } from '../../api/fn/social/api-v-1-shortlist-user-id-delete';
import { apiV1ShortlistUserIdPut } from '../../api/fn/social/api-v-1-shortlist-user-id-put';
import { InterestInfo } from '../../api/models/interest-info';
import { InterestCountsStore } from '../../core/interest-counts.store';
import { errorMessage } from '../../core/problem';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/confirm-dialog';
import { ReportDialog, ReportDialogResult } from './report-dialog';

export type InterestAction = 'send' | 'withdraw' | 'accept' | 'decline' | 'revoke';

/**
 * Interest, shortlist, block and report actions with their confirmations and messages, shared by the
 * search cards, the profile page and the interests page. Methods return null when cancelled or failed.
 */
@Injectable({ providedIn: 'root' })
export class MemberActions {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly counts = inject(InterestCountsStore);

  async interest(action: InterestAction, name: string, userId: string, current: InterestInfo | null): Promise<InterestInfo | null> {
    const confirmations: Partial<Record<InterestAction, ConfirmDialogData>> = {
      withdraw: {
        title: 'Withdraw your interest?',
        message: `${name} will no longer see your interest. You can send it again later.`,
        confirmLabel: 'Withdraw',
      },
      decline: {
        title: `Decline the interest from ${name}?`,
        message: 'They will see that you declined. This cannot be undone.',
        confirmLabel: 'Decline',
      },
      revoke: {
        title: `End the connection with ${name}?`,
        message: 'Photos shared through this connection are hidden again, and the interest cannot be sent again.',
        confirmLabel: 'End connection',
      },
    };
    const confirmation = confirmations[action];
    if (confirmation && !(await this.confirm(confirmation))) return null;

    try {
      let result: InterestInfo;
      if (action === 'send') {
        result = await this.api.invoke(apiV1InterestsPost, { body: { toUserId: userId } });
      } else {
        const fn = {
          withdraw: apiV1InterestsIdWithdrawPost,
          accept: apiV1InterestsIdAcceptPost,
          decline: apiV1InterestsIdDeclinePost,
          revoke: apiV1InterestsIdRevokePost,
        }[action];
        result = await this.api.invoke(fn, { id: current!.id });
      }
      const done: Record<InterestAction, string> = {
        send: `✅ Interest sent to ${name}`,
        withdraw: 'Interest withdrawn',
        accept: `🎉 You and ${name} are now connected`,
        decline: 'Interest declined',
        revoke: 'Connection ended',
      };
      this.snack.open(done[action], 'OK', { duration: 4000 });
      void this.counts.refresh();
      return result;
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
      return null;
    }
  }

  /** Adds to or removes from the shortlist. Returns the new state, or null when it failed. */
  async shortlist(userId: string, add: boolean): Promise<boolean | null> {
    try {
      await this.api.invoke(add ? apiV1ShortlistUserIdPut : apiV1ShortlistUserIdDelete, { userId });
      this.snack.open(add ? '⭐ Added to your shortlist' : 'Removed from your shortlist', 'OK', { duration: 2500 });
      return add;
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
      return null;
    }
  }

  async block(userId: string, name: string): Promise<boolean> {
    const ok = await this.confirm({
      title: `Block ${name}?`,
      message: `You and ${name} will no longer see each other anywhere on Shubh Vivah. You can unblock from Account and security.`,
      confirmLabel: 'Block',
    });
    if (!ok) return false;
    try {
      await this.api.invoke(apiV1BlocksUserIdPut, { userId });
      this.snack.open(`${name} is blocked`, 'OK', { duration: 4000 });
      void this.counts.refresh();
      return true;
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
      return false;
    }
  }

  /** Opens the report dialog. `blocked` tells the caller to leave the profile. */
  async report(userId: string, name: string): Promise<{ sent: boolean; blocked: boolean }> {
    const result = await firstValueFrom(
      this.dialog.open<ReportDialog, { name: string }, ReportDialogResult>(ReportDialog, { data: { name } }).afterClosed(),
    );
    if (!result) return { sent: false, blocked: false };
    try {
      await this.api.invoke(apiV1ReportsPost, {
        body: { userId, reason: result.reason, details: result.details, alsoBlock: result.alsoBlock },
      });
      this.snack.open('Thank you. Our team will review your report.', 'OK', { duration: 5000 });
      if (result.alsoBlock) void this.counts.refresh();
      return { sent: true, blocked: result.alsoBlock };
    } catch (e) {
      this.snack.open(errorMessage(e), 'OK', { duration: 6000 });
      return { sent: false, blocked: false };
    }
  }

  private async confirm(data: ConfirmDialogData): Promise<boolean> {
    return !!(await firstValueFrom(this.dialog.open(ConfirmDialog, { data }).afterClosed()));
  }
}
