// Checks the Shot dialog in Chromium: a click on the image opens the full-size image.
// A click on the image, a click on the backdrop, or Esc closes it. Run `pnpm build` first.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

const base = (process.env.BASE ?? '/usqr').replace(/\/$/, '');
const url = () => `http://localhost:${server.port}${base}/portfolio/vitraj/`;
const GAP = 16; // --space-4: the space between the dialog and the viewport edge.

let server;
let browser;
let page;

before(async () => {
  server = await preview({ logLevel: 'warn' });
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.stop();
});

// Each test gets a new page, so no test depends on an other test.
beforeEach(async () => {
  await page?.close();
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(url());
});

const openDialogs = () => page.locator('.shot-dialog[open]').count();
const open = () => page.locator('.shot-open').first().click();

async function assertFits() {
  const box = await page.locator('.shot-dialog[open] img').boundingBox();
  const [width, height] = await page.evaluate(() => [innerWidth, innerHeight]);
  assert.ok(box.x >= GAP - 1 && box.y >= GAP - 1, `image starts inside the gap: ${box.x}, ${box.y}`);
  assert.ok(box.x + box.width <= width - GAP + 1, `image width fits: ${box.width}`);
  assert.ok(box.y + box.height <= height - GAP + 1, `image height fits: ${box.height}`);
  // The scrollbar gutter is not in the dialog area, so compare the two margins, not the window edges.
  const [left, right] = await page.locator('.shot-dialog[open]').evaluate((d) => {
    const s = getComputedStyle(d);
    return [parseFloat(s.marginLeft), parseFloat(s.marginRight)];
  });
  assert.ok(left >= GAP - 1 && Math.abs(left - right) <= 1, `dialog is centered: ${left}, ${right}`);
  return box;
}

test('a click on a screenshot opens its full-size image in a modal dialog', async () => {
  await open();
  const modal = await page.locator('.shot-dialog').first().evaluate((d) => d.open && d.matches(':modal'));
  assert.equal(modal, true);
  const box = await assertFits();
  assert.ok(box.width > 1000, `full-size image width: ${box.width}`);
});

test('the full-size image fits a phone viewport', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await assertFits();
});

test('a click on the full-size image closes the dialog', async () => {
  await open();
  await page.locator('.shot-dialog[open] .shot-close').click();
  assert.equal(await openDialogs(), 0);
});

test('a click on the backdrop closes the dialog', async () => {
  await open();
  await page.mouse.click(5, 5);
  assert.equal(await openDialogs(), 0);
});

test('Esc closes the dialog', async () => {
  await open();
  assert.equal(await openDialogs(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await openDialogs(), 0);
});

test('the keyboard opens the dialog, and focus goes back to the same screenshot after it closes', async () => {
  const button = page.locator('.shot-open').first();
  const isFocused = () => button.evaluate((b) => b === document.activeElement);
  await page.keyboard.press('Tab'); // Keyboard focus, so :focus-visible applies.
  await button.focus();
  // `all: unset` removes the UA outline, so the :focus-visible rule must give the focus ring.
  assert.equal(await button.evaluate((b) => getComputedStyle(b).outlineStyle), 'solid');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'shot-close');
  // The dialog clips its overflow, so the focus ring of the close button must be inside the button.
  const [style, width, offset] = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return [s.outlineStyle, parseFloat(s.outlineWidth), parseFloat(s.outlineOffset)];
  });
  assert.equal(style, 'solid');
  assert.ok(offset + width <= 0, `the close focus ring is inside the dialog: width ${width}, offset ${offset}`);
  await page.keyboard.press('Escape');
  assert.equal(await isFocused(), true);
});

test('the dialog has the screenshot title as its accessible name', async () => {
  const title = await page.locator('.shot figcaption strong').first().textContent();
  await open();
  assert.equal(await page.getByRole('dialog', { name: title }).isVisible(), true);
});

test('each screenshot opens its own dialog', async () => {
  const button = page.locator('.shot-open').nth(1);
  const id = await button.getAttribute('commandfor');
  assert.notEqual(id, await page.locator('.shot-open').first().getAttribute('commandfor'));
  await button.click();
  assert.equal(await openDialogs(), 1);
  assert.equal(await page.locator('.shot-dialog[open]').getAttribute('id'), id);
});

test('the Space key opens the dialog', async () => {
  await page.locator('.shot-open').first().focus();
  await page.keyboard.press('Space');
  assert.equal(await openDialogs(), 1);
});

test('the open dialog locks the page scroll, and the lock goes away after it closes', async () => {
  const overflow = () => page.evaluate(() => getComputedStyle(document.documentElement).overflow);
  const pageWidth = () => page.evaluate(() => document.documentElement.clientWidth);
  const initial = await overflow();
  const initialWidth = await pageWidth();
  await open();
  assert.equal(await overflow(), 'hidden');
  assert.equal(await pageWidth(), initialWidth, 'the page width does not change');
  await page.keyboard.press('Escape');
  assert.equal(await overflow(), initial);
});

test('the dialog has its full size before the image loads', async () => {
  // Hold each image request, so the dialog opens before any image is in the cache.
  await page.route('**/*.avif', () => {});
  await page.reload({ waitUntil: 'domcontentloaded' });
  await open();
  const box = await assertFits();
  assert.ok(box.width > 1000, `dialog image width before the load: ${box.width}`);
});

test('the full-size image of a narrow (phone) screenshot fits the viewport', async () => {
  await page.goto(`http://localhost:${server.port}${base}/portfolio/kindle-writer/`);
  await page.locator('.shot.narrow .shot-open').first().click();
  await assertFits();
});
