import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { InterestInfo } from '../../api/models/interest-info';
import { InterestAction, MemberActions } from './member-actions';

type View = 'send' | 'sent' | 'received' | 'connected' | 'declinedByThem' | 'declinedByMe' | 'ended';

/** The interest control for one member: send, see "sent" (green tick), accept/decline, connected, end. */
@Component({
  selector: 'app-interest-button',
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (view()) {
      @case ('send') {
        <button mat-flat-button type="button" (click)="act('send')" [disabled]="busy()">💌 Send interest</button>
      }
      @case ('sent') {
        <span class="state ok"><mat-icon>check_circle</mat-icon> Interest sent</span>
        @if (full()) { <button mat-button type="button" (click)="act('withdraw')" [disabled]="busy()">Withdraw</button> }
      }
      @case ('received') {
        <button mat-flat-button type="button" (click)="act('accept')" [disabled]="busy()">✅ Accept</button>
        <button mat-stroked-button type="button" (click)="act('decline')" [disabled]="busy()">Decline</button>
      }
      @case ('connected') {
        <span class="state ok"><mat-icon>handshake</mat-icon> Connected</span>
        @if (full()) { <button mat-button type="button" (click)="act('revoke')" [disabled]="busy()">End connection</button> }
      }
      @case ('declinedByThem') { <span class="state muted">Interest declined</span> }
      @case ('declinedByMe') { <span class="state muted">You declined</span> }
      @case ('ended') { <span class="state muted">Connection ended</span> }
    }
  `,
  styles: `
    :host { display: inline-flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .state { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; font-size: 14px; }
    .state mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .ok { color: var(--ok); }
  `,
})
export class InterestButton {
  private readonly actions = inject(MemberActions);

  readonly userId = input.required<string>();
  readonly name = input.required<string>();
  readonly interest = input<InterestInfo | null>(null);
  /** Show secondary actions (withdraw, end connection). Cards keep it compact. */
  readonly full = input(false);
  readonly changed = output<InterestInfo>();

  protected readonly busy = signal(false);
  protected readonly view = computed<View>(() => {
    const i = this.interest();
    if (!i) return 'send';
    const sent = i.direction === 'Sent';
    switch (i.status) {
      case 'Pending':
        return sent ? 'sent' : 'received';
      case 'Accepted':
        return 'connected';
      case 'Declined':
        return sent ? 'declinedByThem' : 'declinedByMe';
      case 'Revoked':
        return 'ended';
      default:
        return 'send'; // withdrawn: the sender may send again, and the receiver may send their own
    }
  });

  protected async act(action: InterestAction): Promise<void> {
    this.busy.set(true);
    try {
      const result = await this.actions.interest(action, this.name(), this.userId(), this.interest());
      if (result) this.changed.emit(result);
    } finally {
      this.busy.set(false);
    }
  }
}
