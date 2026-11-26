import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AuthStore } from './core/auth/auth.store';
import { InterestCountsStore } from './core/interest-counts.store';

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

  constructor() {
    // Keep the interests badge in step with who is signed in.
    effect(() => {
      const user = this.auth.user();
      if (user && !this.auth.isStaff() && user.profileBasicsCompleted) void this.counts.refresh();
      else this.counts.clear();
    });
  }

  protected signOut(): void {
    void this.auth.logout();
  }
}
