import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Admin console frame. More sections (directory, support, subscriptions, roles, audit) arrive in later slices. */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="admin">
      <p class="eyebrow">Site Admin console</p>
      <h1>Manage Shubh Vivah</h1>
      <nav class="tabs" aria-label="Admin sections">
        <a routerLink="lists" routerLinkActive="on" ariaCurrentWhenActive="page">🗂️ Lists</a>
        <a routerLink="plans" routerLinkActive="on" ariaCurrentWhenActive="page">💳 Plans</a>
        <a routerLink="members" routerLinkActive="on" ariaCurrentWhenActive="page">👥 Member plans</a>
        <a routerLink="upgrade-requests" routerLinkActive="on" ariaCurrentWhenActive="page">⬆️ Upgrade requests</a>
      </nav>
      <router-outlet />
    </section>
  `,
  styles: `
    .admin { max-width: 1240px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-family: var(--font-display); font-size: clamp(32px, 5vw, 44px); margin: 0 0 16px; }
    .tabs { display: flex; flex-wrap: wrap; gap: 6px; border-bottom: 2px solid var(--mat-sys-outline-variant); margin-bottom: 20px; }
    .tabs a { padding: 10px 16px; font-weight: 600; text-decoration: none; color: var(--mat-sys-on-surface-variant); border-bottom: 3px solid transparent; margin-bottom: -2px; }
    .tabs a.on { color: var(--brand-accent); border-color: var(--brand-accent); }
  `,
})
export class AdminShell {}
