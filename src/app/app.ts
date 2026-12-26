import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AuthStore } from './core/auth/auth.store';
import { InterestCountsStore } from './core/interest-counts.store';
import { StaffStore } from './core/staff.store';
import { SubscriptionStore } from './core/subscription.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly auth = inject(AuthStore);
  protected readonly counts = inject(InterestCountsStore);
  protected readonly subs = inject(SubscriptionStore);
  private readonly staffStore = inject(StaffStore);

  constructor() {
    // Keep the interests badge in step with who is signed in.
    effect(() => {
      const user = this.auth.user();
      if (user && !this.auth.isStaff() && user.profileBasicsCompleted) void this.counts.refresh();
      else this.counts.clear();
      // The plan belongs to whoever is signed in: reload it on every sign-in, forget it on sign-out.
      if (user && !this.auth.isStaff()) void this.subs.load(true);
      else this.subs.clear();
      if (user && this.auth.isStaff()) void this.staffStore.load(true);
      else this.staffStore.clear();
    });
  }

  protected signOut(): void {
    void this.auth.logout();
  }
}
