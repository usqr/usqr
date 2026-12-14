import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describeComponent, parseBlocks, groupRows, parseProps, resolveValue, routeOf, tokenKind, tokenRows, blockTokens, usedIn } from '../src/lib/ds.ts';
import { blockGroups, cssFiles } from '../src/data/ds.ts';
import { numberSections, pad2 } from '../src/lib/format.ts';

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('parseBlocks reads groups from comment lines and notes from trailing comments', () => {
  const css = ':root {\n  /* Brand */\n  --a: #fff;  /* white */\n  --b: 1px; --c: 2px;\n}\n.x { color: red; }';
  assert.deepEqual(parseBlocks(css), [{
    selector: ':root',
    media: undefined,
    tokens: [
      { name: 'a', value: '#fff', note: 'white', group: 'Brand' },
      { name: 'b', value: '1px', note: undefined, group: 'Brand' },
      { name: 'c', value: '2px', note: undefined, group: 'Brand' },
    ],
  }]);
});

test('tokens.css: each light token has a value, and each dark token also exists in light', () => {
  const css = read('styles/tokens.css');
  const blocks = parseBlocks(css);
  const light = blockTokens(blocks, ':root');
  const dark = blockTokens(blocks, ':root[data-theme="dark"]');
  assert.ok(light.length > 50, `${light.length} light tokens`);
  assert.ok(dark.length > 5);
  const names = new Set(light.map((t) => t.name));
  for (const t of dark) assert.ok(names.has(t.name), t.name);
  assert.equal(light.find((t) => t.name === 'usqr-gold')?.group, 'Brand palette (brandbook p2)');
  assert.deepEqual(blockTokens(parseBlocks(':root { --a: 1; }\n:root { --b: 2; }'), ':root', 'b'), [{ name: 'b', value: '2', note: undefined, group: undefined }]);
});

test('tokenKind sorts tokens by what they control', () => {
  const kinds = Object.fromEntries([
    ['usqr-gold', '#ffa400'], ['accent', 'var(--usqr-gold)'], ['pattern-line', 'rgba(0, 0, 0, 0.1)'], ['space-4', '1rem'],
    ['text-md', '1.125rem'], ['s3', 'calc(1px)'], ['font-sans', '"LatoVar"'], ['w-serif', '485'], ['radius-sm', '4px'],
    ['elev-raised', '0 1px 2px red'], ['focus-ring', '0 0 0 3px var(--usqr-sky)'], ['motion-fast', '120ms'], ['measure', '68ch'],
  ].map(([name, value]) => [name, tokenKind({ name, value })]));
  assert.deepEqual(kinds, {
    'usqr-gold': 'color', accent: 'color', 'pattern-line': 'color', 'space-4': 'space', 'text-md': 'size', s3: 'size',
    'font-sans': 'font', 'w-serif': 'weight', 'radius-sm': 'radius', 'elev-raised': 'shadow', 'focus-ring': 'shadow',
    'motion-fast': 'motion', measure: 'other',
  });
});

test('parseProps reads names, types, optional marks, and doc comments, also nested types', () => {
  const src = `interface Props {\n  /** The items. */\n  items: readonly { label: string; href?: string }[];\n  kind?: 'a' | 'b';\n}`;
  assert.deepEqual(parseProps(src), [
    { name: 'items', type: 'readonly { label: string; href?: string }[]', optional: false, doc: 'The items.' },
    { name: 'kind', type: "'a' | 'b'", optional: true, doc: undefined },
  ]);
  assert.deepEqual(parseProps('interface Props { a: string; b?: number }').map((p) => p.name), ['a', 'b']);
  assert.deepEqual(parseProps('const x = 1;'), []);
});

test('describeComponent reads the lead comment and the slots', () => {
  const src = '---\n// Line one.\n// Line two.\nimport X from "x";\ninterface Props { a: string }\n---\n<div><slot name="meta" /><slot /><slot name="meta" /></div>';
  assert.deepEqual(describeComponent('Demo', src), {
    name: 'Demo', description: 'Line one. Line two.', props: [{ name: 'a', type: 'string', optional: false, doc: undefined }], slots: ['meta', 'default'],
  });
});

test('each component has a lead comment that describes it', () => {
  const dir = new URL('../src/components/', import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.astro'))) {
    const doc = describeComponent(file, readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(doc.description.length > 20, `${file}: no lead comment`);
  }
});

test('routeOf and usedIn find the pages that use a component', () => {
  assert.equal(routeOf('/src/pages/index.astro'), '/');
  assert.equal(routeOf('/src/pages/portfolio/brandbook/index.astro'), '/portfolio/brandbook/');
  assert.equal(routeOf('/src/pages/blog/[slug].astro'), '/blog/[slug]/');
  assert.equal(routeOf('/src/pages/404.astro'), '/404.html');
  assert.equal(routeOf('/src/components/PostList.astro'), 'components/PostList.astro');
  const files = { b: '<Row id="x">', a: '<Rows>\n<Row>', c: '<RowWhen />' };
  assert.deepEqual(usedIn('Row', files), ['a', 'b']);
});

test('each listed block exists in its CSS file', () => {
  for (const { blocks } of blockGroups) {
    for (const { selector, file } of blocks) {
      const css = read(`styles/${file}`);
      assert.match(css, new RegExp(`${selector.replace('.', '\\.')}(?![\\w-])`), `${selector} in ${file}`);
    }
  }
});

test('pad2 and numberSections number sections in list order', () => {
  assert.equal(pad2(3), '03');
  assert.equal(pad2(12), '12');
  const s = numberSections([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] as const);
  assert.deepEqual(s.b, { id: 'b', title: 'B', num: '02' });
});

test('parseBlocks keeps the at-rule of a nested block, and resolveValue follows var() chains', () => {
  const blocks = parseBlocks(':root { --g: 1rem; }\n@media (min-width: 768px) { :root { --g: 2rem; } body { --r: 2; } }\nbody { --r: 1; }');
  assert.deepEqual(blocks.map((b) => b.media), [undefined, '@media (min-width: 768px)', '@media (min-width: 768px)', undefined]);
  assert.equal(resolveValue('0 0 0 3px var(--a)', { a: 'var(--b)' }, { b: '#fff' }), '0 0 0 3px #fff');
  assert.equal(resolveValue('var(--x)', {}), 'var(--x)');
});

test('tokenRows adds the dark value only when it differs, and the min-width values', () => {
  const [base, , wide] = parseBlocks(':root { --g: 1rem; --c: #fff; }\n:root[data-theme="dark"] { --c: #000; --g: 1rem; }\n@media (min-width: 768px) { :root { --g: 2rem; } }');
  const rows = tokenRows(base.tokens, parseBlocks(':root[data-theme="dark"] { --c: #000; --g: 1rem; }')[0].tokens, [wide]);
  assert.deepEqual(rows.map((r) => [r.name, r.kind, r.dark, r.wider]), [
    ['g', 'other', undefined, [['≥768px', '2rem']]],
    ['c', 'color', '#000', []],
  ]);
  assert.deepEqual(groupRows(rows, 'Other').map((g) => [g.group, g.rows.length]), [['Other', 2]]);
});

test('the CSS file list of the DS page names each file in src/styles/, and no other file', () => {
  const real = readdirSync(new URL('../src/styles/', import.meta.url)).filter((f) => f.endsWith('.css')).sort();
  assert.deepEqual(cssFiles.map(([file]) => file).sort(), real);
});
