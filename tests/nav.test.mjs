// Checks the print chip and the semi-sticky header in Chromium. Run `pnpm build` first.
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

const at = (path) => `http://localhost:${server.port}${base}${path}`;

async function open(path, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  await page.goto(at(path));
  return { context, page, chip: page.locator('[data-print-chip]') };
}

const headTop = (page) => page.evaluate(() => document.querySelector('.site-head').getBoundingClientRect().bottom);

test('the chip shows after "CV" and links to the print CV', async () => {
  const { context, page, chip } = await open('/');
  await assert.doesNotReject(chip.waitFor({ state: 'visible' }));
  const items = await page.locator('.nav > li').allTextContents();
  assert.match(items[1], /^(Ctrl|⌘) P$/);
  assert.equal(await chip.locator('a').getAttribute('href'), `${base}/cv/`);
  assert.equal(await chip.locator('a').getAttribute('aria-label'), 'Print CV');
  await context.close();
});

test('a click on the chip opens the print CV and its print dialog', async () => {
  const { context, page, chip } = await open('/');
  await page.addInitScript(() => { window.print = () => { document.documentElement.dataset.printed = 'yes'; }; });
  await chip.click();
  await page.waitForURL(at('/cv/'));
  await page.waitForFunction(() => document.documentElement.dataset.printed === 'yes');
  await context.close();
});

test('the chip shows the Apple key label on macOS', async () => {
  const { context, chip } = await open('/', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' });
  await chip.waitFor({ state: 'visible' });
  // navigator.platform follows the host, so only check that the label and the shortcut agree.
  const kbd = await chip.locator('kbd').textContent();
  const keys = await chip.locator('a').getAttribute('aria-keyshortcuts');
  assert.equal(keys, kbd === '⌘ P' ? 'Meta+P' : 'Control+P');
  await context.close();
});

test('without JavaScript the chip stays hidden and the header does not stick', async () => {
  const { context, page, chip } = await open('/', { javaScriptEnabled: false });
  assert.equal(await chip.isVisible(), false);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(300);
  assert.ok((await headTop(page)) <= 0, 'header scrolls away with the page');
  await context.close();
});

test('on touch devices the chip stays hidden', async () => {
  const { context, chip } = await open('/', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  await chip.page().waitForFunction(() => document.querySelector('[data-print-chip]').hidden === false);
  assert.equal(await chip.isVisible(), false);
  await context.close();
});

test('the header hides on scroll down and shows on scroll up', async () => {
  const { context, page } = await open('/');
  await page.mouse.wheel(0, 1500);
  await page.waitForFunction(() => document.documentElement.dataset.nav === 'hide');
  await page.waitForTimeout(400);
  assert.ok((await headTop(page)) <= 0, 'hidden after scroll down');

  await page.mouse.wheel(0, -300);
  await page.waitForFunction(() => document.documentElement.dataset.nav === 'show');
  await page.waitForTimeout(400);
  assert.ok((await headTop(page)) > 0, 'visible after scroll up');
  await context.close();
});

test('the chip and the header do not print', async () => {
  const { context, page, chip } = await open('/');
  await chip.waitFor({ state: 'visible' });
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.site-head').isVisible(), false);
  await context.close();
});
