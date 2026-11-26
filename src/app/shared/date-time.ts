import { AbstractControl, ValidationErrors } from '@angular/forms';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as yyyy-MM-dd (never goes through UTC, so the day cannot shift). */
export const toDateOnly = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Parses yyyy-MM-dd as a local date. */
export function fromDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Reads a typed time of birth. Accepts 12-hour ("6:45 am", "06.45 PM", "645pm") and 24-hour ("18:45")
 * forms and returns "HH:mm:00", or null when it cannot be understood.
 */
export function parseTime(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = text.trim().toLowerCase().replace(/\s+/g, '').match(/^(\d{1,2})(?:[:.]?(\d{2}))?(am|pm|a|p)?$/);
  if (!m) return null;
  let hours = Number(m[1]);
  const minutes = m[2] ? Number(m[2]) : 0;
  const meridiem = m[3]?.[0];
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'a' && hours === 12) hours = 0;
    if (meridiem === 'p' && hours !== 12) hours += 12;
  } else if (hours > 23) {
    return null;
  }
  return `${pad(hours)}:${pad(minutes)}:00`;
}

/** "18:45:00" -> "6:45 PM" for showing a saved time. */
export function formatTime(value: string | null | undefined): string {
  if (!value) return '';
  const [h, m] = value.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${pad(m)} ${suffix}`;
}

/** Validator for an optional typed time: empty is fine, anything else must parse. */
export function timeValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value as string | null;
  return !v || parseTime(v) ? null : { time: true };
}
