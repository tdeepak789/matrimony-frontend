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

export type Meridiem = 'AM' | 'PM';

/** Time of birth as picked from three lists: hour 1-12, minute 0-59 and AM/PM. */
export interface TimeParts {
  hour: number | null;
  minute: number | null;
  meridiem: Meridiem | null;
}

/** Picked parts -> "HH:mm:00" (24-hour, as the API stores it), or null unless all three are chosen. */
export function toTime24({ hour, minute, meridiem }: TimeParts): string | null {
  if (hour === null || minute === null || meridiem === null) return null;
  const h = (hour % 12) + (meridiem === 'PM' ? 12 : 0);
  return `${pad(h)}:${pad(minute)}:00`;
}

/** "18:45:00" -> { hour: 6, minute: 45, meridiem: 'PM' } for filling the pickers. */
export function toTimeParts(value: string | null | undefined): TimeParts {
  if (!value) return { hour: null, minute: null, meridiem: null };
  const [h, m] = value.split(':').map(Number);
  return { hour: h % 12 || 12, minute: m, meridiem: h >= 12 ? 'PM' : 'AM' };
}

/** Optional time: either nothing is chosen or hour, minute and AM/PM all are. */
export function timePartsValidator(control: AbstractControl): ValidationErrors | null {
  const { hour, minute, meridiem } = control.value as TimeParts;
  const chosen = [hour, minute, meridiem].filter((x) => x !== null).length;
  return chosen === 0 || chosen === 3 ? null : { incomplete: true };
}

/** "18:45:00" -> "6:45 PM" for showing a saved time. */
export function formatTime(value: string | null | undefined): string {
  if (!value) return '';
  const [h, m] = value.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${pad(m)} ${suffix}`;
}
