export interface ChartPoint {
  label: string;
  value: number;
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
