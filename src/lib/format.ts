// Pure helpers. No Astro imports, so node --test can load this file.

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** 2027-01-05 → "5 Jan 2027" */
export function formatDate(date: Date): string {
  return dateFormat.format(date);
}

/** 2027-01-05 → "2027-01-05" (for the datetime attribute) */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "2025-09" → "09.2025" */
export function formatMonth(month: string): string {
  const [year, mm] = month.split('-');
  return `${mm}.${year}`;
}

/** Joins the base path and a site path. withBase('/usqr/', '/blog/') → "/usqr/blog/" */
export function withBase(base: string, path: string): string {
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

/** Short link text for print. "https://www.linkedin.com/in/x/" → "linkedin.com/in/x" */
export function shortUrl(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

/** "1 post", "2 posts" */
export function countLabel(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

// Day helpers for ISO dates ("2026-11-20"), in UTC. Fixed month names, because Intl can write "Sept".
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const numberWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const word = (n: number, unit: string) => `${numberWords[n] ?? n} ${unit}${n === 1 ? '' : 's'}`;

/** "2026-03-16" → "16 Mar" */
export function dayLabel(iso: string): string {
  const d = day(iso);
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

/** addDays('2026-11-30', 1) → "2026-12-01" */
export function addDays(iso: string, n: number): string {
  return isoDate(new Date(day(iso).getTime() + n * 86_400_000));
}

/** "18 to 20 Nov", "27 Nov to 10 Dec", or one day: "16 Mar" */
export function dayRange(from: string, to: string): string {
  if (from === to) return dayLabel(from);
  const [a, b] = [day(from), day(to)];
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  const start = sameMonth ? String(a.getUTCDate()) : dayLabel(from);
  return `${start} to ${dayLabel(to)}`;
}

/** The time between two days in words: whole calendar months ("eight months"), else weeks ("one week"), else days. */
export function spanWords(from: string, to: string): string {
  const [a, b] = [day(from), day(to)];
  const n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
  if (n >= 1) return word(n, 'month');
  const days = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  return days >= 7 ? word(Math.round(days / 7), 'week') : word(days, 'day');
}

type Dated = { start: string; end?: string };

/** Current roles first, then the newest end; ties go to the newest start. */
export function compareRoles(a: Dated, b: Dated): number {
  const endA = a.end ?? '9999-99';
  const endB = b.end ?? '9999-99';
  if (endA !== endB) return endB.localeCompare(endA);
  return b.start.localeCompare(a.start);
}

/** Section number: 1 → "01" */
export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Numbers sections in list order. numberSections([{ id: 'a', title: 'A' }]).a → { id: 'a', title: 'A', num: '01' } */
export function numberSections<const T extends readonly { id: string; title: string }[]>(
  list: T,
): { [K in T[number]['id']]: { id: K; title: string; num: string } } {
  return Object.fromEntries(list.map((s, i) => [s.id, { id: s.id, title: s.title, num: pad2(i + 1) }])) as never;
}
