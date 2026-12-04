// Checks the Shot dialog in Chromium: a click on the image opens the full-size image, and a click or Esc closes it. Run `pnpm build` first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

const base = (process.env.BASE ?? '/usqr').replace(/\/$/, '');

let server;
let browser;
let page;

before(async () => {
  server = await preview({ logLevel: 'warn' });
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:${server.port}${base}/portfolio/vitraj/`);
});

after(async () => {
  await browser?.close();
  await server?.stop();
});

const openDialogs = () => page.locator('.shot-dialog[open]').count();

test('a click on a screenshot opens its full-size image in a modal dialog', async () => {
  const shot = page.locator('.shot').first();
  await shot.locator('.shot-open').click();
  const dialog = shot.locator('.shot-dialog');
  assert.equal(await dialog.evaluate((d) => d.open && d.matches(':modal')), true);
  const box = await dialog.locator('img').boundingBox();
  assert.ok(box.width > 1000, `full-size image width: ${box.width}`);
  assert.ok(box.height <= 800, `image fits the viewport: ${box.height}`);
});

test('a click on the full-size image closes the dialog', async () => {
  await page.locator('.shot-dialog[open] .shot-close').click();
  assert.equal(await openDialogs(), 0);
});

test('Esc closes the dialog', async () => {
  await page.locator('.shot-open').first().click();
  assert.equal(await openDialogs(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await openDialogs(), 0);
});

test('each dialog id is unique on the page', async () => {
  const ids = await page.locator('.shot-dialog').evaluateAll((ds) => ds.map((d) => d.id));
  assert.ok(ids.length > 1);
  assert.equal(new Set(ids).size, ids.length);
});
