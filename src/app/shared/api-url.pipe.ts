import { Pipe, PipeTransform, inject } from '@angular/core';
import { RuntimeConfigService } from '../core/runtime-config';

/** Turns an API-relative URL (for example a signed photo link) into an absolute one. */
@Pipe({ name: 'apiUrl' })
export class ApiUrlPipe implements PipeTransform {
  private readonly config = inject(RuntimeConfigService);

  transform(url: string | null | undefined): string | null {
    return url ? this.config.apiBaseUrl + url : null;
  }
}
