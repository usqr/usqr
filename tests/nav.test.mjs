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

async function open(path, options = {}, init) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  await page.goto(at(path));
  return { context, page, chip: page.locator('[data-print-chip]') };
}

const headBottom = (page) => page.evaluate(() => document.querySelector('.site-head').getBoundingClientRect().bottom);
const fakePrint = () => { window.print = () => { document.documentElement.dataset.printed = 'yes'; }; };
// Set the platform in the two APIs that the script reads, so the result does not depend on the test host.
const platform = (name) => `(() => {
  Object.defineProperty(Navigator.prototype, 'platform', { get: () => ${JSON.stringify(name)} });
  Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
})()`;
const printed = (page) => page.evaluate(() => document.documentElement.dataset.printed === 'yes');

async function scrollDown(page) {
  await page.mouse.move(600, 500);
  await page.mouse.wheel(0, 1500);
  await page.waitForFunction(() => document.documentElement.dataset.nav === 'hide');
  await page.waitForTimeout(400);
}

test('the chip shows after "CV" and links to the print CV', async () => {
  const { context, page, chip } = await open('/', {}, platform('Linux x86_64'));
  await chip.waitFor({ state: 'visible' });
  const items = await page.locator('.nav > li').allTextContents();
  assert.equal(items[1], 'Ctrl P');
  assert.equal(await chip.locator('a').getAttribute('href'), `${base}/cv/`);
  assert.equal(await chip.locator('a').getAttribute('aria-label'), 'Print CV, Ctrl P', 'name contains the visible label');
  await context.close();
});

test('a click on the chip opens the print CV and its print dialog', async () => {
  const { context, page, chip } = await open('/', {}, fakePrint);
  await chip.click();
  await page.waitForURL(at('/cv/'));
  await page.waitForFunction(() => document.documentElement.dataset.printed === 'yes');
  await context.close();
});

test('on the print CV, a click on the chip prints and does not navigate', async () => {
  const { context, page, chip } = await open('/cv/', {}, fakePrint);
  await chip.click();
  assert.equal(await printed(page), true);
  assert.equal(page.url(), at('/cv/'));
  await context.close();
});

test('on the UX print CV, a click on the chip prints that page and does not open the default CV', async () => {
  const { context, page, chip } = await open('/cv/ux/', {}, fakePrint);
  await chip.click();
  assert.equal(await printed(page), true);
  assert.equal(page.url(), at('/cv/ux/'));
  await context.close();
});

test('on the UX print CV, Ctrl+P does not open the default CV', async () => {
  const { context, page } = await open('/cv/ux/', {}, fakePrint);
  await page.keyboard.press('Control+p');
  await page.waitForTimeout(300);
  assert.equal(page.url(), at('/cv/ux/'));
  await context.close();
});

test('a modifier click on the chip opens /cv/ without the print dialog', async () => {
  const { context, page, chip } = await open('/', {}, fakePrint);
  const [tab] = await Promise.all([context.waitForEvent('page'), chip.click({ modifiers: ['Shift'] })]);
  await tab.waitForLoadState();
  assert.equal(tab.url(), at('/cv/'));
  assert.equal(await printed(tab), false);
  assert.equal(page.url(), at('/'));
  await context.close();
});

test('the chip shows the Apple key label on macOS', async () => {
  const { context, chip } = await open('/', {}, platform('MacIntel'));
  await chip.waitFor({ state: 'visible' });
  assert.equal(await chip.locator('kbd').textContent(), '⌘ P');
  assert.equal(await chip.locator('a').getAttribute('aria-keyshortcuts'), 'Meta+P');
  assert.equal(await chip.locator('a').getAttribute('aria-label'), 'Print CV, ⌘ P');
  await context.close();
});

test('without JavaScript the chip stays hidden and the header does not stick', async () => {
  const { context, page, chip } = await open('/', { javaScriptEnabled: false });
  assert.equal(await chip.isVisible(), false);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(300);
  assert.ok((await headBottom(page)) <= 0, 'header moves off the screen with the page');
  await context.close();
});

test('on touch devices the chip stays hidden', async () => {
  const { context, page, chip } = await open('/', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  await page.waitForFunction(() => document.querySelector('[data-print-chip]').hidden === false);
  assert.equal(await chip.isVisible(), false);
  await context.close();
});

test('the header hides on scroll down and shows on scroll up', async () => {
  const { context, page } = await open('/');
  await scrollDown(page);
  assert.ok((await headBottom(page)) <= 0, 'hidden after scroll down');

  await page.mouse.wheel(0, -300);
  await page.waitForFunction(() => document.documentElement.dataset.nav === 'show');
  await page.waitForTimeout(400);
  assert.ok((await headBottom(page)) > 0, 'visible after scroll up');
  await context.close();
});

test('keyboard focus in the hidden header shows it', async () => {
  const { context, page } = await open('/');
  await scrollDown(page);
  await page.locator('.nav a').first().focus();
  await page.waitForTimeout(400);
  assert.ok((await headBottom(page)) > 0);
  await context.close();
});

test('the header does not cover the skip link target', async () => {
  const { context, page } = await open('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const [head, main] = await page.evaluate(() => [
    document.querySelector('.site-head').getBoundingClientRect().bottom,
    document.querySelector('main').getBoundingClientRect().top,
  ]);
  assert.ok(main >= head - 1, `main top ${main} is below header bottom ${head}`);
  await context.close();
});

test('the sticky section labels move below the shown header', async () => {
  const { context, page } = await open('/');
  await scrollDown(page);
  await page.mouse.wheel(0, -300);
  await page.waitForFunction(() => document.documentElement.dataset.nav === 'show');
  await page.waitForTimeout(400);
  const [headH, top, space] = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const probe = document.createElement('div');
    probe.style.height = 'var(--space-6)';
    document.body.append(probe);
    const space = probe.getBoundingClientRect().height;
    probe.remove();
    return [parseFloat(root.getPropertyValue('--head-h')), parseFloat(getComputedStyle(document.querySelector('.d2 .sec-label')).top), space];
  });
  assert.ok(headH > 0, '--head-h has a value');
  assert.ok(Math.abs(top - (headH + space)) < 0.5, `top ${top} is ${headH} + ${space}`);
  await context.close();
});

test('on a page shorter than the viewport the header never hides', async () => {
  const { context, page } = await open('/404.html', { viewport: { width: 1280, height: 3000 } });
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'page is short');
  // A page that cannot scroll sends no scroll event, so send one to run the handler and its clamp.
  await page.evaluate(() => dispatchEvent(new Event('scroll')));
  assert.equal(await page.evaluate(() => document.documentElement.dataset.nav), 'show');
  await context.close();
});

test('the chip and the header do not print', async () => {
  const { context, page, chip } = await open('/');
  await chip.waitFor({ state: 'visible' });
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.site-head').isVisible(), false);
  await context.close();
});
