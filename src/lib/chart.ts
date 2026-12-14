import { addDays, dayLabel, dayRange, spanWords } from './format.ts';

export interface ChartPoint {
  label: string;
  value: number;
  /** A shorter label to show below the column. A line break starts a new line. Screen readers and the tooltip get `label`. */
  tick?: string;
  /** A break in the series, for example a pause between periods: no value and no tooltip. */
  gap?: boolean;
  /** What a screen reader reads for a gap, for example "no commits from 2 to 7 Dec". Default: "gap". */
  srText?: string;
}

export interface ChartBar extends ChartPoint {
  /** value / largest value, 0..1 */
  ratio: number;
  /** The value as text, with a thousands separator. */
  text: string;
  /** The column always shows its value. */
  marked: boolean;
}

/** Scale the points to the largest value. Without `mark`, only the largest value is marked. A gap does not count. */
export function chartPoints(data: ChartPoint[], mark?: number[]): ChartBar[] {
  const value = (d: ChartPoint) => (d.gap ? 0 : d.value);
  const max = Math.max(0, ...data.map(value));
  const marked = new Set(mark ?? [data.findIndex((d) => !d.gap && d.value === max)]);
  return data.map((d, i) => ({
    ...d,
    ratio: max > 0 ? Number((value(d) / max).toFixed(4)) : 0,
    text: d.gap ? '' : d.value.toLocaleString('en-US'),
    marked: marked.has(i),
  }));
}

/** The unit for one value: unitFor(1, 'commits', 'commit') → "commit". Without `unitOne`, always `unit`. */
export function unitFor(value: number, unit: string, unitOne?: string): string {
  return value === 1 && unitOne ? unitOne : unit;
}

/** A day of work with an ISO date, or a gap: days without work between two day rows. */
export type WorkRow = { date: string; value: number } | { gap: true };
export interface WorkRun { from: string; to: string; total: number }
export interface WorkGap { after: string; length: string }

/** The day number, with the month below it at the start of a run or a month: "30", "1\nDec" */
function dayTick(date: string, prev?: WorkRow): string {
  const [dayOfMonth, month] = dayLabel(date).split(' ');
  const sameMonth = prev && 'date' in prev && prev.date.slice(0, 7) === date.slice(0, 7);
  return sameMonth ? dayOfMonth : `${dayOfMonth}\n${month}`;
}

/** Chart points, runs of work, and gaps from dated rows. A gap row ends a run and needs a day row on each side. */
export function workRuns(rows: readonly WorkRow[], unit: string): { points: ChartPoint[]; runs: WorkRun[]; gaps: WorkGap[] } {
  const runs: WorkRun[] = [];
  const gaps: WorkGap[] = [];
  const points = rows.map((row, i): ChartPoint => {
    if ('gap' in row) {
      const [before, after] = [rows[i - 1], rows[i + 1]];
      if (!before || !after || 'gap' in before || 'gap' in after) throw new Error(`workRuns: row ${i} is a gap without a day row on each side`);
      const [first, last] = [addDays(before.date, 1), addDays(after.date, -1)];
      if (first > last) throw new Error(`workRuns: row ${i} is a gap with no days in it`);
      gaps.push({ after: before.date, length: spanWords(before.date, after.date) });
      return { label: '…', value: 0, gap: true, srText: `gap: no ${unit} ${first === last ? 'on' : 'from'} ${dayRange(first, last)}` };
    }
    const run = runs.at(-1);
    if (!run || 'gap' in rows[i - 1]) runs.push({ from: row.date, to: row.date, total: row.value });
    else Object.assign(run, { to: row.date, total: run.total + row.value });
    return { label: dayLabel(row.date), tick: dayTick(row.date, rows[i - 1]), value: row.value };
  });
  return { points, runs, gaps };
}
