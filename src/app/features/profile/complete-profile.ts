import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AboutYouForm } from './about-you-form';

/** For members who verified their account but have not filled in their basics yet. */
@Component({
  selector: 'app-complete-profile',
  imports: [AboutYouForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="auth-page wide">
      <p class="eyebrow">Almost there</p>
      <h1>Tell us about you</h1>
      <div class="auth-card"><app-about-you-form (saved)="done()" /></div>
    </section>
  `,
})
export class CompleteProfile {
  private readonly router = inject(Router);
  protected done(): void {
    void this.router.navigateByUrl('/me');
  }
}
