import { SALARY_PERIOD_SHORT, type SalaryPeriod } from './constants';

const DAY_MS = 86_400_000;

/** Today's date in the user's time zone, as 'YYYY-MM-DD'. */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Parses 'YYYY-MM-DD' as a local date (not UTC midnight). */
export function parseDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from today to the date (negative = past). */
export function daysFromToday(value: string): number {
  const today = parseDate(todayISO());
  return Math.round((parseDate(value).getTime() - today.getTime()) / DAY_MS);
}

export function formatDate(value: string | null | undefined, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!value) return '—';
  const date = value.length <= 10 ? parseDate(value) : new Date(value);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    ...opts,
  });
}

export const formatLongDate = (value: string | null | undefined) =>
  formatDate(value, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  return `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${d
    .toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    .toLowerCase()}`;
}

export const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).toLowerCase();

/** "Today", "Tomorrow", "in 3 days", "Yesterday", "4 days ago" */
export function relativeDay(value: string): string {
  const n = daysFromToday(value);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** "just now", "5 min ago", "3 h ago", "2 d ago", then a date */
export function timeAgo(value: string): string {
  const s = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)} d ago`;
  return formatDate(value);
}

/** Day number and short month for the round date badges ("26", "NOV"). */
export function dateParts(value: string) {
  const d = value.length <= 10 ? parseDate(value) : new Date(value);
  return { day: String(d.getDate()), month: d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase() };
}

const compact = (n: number) =>
  n >= 1000 ? `${(n / 1000).toLocaleString(undefined, { maximumFractionDigits: n % 1000 === 0 ? 0 : 1 })}k` : n.toLocaleString();

/** "165k–190k / yr", "40 / hr", "Up to 60k / yr" */
export function formatSalary(
  min: number | null | undefined,
  max: number | null | undefined,
  period: SalaryPeriod = 'Year',
): string {
  if (min == null && max == null) return '—';
  const per = ` / ${SALARY_PERIOD_SHORT[period] ?? 'yr'}`;
  if (min != null && max != null) return min === max ? `${compact(min)}${per}` : `${compact(min)}–${compact(max)}${per}`;
  if (min != null) return `From ${compact(min)}${per}`;
  return `Up to ${compact(max!)}${per}`;
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const firstName = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? '';

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Hostname for display ("orchard.dev") */
export function prettyUrl(url: string | null | undefined): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '');
  } catch {
    return url;
  }
}

/** Value for <input type="datetime-local"> from an ISO timestamp (local time). */
export function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const plural = (n: number, word: string, pluralWord = `${word}s`) => `${n} ${n === 1 ? word : pluralWord}`;
