import { HttpErrorResponse } from '@angular/common/http';

/** Shape of the API's RFC 9457 problem responses (plus our stable "code"). */
export interface Problem {
  title?: string;
  code?: string;
  status?: number;
  errors?: Record<string, string[]>;
  [key: string]: unknown;
}

export function problemOf(error: unknown): Problem {
  if (error instanceof HttpErrorResponse && error.error && typeof error.error === 'object') {
    return error.error as Problem;
  }
  return {};
}

/** Stable machine-readable code from the API, for example "otp_invalid" or "account_exists". */
export function errorCode(error: unknown): string | undefined {
  return problemOf(error).code;
}

/** A message safe to show to the user. */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Cannot reach the server. Please check your connection and try again.';
    const p = problemOf(error);
    const first = p.errors ? Object.values(p.errors)[0]?.[0] : undefined;
    if (first) return first;
    if (p.title) return p.title;
    if (error.status === 429) return 'Too many requests. Please wait a moment and try again.';
  }
  return 'Something went wrong. Please try again.';
}
