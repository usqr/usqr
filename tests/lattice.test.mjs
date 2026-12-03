// Checks in Chromium that the random lattice cell fits the lattice and stays off the text. Run `pnpm build` first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

const base = (process.env.BASE ?? '/usqr').replace(/\/$/, '');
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

// Runs in the page. The padding box is the origin of the lattice gradients.
const measure = () => [...document.querySelectorAll('.lattice-cell')].map((cell) => {
  const box = cell.parentElement;
  const b = box.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  const x = c.left + c.width / 2 - b.left;
  const y = b.bottom - parseFloat(getComputedStyle(box).borderBottomWidth) - (c.top + c.height / 2);
  const overlaps = [...box.querySelectorAll('.wrap > *, .band')].map((el) => el.getBoundingClientRect())
    .some((r) => c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top);
  return {
    phases: [(x + y) / Math.SQRT2, (b.width - x + y) / Math.SQRT2].map((v) => ((v % 24) + 24) % 24),
    inside: c.left >= b.left && c.right <= b.right && c.top >= b.top && c.bottom <= b.bottom,
    visible: getComputedStyle(cell).visibility === 'visible',
    overlaps,
  };
});

const settle = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

for (const width of [360, 391, 768, 1280, 1537]) {
  test(`the cell fits the lattice and stays off the text at ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    for (let load = 0; load < 5; load++) {
      await page.goto(`http://localhost:${server.port}${base}/`);
      await page.evaluate(() => document.fonts.ready);
      for (const w of [width, width + 13]) {
        await page.setViewportSize({ width: w, height: 800 });
        await settle(page);
        const cells = await page.evaluate(measure);
        assert.equal(cells.length, 2);
        for (const cell of cells.filter((c) => c.visible)) {
          // The fill covers 1px to 24px of each period, so its center is at 12.5px.
          for (const phase of cell.phases) assert.ok(Math.abs(phase - 12.5) < 0.1, `phase ${phase} at ${w}px`);
          assert.ok(cell.inside, `inside at ${w}px`);
          assert.ok(!cell.overlaps, `off the text at ${w}px`);
        }
        assert.ok(cells.at(-1).visible, `the footer cell shows at ${w}px`);
      }
    }
    await page.close();
  });
}

test('without JavaScript there is no cell', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`http://localhost:${server.port}${base}/`);
  assert.equal(await page.locator('.lattice-cell').count(), 0);
  await page.close();
});
