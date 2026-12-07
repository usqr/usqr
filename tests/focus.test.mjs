// Keyboard pass: Tab through each primary page, light and dark. Each stop must be visible
// and show a focus ring of 2px or more with 3 : 1 contrast on the page (WCAG 2.4.7, 1.4.11).
// Run `pnpm build` first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

const base = (process.env.BASE ?? '/usqr').replace(/\/$/, '');
const pages = ['/', '/blog/', '/skills/', '/skills/css/', '/colophon/', '/portfolio/', '/portfolio/lato-var/'];
const maxStops = 60;
let server;
let browser;

before(async () => {
  server = await preview({ logLevel: 'warn' });
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.stop();
});

// Reads the focused element in the page: its box, its ring, and the page color.
// A hidden input (opacity 0) shows its ring as a box-shadow on its parent.
function readFocus() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const parse = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const s = getComputedStyle(el);
  const hidden = s.opacity === '0';
  const shadow = hidden ? getComputedStyle(el.parentElement).boxShadow : 'none';
  const r = (hidden ? el.parentElement : el).getBoundingClientRect();
  let color = s.outlineColor;
  let width = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth);
  if (hidden) {
    color = shadow === 'none' ? 'rgb(0, 0, 0)' : shadow.match(/rgba?\([^)]*\)/)[0];
    width = shadow === 'none' ? 0 : parseFloat(shadow.match(/([\d.]+)px(?!.*px)/)[1]);
  }
  const ring = lum(parse(color));
  const page = lum(parse(getComputedStyle(document.body).backgroundColor));
  return {
    name: `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || el.value || '').trim().slice(0, 30)}"`,
    size: r.width * r.height,
    ring: width,
    color,
    contrast: (Math.max(ring, page) + 0.05) / (Math.min(ring, page) + 0.05),
  };
}

// Tabs until focus leaves the page. Returns the problems.
async function tabThrough(page) {
  const problems = [];
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(readFocus);
    if (!f) return problems;
    if (f.size === 0) problems.push(`${f.name}: not visible`);
    if (f.ring < 2) problems.push(`${f.name}: ring ${f.ring}px`);
    if (f.contrast < 3) problems.push(`${f.name}: ring contrast ${f.contrast.toFixed(2)}`);
  }
  problems.push(`more than ${maxStops} Tab stops: raise maxStops`);
  return problems;
}

async function open(scheme, path, theme, run) {
  const context = await browser.newContext({ colorScheme: scheme, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto(`http://localhost:${server.port}${base}${path}`);
    if (theme) await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    return await run(page);
  } finally {
    await context.close();
  }
}

const check = (scheme, path, theme) => open(scheme, path, theme, tabThrough);
const firstRing = (scheme, theme) => open(scheme, '/', theme, async (page) => {
  await page.keyboard.press('Tab');
  return (await page.evaluate(readFocus)).color;
});

for (const scheme of ['light', 'dark']) {
  for (const path of pages) {
    test(`each Tab stop shows a focus ring on ${path} (${scheme})`, async () => {
      assert.deepEqual(await check(scheme, path), []);
    });
  }
}

// The theme switch sets data-theme, which overrides the OS scheme.
test('each Tab stop shows a focus ring with data-theme="dark" on a light OS', async () => {
  assert.deepEqual(await check('light', '/', 'dark'), []);
  assert.equal(await firstRing('light', 'dark'), await firstRing('dark'));
});
