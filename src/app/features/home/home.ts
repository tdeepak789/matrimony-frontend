import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../../api/api';
import { apiV1PingGet } from '../../api/fn/ping/api-v-1-ping-get';
import { AuthStore } from '../../core/auth/auth.store';

type ApiState = { kind: 'checking' } | { kind: 'up'; at: string } | { kind: 'down' };

@Component({
  selector: 'app-home',
  imports: [MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly api = inject(Api);
  protected readonly auth = inject(AuthStore);

  protected readonly state = signal<ApiState>({ kind: 'checking' });

  constructor() {
    void this.check();
  }

  /** Calls the API through the generated client; shows whether the server is reachable. */
  private async check(): Promise<void> {
    try {
      const res = await this.api.invoke(apiV1PingGet);
      this.state.set({ kind: 'up', at: res.serverTime });
    } catch {
      this.state.set({ kind: 'down' });
    }
  }
}
