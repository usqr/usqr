// Checks the motion in Chromium: the page transition, the reveal of the section heads, the nav underline,
// the fold hover, the reading progress line and the lattice parallax. Run `pnpm build` first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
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

const url = (path) => `http://localhost:${server.port}${base}${path}`;
const animationNames = (page) => page.locator(heads).evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
const heads = ':is(.sec-head, .sec-label) > *';
const navLink = '.nav li:not(.print-chip) a';

const open = async (options = {}, path = '/') => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...options });
  await page.goto(url(path));
  return page;
};

test('the built CSS turns on cross-document view transitions', async () => {
  const dir = new URL('../dist/_astro/', import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.css'));
  const css = (await Promise.all(files.map((f) => readFile(new URL(f, dir), 'utf8')))).join('');
  assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto/);
});

test('the view transition is only on when the user allows motion', async () => {
  const page = await open();
  const media = await page.evaluate(() => [...document.styleSheets].flatMap((sheet) => {
    const walk = (rules) => [...rules].flatMap((r) => r.constructor.name === 'CSSViewTransitionRule' ? [r] : r.cssRules ? walk(r.cssRules) : []);
    return walk(sheet.cssRules).map((r) => r.parentRule?.media?.mediaText ?? '');
  }));
  assert.deepEqual(media, ['(prefers-reduced-motion: no-preference)']);
  await page.close();
});

test('a section head is fully visible after it scrolls into view', async () => {
  const page = await open();
  // Regression: the minifier once merged the animation into one shorthand that Chromium drops.
  assert.ok((await animationNames(page)).every((n) => n === 'reveal'));
  const last = page.locator(heads).last();
  await last.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  await last.evaluate((el) => new Promise((done) => {
    const wait = () => (getComputedStyle(el).opacity === '1' ? done() : requestAnimationFrame(wait));
    wait();
  }));
  await page.close();
});

test('with reduced motion the section heads do not animate', async () => {
  const page = await open({ reducedMotion: 'reduce' });
  assert.ok((await animationNames(page)).every((n) => n === 'none'));
  await page.close();
});

test('in print the section heads do not animate', async () => {
  const page = await open();
  await page.emulateMedia({ media: 'print' });
  assert.ok((await animationNames(page)).every((n) => n === 'none'));
  await page.close();
});

const underline = (link) => link.evaluate((el) => getComputedStyle(el, '::after').scale);
const drawn = (link) => link.evaluate((el) => new Promise((done) => {
  const wait = () => (getComputedStyle(el, '::after').scale === '1' ? done() : requestAnimationFrame(wait));
  wait();
}));

test('the nav underline draws on hover and the print chip has none', async () => {
  const page = await open();
  const link = page.locator(navLink).first();
  assert.equal(await underline(link), '0 1');
  await link.hover();
  await drawn(link);
  const chip = await page.locator('.nav .print-chip a').evaluate((el) => getComputedStyle(el, '::after').scale);
  assert.equal(chip, 'none');
  await page.close();
});

test('the nav underline draws on keyboard focus', async () => {
  const page = await open();
  const link = page.locator(navLink).first();
  await link.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await drawn(link);
  await page.close();
});

test('on a touch screen a tap does not leave the nav underline on', async () => {
  const page = await open({ hasTouch: true, isMobile: true });
  assert.equal(await page.evaluate(() => matchMedia('(hover: hover)').matches), false);
  const link = page.locator(navLink).first();
  await link.hover();
  assert.equal(await underline(link), '0 1');
  await page.close();
});

test('with reduced motion the nav underline does not transition', async () => {
  const page = await open({ reducedMotion: 'reduce' });
  const duration = await page.locator(navLink).first().evaluate((el) => getComputedStyle(el, '::after').transitionDuration);
  assert.equal(duration, '0s');
  await page.close();
});

test('a fold card moves up and opens its fold on hover', async () => {
  const page = await open({}, '/portfolio/brandbook/');
  const card = page.locator('.fold').first();
  const state = () => card.evaluate((el) => [getComputedStyle(el).translate, getComputedStyle(el, '::after').borderRightWidth]);
  const [, fold] = await state();
  await card.hover();
  await card.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  const [lift, opened] = await state();
  assert.equal(lift, '0px -2px');
  assert.ok(parseFloat(opened) > parseFloat(fold));
  await page.close();
});

// All blog posts are drafts at this time, thus the build has no post page.
// The tests put the post-page class on the body of the home page, and make it tall enough to scroll.
const openPost = async (options) => {
  const page = await open(options);
  await page.evaluate(() => { document.body.classList.add('post-page'); document.body.style.minHeight = '300vh'; });
  return page;
};
const progress = (page) => page.locator('.site-head').evaluate((el) => getComputedStyle(el, '::after').animationName);

test('a blog post shows a reading progress line that fills on scroll', async () => {
  const page = await openPost({});
  assert.equal(await progress(page), 'read-progress');
  const scale = () => page.locator('.site-head').evaluate((el) => getComputedStyle(el, '::after').scale);
  const top = await scale();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction((t) => getComputedStyle(document.querySelector('.site-head'), '::after').scale !== t, top);
  await page.close();
});

test('the reading progress line stays in view when the header hides', async () => {
  const page = await openPost({});
  await page.evaluate(() => { document.documentElement.dataset.nav = 'hide'; });
  const head = page.locator('.site-head');
  await head.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition).map((a) => a.finished)));
  // The line covers the 2px header border, thus its top is the header bottom minus its height. A percent value in translate is a part of the line height.
  const { bottom, top } = await head.evaluate((el) => {
    const line = getComputedStyle(el, '::after');
    const y = line.translate.split(' ')[1] ?? '0px';
    const shift = y.endsWith('%') ? (parseFloat(y) / 100) * parseFloat(line.blockSize) : parseFloat(y);
    const bottom = el.getBoundingClientRect().bottom;
    return { bottom, top: bottom - parseFloat(line.blockSize) + shift };
  });
  assert.ok(bottom <= 0, `the header hides, bottom ${bottom}`);
  assert.ok(top >= 0, `the line shows, top ${top}`);
  await page.close();
});

test('with reduced motion the reading progress line is absent', async () => {
  const page = await openPost({ reducedMotion: 'reduce' });
  assert.equal(await progress(page), 'none');
  await page.close();
});

const drift = (page) => page.locator('.lattice').evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));

test('the hero lattice drifts on scroll and the peel moves with it', async () => {
  const page = await open();
  // The footer has no space for a peel that moves, thus only the hero drifts.
  assert.deepEqual(await drift(page), ['lattice-drift', 'none']);
  const hero = page.locator('.hero-d2');
  const read = () => hero.evaluate((el) => [getComputedStyle(el).getPropertyValue('--lattice-y'), getComputedStyle(el, '::before').top]);
  const [y1, top1] = await read();
  await page.evaluate(() => window.scrollTo(0, 400));
  await hero.evaluate((el, y) => new Promise((done) => {
    const wait = () => (getComputedStyle(el).getPropertyValue('--lattice-y') !== y ? done() : requestAnimationFrame(wait));
    wait();
  }), y1);
  const [y2, top2] = await read();
  assert.notEqual(y1, y2);
  const moved = (a, b) => Math.round((parseFloat(b) - parseFloat(a)) * 100) / 100;
  assert.equal(moved(top1, top2), moved(y1, y2));
  await page.close();
});

test('with reduced motion and in print the lattice does not drift', async () => {
  const page = await open({ reducedMotion: 'reduce' });
  assert.ok((await drift(page)).every((n) => n === 'none'));
  await page.close();
  const printed = await open();
  await printed.emulateMedia({ media: 'print' });
  assert.ok((await drift(printed)).every((n) => n === 'none'));
  await printed.close();
});
