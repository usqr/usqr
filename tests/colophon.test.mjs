// Checks the extras accordion of the colophon in Chromium with JavaScript off. Run `pnpm build` first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

const base = (process.env.BASE ?? '/usqr').replace(/\/$/, '');

test('the extras accordion opens one item at a time without JavaScript', async (t) => {
  const server = await preview({ logLevel: 'warn' });
  t.after(() => server.stop());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`http://localhost:${server.port}${base}/colophon/`);
  const items = page.locator('.accordion details');
  assert.equal(await items.count(), 4);
  const texts = items.locator('p');
  assert.ok(await texts.first().isVisible(), 'the first item is open');
  await items.last().locator('summary').click();
  assert.ok(await texts.last().isVisible(), 'a click opens an item');
  assert.ok(!(await texts.first().isVisible()), 'the first item closes');
  await page.emulateMedia({ media: 'print' });
  for (const text of await texts.all()) assert.ok(await text.isVisible(), 'print shows each item');
});
