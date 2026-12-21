// LatoVar portfolio page: the figure data (scripts/latovar-figures.py), the CSS-only specimen,
// and the font file sizes that the size chart and the colophon give.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';

const figures = JSON.parse(readFileSync(new URL('../src/data/latovar-figures.json', import.meta.url), 'utf8'));
const css = readFileSync(new URL('../src/styles/latovar.css', import.meta.url), 'utf8');
const fonts = new URL('../src/styles/fonts/', import.meta.url);
const fontKb = (names: string[]) => names.reduce((s, n) => s + statSync(new URL(n, fonts)).size, 0) / 1000;

test('the interpolation figure has the two masters and Regular, with one move for each point', () => {
  const { weights, moves } = figures.interpolation;
  assert.deepEqual(weights.map((w: { wght: number }) => w.wght), [100, 400, 900]);
  assert.ok(moves.length > 10);
  for (const m of moves) assert.equal(m.length, 4);
  for (const w of weights) assert.match(w.d, /^M/);
});

test('the hinting fix adds ink: the second pixel row has more ink than the first', () => {
  const [before, after] = figures.hinting.rows;
  assert.ok(after.ink > before.ink, `${before.ink} -> ${after.ink}`);
  for (const r of [before, after]) for (const p of r.paths) assert.ok(p.opacity > 0 && p.opacity <= 1);
});

test('the specimen stops at each named instance: one :has() rule for each weight from 100 to 900', () => {
  for (let w = 100; w <= 900; w += 100) assert.match(css, new RegExp(`input\\[value="${w}"\\]:checked\\) \\{ --wght: ${w}; --wn: ${w}; \\}`));
});

test('the specimen has no animation when the user prefers reduced motion', () => {
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.vs, \.vs-wave > span\[aria-hidden\] \{ animation: none; \}/);
});


test('the size chart gives the real size of the two LatoVar Lite files', () => {
  const page = readFileSync(new URL('../src/pages/portfolio/lato-var.astro', import.meta.url), 'utf8');
  const lite = Number(page.match(/LatoVar Lite, 2 files', value: ([\d.]+)/)?.[1]);
  assert.equal(lite, Number(fontKb(['latovar.woff2', 'latovar-italic.woff2']).toFixed(1)));
});

test('the colophon size range goes up to the largest self-hosted font file', () => {
  const colophon = readFileSync(new URL('../src/pages/colophon.astro', import.meta.url), 'utf8');
  const [, , hi] = colophon.match(/each file is about (\d+)–(\d+) KB/) ?? [];
  const sizes = readdirSync(fonts)
    .filter((n) => n.endsWith('.woff2'))
    .map((n) => fontKb([n]));
  assert.equal(Math.ceil(Math.max(...sizes)), Number(hi));
});

test('the specimen stops the SERF axis of Jesien at 0, 40, and 100, and only that axis', () => {
  for (const s of [0, 40, 100]) assert.match(css, new RegExp(`input\\[value="s${s}"\\]:checked\\) \\.vs-body \\{ --serf: ${s}; --sn: ${s}; \\}`));
  assert.match(css, /\[name="vs-s"\]:not\(\[value="anim"\]\):checked\) \.vs-body \{ animation: none; \}/);
  // A serif stop must not stop the weight: the weight rule matches the weight radios only.
  assert.match(css, /\.vs:has\(\[name="vs-w"\]:not\(\[value="anim"\]\):checked\), /);
  assert.doesNotMatch(css, /\.vs-opt:not\(\.vs-anim\) :checked/);
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.vs-body \{ animation: none; \}/);
});

test('the Jesien specimen font is a small WOFF2 file that latovar.css loads', () => {
  assert.match(css, /font-family: "Jesien";.*url\("fonts\/jesien-specimen\.woff2"\)/);
  const kb = fontKb(['jesien-specimen.woff2']);
  assert.ok(kb < 20, `${kb} KB`);
  const raw = readFileSync(new URL('jesien-specimen.woff2', fonts));
  assert.equal(raw.subarray(0, 4).toString('latin1'), 'wOF2');
});

test('the Jesien subset has each character that the specimen shows in Jesien', () => {
  const page = readFileSync(new URL('../src/pages/portfolio/lato-var.astro', import.meta.url), 'utf8');
  const script = readFileSync(new URL('../scripts/build-fonts.sh', import.meta.url), 'utf8');
  const word = page.match(/serif=\{\{ word: '([^']+)'/)?.[1] ?? '';
  const text = script.match(/subset "\$JESIEN\/[^"]+" jesien-specimen --no-hinting "([^"]+)"/)?.[1] ?? '';
  assert.ok(word && text, 'word and subset text found');
  for (const ch of `${word}Aa`) assert.ok(text.includes(ch), `${ch} is not in the subset text`);
});

test('the page preloads the italic file of the italic @font-face: the specimen starts at 100, so a late file shows a slanted upright word first', () => {
  const page = readFileSync(new URL('../src/pages/portfolio/lato-var.astro', import.meta.url), 'utf8');
  const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  const [, name, file] = page.match(/import (\w+) from '\.\.\/\.\.\/styles\/(fonts\/[\w-]+\.woff2)\?url'/) ?? [];
  assert.ok(name && file, 'the page imports a font URL');
  const link = page.match(/<link [^>]*slot="head"[^>]*>/)?.[0] ?? '';
  for (const attr of ['rel="preload"', `href={${name}}`, 'as="font"', 'crossorigin']) assert.ok(link.includes(attr), attr);
  assert.match(tokens, new RegExp(`@font-face \\{ font-family: "LatoVar"; font-style: italic;[^}]*url\\("${file}"\\)`));
});

test('the specimen words use integer weights: a fractional weight can draw a wrong cached instance in Chrome on macOS', () => {
  const rule = css.match(/\.vs-word \{[^}]*\}/)?.[0] ?? '';
  assert.match(rule, /font-weight: var\(--wn\);/);
  assert.match(css, /@property --wn \{ syntax: "<integer>";/);
  assert.match(css, /@keyframes vs-sweep \{ from \{ --wght: 100; --wn: 100; \} to \{ --wght: 900; --wn: 900; \} \}/);
});
