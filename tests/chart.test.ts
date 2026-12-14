import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartPoints, unitFor, workRuns } from '../src/lib/chart.ts';

test('chartPoints scales each value to the largest value', () => {
  const p = chartPoints([{ label: 'a', value: 30 }, { label: 'b', value: 60 }, { label: 'c', value: 0 }]);
  assert.deepEqual(p.map((x) => x.ratio), [0.5, 1, 0]);
});

test('chartPoints marks the largest value when no mark is given', () => {
  const p = chartPoints([{ label: 'a', value: 1 }, { label: 'b', value: 9 }]);
  assert.deepEqual(p.map((x) => x.marked), [false, true]);
});

test('chartPoints marks the given indexes only', () => {
  const p = chartPoints([{ label: 'a', value: 1 }, { label: 'b', value: 9 }, { label: 'c', value: 2 }], [0, 2]);
  assert.deepEqual(p.map((x) => x.marked), [true, false, true]);
});

test('chartPoints writes values with a thousands separator', () => {
  assert.equal(chartPoints([{ label: 'a', value: 204272 }])[0].text, '204,272');
});

test('chartPoints gives ratio 0 when all values are 0', () => {
  assert.deepEqual(chartPoints([{ label: 'a', value: 0 }]).map((x) => x.ratio), [0]);
});

test('chartPoints gives a gap no value text', () => {
  const p = chartPoints([{ label: 'a', value: 3 }, { label: '…', value: 0, gap: true }]);
  assert.deepEqual(p.map((x) => x.text), ['3', '']);
});

test('chartPoints leaves a gap out of the scale and the default mark', () => {
  const p = chartPoints([{ label: 'a', value: 3 }, { label: '…', value: 9, gap: true }]);
  assert.deepEqual(p.map((x) => [x.ratio, x.marked]), [[1, true], [0, false]]);
});

test('unitFor uses the singular unit for the value 1 only', () => {
  assert.equal(unitFor(1, 'commits', 'commit'), 'commit');
  assert.equal(unitFor(2, 'commits', 'commit'), 'commits');
  assert.equal(unitFor(0, 'commits', 'commit'), 'commits');
});

test('unitFor keeps the unit when no singular unit is given', () => {
  assert.equal(unitFor(1, '%'), '%');
});

test('chartPoints keeps the screen-reader text of a gap', () => {
  const p = chartPoints([{ label: '…', value: 0, gap: true, srText: 'no commits from 2 to 7 Dec' }]);
  assert.equal(p[0].srText, 'no commits from 2 to 7 Dec');
});

test('workRuns splits the rows into runs at each gap, and a zero day does not end a run', () => {
  const { points, runs, gaps } = workRuns([
    { date: '2026-11-18', value: 1 },
    { date: '2026-11-19', value: 0 },
    { date: '2026-11-20', value: 3 },
    { gap: true },
    { date: '2026-11-27', value: 8 },
  ], 'commits');
  assert.deepEqual(runs, [{ from: '2026-11-18', to: '2026-11-20', total: 4 }, { from: '2026-11-27', to: '2026-11-27', total: 8 }]);
  assert.deepEqual(gaps, [{ after: '2026-11-20', length: 'one week' }]);
  assert.deepEqual(points.map((p) => p.label), ['18 Nov', '19 Nov', '20 Nov', '…', '27 Nov']);
  assert.equal(points[3].srText, 'gap: no commits from 21 to 26 Nov');
});

test('workRuns shows the month in a tick only at the start of a run or a month', () => {
  const { points } = workRuns([
    { date: '2026-11-20', value: 1 },
    { gap: true },
    { date: '2026-11-29', value: 1 },
    { date: '2026-11-30', value: 1 },
    { date: '2026-12-01', value: 1 },
    { date: '2026-12-02', value: 1 },
  ], 'commits');
  assert.deepEqual(points.map((p) => p.tick), ['20\nNov', undefined, '29\nNov', '30', '1\nDec', '2']);
});

test('workRuns stops when a gap has no day row on one side', () => {
  const day = { date: '2026-11-18', value: 1 };
  assert.throws(() => workRuns([{ gap: true }, day], 'commits'), /day row on each side/);
  assert.throws(() => workRuns([day, { gap: true }], 'commits'), /day row on each side/);
  assert.throws(() => workRuns([day, { gap: true }, { gap: true }, day], 'commits'), /day row on each side/);
});

test('workRuns stops when a gap has no days in it', () => {
  const gap = (from: string, to: string) => () => workRuns([{ date: from, value: 1 }, { gap: true }, { date: to, value: 1 }], 'commits');
  assert.throws(gap('2026-11-20', '2026-11-21'), /no days in it/);
  assert.throws(gap('2026-11-27', '2026-11-20'), /no days in it/);
  assert.equal(gap('2026-11-20', '2026-11-22')().points[1].srText, 'gap: no commits on 21 Nov');
});

test('every portfolio project has a page', async () => {
  const { projects } = await import('../src/data/portfolio.ts');
  const { existsSync } = await import('node:fs');
  for (const p of projects) {
    const page = (path: string) => existsSync(new URL(`../src/pages/portfolio/${path}`, import.meta.url));
    assert.ok(page(`${p.id}.astro`) || page(`${p.id}/index.astro`), p.id);
  }
});
