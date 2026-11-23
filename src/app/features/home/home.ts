import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Api } from '../../api/api';
import { apiV1PingGet$Json } from '../../api/fn/ping/api-v-1-ping-get-json';

type ApiState = { kind: 'checking' } | { kind: 'up'; at: string } | { kind: 'down' };

@Component({
  selector: 'app-home',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly api = inject(Api);

  protected readonly state = signal<ApiState>({ kind: 'checking' });

  constructor() {
    void this.check();
  }

  /** Calls the API through the generated client; proves the contract pipeline end to end. */
  protected async check(): Promise<void> {
    this.state.set({ kind: 'checking' });
    try {
      const res = await this.api.invoke(apiV1PingGet$Json);
      this.state.set({ kind: 'up', at: res.serverTime });
    } catch {
      this.state.set({ kind: 'down' });
    }
  }
}
