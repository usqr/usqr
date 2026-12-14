import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, compareRoles, countLabel, dayLabel, dayRange, formatDate, formatMonth, isoDate, shortUrl, spanWords, withBase } from '../src/lib/format.ts';

test('formatDate uses day, short month, year in UTC', () => {
  assert.equal(formatDate(new Date('2027-01-05')), '5 Jan 2027');
});

test('isoDate gives YYYY-MM-DD', () => {
  assert.equal(isoDate(new Date('2026-12-01')), '2026-12-01');
});

test('formatMonth turns YYYY-MM into MM.YYYY', () => {
  assert.equal(formatMonth('2025-09'), '09.2025');
});

test('withBase joins without double or missing slashes', () => {
  assert.equal(withBase('/usqr/', '/blog/'), '/usqr/blog/');
  assert.equal(withBase('/usqr', 'blog/'), '/usqr/blog/');
  assert.equal(withBase('/', '/'), '/');
});

test('countLabel uses the plural for 0 and 2+', () => {
  assert.equal(countLabel(1, 'post'), '1 post');
  assert.equal(countLabel(2, 'post'), '2 posts');
});

test('compareRoles puts current roles first, then the newest end, then the newest start', () => {
  const roles = [
    { id: 'old', start: '2014-04', end: '2018-05' },
    { id: 'self', start: '2019-05' },
    { id: 'senior', start: '2025-09' },
    { id: 'mid', start: '2020-07', end: '2025-08' },
  ];
  assert.deepEqual(roles.sort(compareRoles).map((r) => r.id), ['senior', 'self', 'mid', 'old']);
});

test('shortUrl drops the protocol, www, and the trailing slash', () => {
  assert.equal(shortUrl('https://www.linkedin.com/in/lukasz-datkowski/'), 'linkedin.com/in/lukasz-datkowski');
  assert.equal(shortUrl('https://github.com/usqr'), 'github.com/usqr');
});

test('dayLabel gives the day and the short month', () => {
  assert.equal(dayLabel('2026-03-16'), '16 Mar');
  assert.equal(dayLabel('2026-09-01'), '1 Sep');
});

test('addDays moves across a month', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-01', -1), '2026-11-30');
});

test('dayRange writes the month once when the two days share it', () => {
  assert.equal(dayRange('2026-11-18', '2026-11-20'), '18 to 20 Nov');
  assert.equal(dayRange('2026-11-27', '2026-12-10'), '27 Nov to 10 Dec');
  assert.equal(dayRange('2026-03-16', '2026-03-16'), '16 Mar');
  assert.equal(dayRange('2025-01-01', '2026-01-05'), '1 Jan to 5 Jan');
});

test('spanWords gives weeks below four weeks and calendar months above', () => {
  assert.equal(spanWords('2026-11-20', '2026-11-27'), 'one week');
  assert.equal(spanWords('2026-11-01', '2026-11-15'), 'two weeks');
  assert.equal(spanWords('2026-03-18', '2026-11-18'), 'eight months');
  assert.equal(spanWords('2026-03-18', '2026-11-17'), 'seven months');
});

test('spanWords never gives zero: weeks below one month, days below one week', () => {
  assert.equal(spanWords('2026-11-01', '2026-11-29'), 'four weeks');
  assert.equal(spanWords('2026-01-31', '2026-02-28'), 'four weeks');
  assert.equal(spanWords('2026-11-01', '2026-11-02'), 'one day');
  assert.equal(spanWords('2026-11-01', '2026-11-04'), 'three days');
});
