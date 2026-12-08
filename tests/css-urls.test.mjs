// The dev server does not add the base (/usqr) to a root-absolute url() in CSS, but the build does.
// Thus a url("/brand/x.svg") works on GitHub Pages and gives a 404 in `pnpm dev`. Use a relative url() to a file in src/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../src/styles/', import.meta.url);

test('the CSS sources have no root-absolute url()', () => {
  const found = readdirSync(dir).filter((f) => f.endsWith('.css')).flatMap((f) =>
    [...readFileSync(new URL(f, dir), 'utf8').matchAll(/url\(\s*["']?\/(?!\/)[^)]*\)/g)].map((m) => `${f}: ${m[0]}`));
  assert.deepEqual(found, []);
});
