// The dev server does not add the base (/usqr) to a root-absolute url() in CSS, but the build does.
// Thus a url("/brand/x.svg") works on GitHub Pages and gives a 404 in `pnpm dev`. Use a relative url() to a file in src/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const src = new URL('../src/', import.meta.url);
// The scan reads all .css files and all .astro files, because an .astro file can have a <style> block.
const files = readdirSync(src, { recursive: true }).filter((f) => /\.(css|astro)$/.test(f));
test('the CSS sources have no root-absolute url()', () => {
  assert.ok(files.length > 0);
  const found = files.flatMap((f) =>
    [...readFileSync(new URL(f, src), 'utf8').matchAll(/url\(\s*["']?\/(?!\/)[^)]*\)/g)].map((m) => `${f}: ${m[0]}`));
  assert.deepEqual(found, []);
});
