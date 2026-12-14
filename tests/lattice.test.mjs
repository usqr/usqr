// Checks in Chromium that the peel on a random lattice cell fits the lattice and stays off the text. Run `pnpm build` first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { existsSync, readFileSync } from 'node:fs';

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

// Runs in the page. The padding box is the origin of the lattice tiles.
// 72 and 48 are the right and bottom edges of the peel at the full scroll lift.
// In the hero, the parallax moves the peel up to 12px up or down. The first half row (y < 32) stays empty.
const measure = (selector = '.hero-d2, .site-foot') => [...document.querySelectorAll(selector)].map((box) => {
  const b = box.getBoundingClientRect();
  const drift = box.matches('.hero-d2') ? 12 : 0;
  const [x, y] = ['--cell-x', '--cell-y'].map((v) => parseFloat(box.style.getPropertyValue(v)));
  const [left, top] = [b.left + box.clientLeft + x, b.top + box.clientTop + y];
  const overlaps = [...box.querySelectorAll('.wrap > *, .mgrid > *, .band')].map((el) => el.getBoundingClientRect())
    .some((r) => left + 12 < r.right && left + 72 > r.left && top - drift < r.bottom && top + 48 + drift > r.top);
  return {
    x, y, overlaps,
    inside: x >= 0 && y >= 32 && x + 72 <= box.clientWidth && y + 48 + drift <= box.clientHeight,
    visible: box.dataset.peel !== 'none',
  };
});

const settle = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

for (const width of [360, 391, 768, 1280, 1537]) {
  test(`the peel fits the lattice and stays off the text at ${width}px`, async () => {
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
          assert.ok(cell.x % 32 === 0 && cell.y % 32 === 0 && (cell.x + cell.y) % 64 === 32, `on the lattice at ${w}px`);
          assert.ok(cell.inside, `inside at ${w}px`);
          assert.ok(!cell.overlaps, `off the text at ${w}px`);
        }
        assert.ok(cells.at(-1).visible, `the footer peel shows at ${w}px`);
        // On phones the hero has few free positions, and the peel can stay hidden.
        if (w >= 768) assert.ok(cells[0].visible, `the hero peel shows at ${w}px`);
      }
    }
    await page.close();
  });
}

// An inner page head is a small hero: the lattice and the band go to the two edges of the viewport.
// A blog post has a .post-head. The first post in the built blog index is the case. Drafts are not built.
// The precog page loads figures.css, which keeps a scrollbar gutter.
// The gutter is as wide as a scrollbar. macOS has overlay scrollbars (0px) when no mouse is connected, so the test measures the width.
const blog = new URL('../dist/blog/index.html', import.meta.url);
const post = (existsSync(blog) ? readFileSync(blog, 'utf8') : '').match(/class="post-link" href="[^"]*(\/blog\/[^"/]+\/)"/)?.[1];
const noPost = !post && 'the build has no published post';
const heads = [['/colophon/', '.page-head'], [post, '.post-head', noPost], ['/portfolio/precog/', '.page-head']];
for (const [path, head, skip] of heads) {
  for (const width of [360, 768, 1280, 1537]) {
    test(`the ${head} peel on ${path ?? 'a post'} fits the lattice and stays off the text at ${width}px`, { skip }, async () => {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      for (let load = 0; load < 5; load++) {
        await page.goto(`http://localhost:${server.port}${base}${path}`);
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        const [cell] = await page.evaluate(measure, head);
        if (cell.visible) {
          assert.ok(cell.x % 32 === 0 && cell.y % 32 === 0 && (cell.x + cell.y) % 64 === 32, 'on the lattice');
          assert.ok(cell.inside, 'inside');
          assert.ok(!cell.overlaps, 'off the text');
        }
        if (width >= 768) assert.ok(cell.visible, 'the head peel shows');
      }
      // The root box is the layout width. A stable gutter is outside it, also when headless Chromium hides the scrollbar.
      const m = await page.evaluate((h) => {
        const box = document.querySelector(h).getBoundingClientRect();
        const band = document.querySelector(`${h} .band`).getBoundingClientRect();
        const root = document.documentElement.getBoundingClientRect().width;
        const probe = document.createElement('div');
        probe.style.cssText = 'position: absolute; width: 100px; overflow: auto; scrollbar-gutter: stable';
        document.body.append(probe);
        const bar = probe.offsetWidth - probe.clientWidth;
        probe.remove();
        return { left: box.left, head: box.width, band: band.right, root, gutter: innerWidth - root, bar, css: getComputedStyle(document.documentElement).scrollbarGutter };
      }, head);
      assert.deepEqual([m.left, m.head], [0, m.root], `the head is full width: ${JSON.stringify(m)}`);
      if (width >= 1024) assert.ok(Math.abs(m.band - m.root) <= 0.5, `the band is at the right edge: ${JSON.stringify(m)}`);
      // Without a gutter, the precog case does not test the gutter. Without figures.css, the colophon has no gutter. This is true only in the headless shell, which hides the scrollbar.
      const stable = path === '/portfolio/precog/';
      assert.equal(m.css, stable ? 'stable' : 'auto');
      assert.equal(m.gutter, stable ? m.bar : 0, `the scrollbar gutter: ${JSON.stringify(m)}`);
      if (process.env.CI) assert.ok(m.bar > 0, 'CI has classic scrollbars, so the gutter test is not empty');
      await page.close();
    });
  }
}

// The block below the head is not a .sec, so it gets a gap. The panels keep a top rule. The post body has none.
for (const [path, head, below, border, skip] of [['/colophon/', '.page-head', '.panels', '2px'], [post, '.post-head', '.post-head + .mgrid', '0px', noPost]]) {
  test(`the block below the head on ${path ?? 'a post'} has a ${border} top rule and a gap`, { skip }, async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.port}${base}${path}`);
    const m = await page.evaluate(([h, b]) => {
      const el = document.querySelector(b);
      return { border: getComputedStyle(el).borderTopWidth, gap: el.getBoundingClientRect().top - document.querySelector(h).getBoundingClientRect().bottom };
    }, [head, below]);
    assert.equal(m.border, border);
    assert.ok(m.gap > 0, `gap: ${m.gap}`);
    await page.close();
  });
}

// Raster test: the dark edge of the peel touches the lattice line along the full right edge of the cell.
// The lines are black, so a light pixel between the line and the peel is a gap.
const rasterCase = (color, scale, width) => test(`the ${color} peel fits its cell at ${width}px and ${scale}x`, async () => {
  const page = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: scale });
  await page.goto(`http://localhost:${server.port}${base}/`);
  // Keep only the footer, with an empty area, at a whole offset. Cell at 64px, 96px: the top corner is at 96px, 96px.
  await page.addStyleTag({ content: 'body > :not(.site-foot) { display: none !important; } .site-foot { --pattern-line: #000 !important; --bg: #fff; border: 0; margin: 0 !important; position: fixed; inset: 0; } .site-foot > * { visibility: hidden; }' });
  await settle(page);
  await page.evaluate((c) => {
    const box = document.querySelector('.site-foot');
    box.dataset.peel = c;
    box.style.setProperty('--cell-x', '64px');
    box.style.setProperty('--cell-y', '96px');
  }, color);
  await page.waitForLoadState('networkidle');
  await settle(page);
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const isLight = (x, y) => Math.min(...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)) > 160;
  for (let dy = 6 * scale; dy < 28 * scale; dy++) {
    const line = 96 * scale + dy; // the line from the top corner goes 1 right for each 1 down
    const y = 96 * scale + dy;
    for (let x = line - 3 * scale; x <= line; x++) assert.ok(!isLight(x, y), `gap at ${line - x} device px from the line, row ${dy}`);
    assert.ok(isLight(line + 2 * scale, y), `the peel stays in its cell, row ${dy}`);
  }
  // Below the peel, the cell is empty.
  assert.ok(isLight(96 * scale, 150 * scale), 'the bottom of the cell has no fill');
  await page.close();
});
for (const color of ['gold', 'sky', 'lava', 'sun']) rasterCase(color, 2, 1281);
rasterCase('gold', 1, 1280);
rasterCase('gold', 1, 391);
rasterCase('gold', 3, 391);

test('two peels on one page have different colors', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  for (let load = 0; load < 20; load++) {
    await page.goto(`http://localhost:${server.port}${base}/`);
    await settle(page);
    const colors = await page.locator('[data-peel]').evaluateAll((els) => els.map((el) => el.dataset.peel));
    assert.equal(colors.length, 2);
    assert.notEqual(colors[0], colors[1]);
  }
  await page.close();
});

for (const path of ['/', '/blog/', '/portfolio/', '/colophon/', '/cv/']) {
  for (const [width, height] of [[2000, 1600], [390, 1800], [390, 500]]) {
    test(`the footer is at the bottom of ${path} at ${width}x${height}`, async () => {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(`http://localhost:${server.port}${base}${path}`);
      await page.evaluate(() => document.fonts.ready);
      await settle(page);
      const m = await page.evaluate(() => {
        const r = document.querySelector('.site-foot').getBoundingClientRect();
        const main = document.querySelector('main').getBoundingClientRect();
        const root = document.documentElement;
        return { bottom: r.bottom + scrollY, page: root.scrollHeight, view: innerHeight, foot: r.width, main: main.width, client: root.clientWidth };
      });
      assert.ok(Math.abs(m.bottom - m.page) <= 1 && m.page >= m.view, JSON.stringify(m));
      assert.deepEqual([m.foot, m.main], [m.client, m.client], 'full width');
      await page.close();
    });
  }
}

test('without JavaScript there is no peel', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`http://localhost:${server.port}${base}/`);
  assert.equal(await page.locator('[data-peel]').count(), 0);
  await page.close();
});

test('the peel hides when the text leaves no free position', async () => {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}${base}/`);
  await page.addStyleTag({ content: '.site-foot .band { display: block; position: absolute; inset: 0; width: auto; aspect-ratio: auto; }' });
  await page.evaluate(() => document.querySelector('.site-foot').insertAdjacentHTML('beforeend', '<div class="band"></div>'));
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForFunction(() => document.querySelector('.site-foot').dataset.peel === 'none');
  await page.close();
});

test('the peel does not print', async () => {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${server.port}${base}/`);
  await page.emulateMedia({ media: 'print' });
  const styles = await page.locator('.hero-d2, .site-foot').evaluateAll((els) => els.map((el) =>
    [getComputedStyle(el).backgroundImage, getComputedStyle(el, '::before').display]));
  assert.deepEqual(styles, [['none', 'none'], ['none', 'none']]);
  await page.close();
});

const lift = (page) => page.locator('.site-foot').evaluate((el) => el.style.getPropertyValue('--lift'));

test('the peel lifts when you scroll and springs back when the scroll stops', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  await page.goto(`http://localhost:${server.port}${base}/`);
  await page.mouse.wheel(0, 400);
  await page.waitForFunction(() => parseFloat(document.querySelector('.site-foot').style.getPropertyValue('--lift')) > 0);
  await page.waitForFunction(() => document.querySelector('.site-foot').style.getPropertyValue('--lift') === '0.00');
  const transition = await page.locator('.site-foot').evaluate((el) => {
    const style = getComputedStyle(el, '::before');
    return [style.transitionProperty, style.transitionDuration];
  });
  assert.deepEqual(transition, ['transform', '0.8s']);
  await page.close();
});

// The timer starts in the frame after the scroll event, and a timer can fire about 1ms early, thus the lower limit is 390ms.
// A slow CI runner can delay the timer, thus the upper limit is 1000ms.
test('the peel stays open about 400ms after the last scroll event', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  await page.goto(`http://localhost:${server.port}${base}/`);
  const held = await page.evaluate(() => new Promise((done, fail) => {
    const timeout = setTimeout(() => fail(new Error('--lift did not go back to 0.00 in 2s')), 2000);
    const foot = document.querySelector('.site-foot');
    let last = 0;
    addEventListener('scroll', () => { last = performance.now(); }, { passive: true });
    new MutationObserver(() => {
      if (foot.style.getPropertyValue('--lift') !== '0.00') return;
      clearTimeout(timeout);
      done(performance.now() - last);
    }).observe(foot, { attributes: true, attributeFilter: ['style'] });
    scrollBy(0, 200);
  }));
  assert.ok(held >= 390 && held < 1000, `the peel closed ${Math.round(held)}ms after the scroll`);
  await page.close();
});

test('with reduced motion the peel does not move', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 }, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:${server.port}${base}/`);
  await page.mouse.wheel(0, 400);
  await page.waitForFunction(() => scrollY > 0);
  await settle(page);
  assert.equal(await lift(page), '');
  const transform = await page.locator('.site-foot').evaluate((el) => getComputedStyle(el, '::before').transform);
  assert.equal(transform, 'none');
  await page.close();
});

test('a scroll at a constant speed writes --lift only when the value changes', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  await page.goto(`http://localhost:${server.port}${base}/`);
  await page.evaluate(() => {
    // Count the calls: a MutationObserver does not report a write of the same value.
    window.writes = 0;
    const { style } = document.querySelector('.site-foot');
    const write = style.setProperty.bind(style);
    style.setProperty = (name, value) => {
      if (name === '--lift') window.writes += 1;
      write(name, value);
    };
  });
  // Each step is 100px, more than the 40px for the full lift, thus --lift stays at 1.00 for all steps.
  // The scroll does not stop, thus the rest timer must not fire. On a busy computer, two steps can be more than 400ms apart, thus the test stops the timer.
  await page.evaluate(async () => {
    window.setTimeout = () => 0;
    for (let step = 1; step <= 6; step++) {
      window.scrollTo(0, step * 100);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    }
  });
  assert.equal(await lift(page), '1.00');
  assert.equal(await page.evaluate(() => window.writes), 1);
  await page.close();
});

// The head and the hero have a bottom rule, so the first .sec below them has no top rule.
// The .sec padding is the gap, so the section starts at the rule, with no margin.
for (const [path, head, sec] of [['/skills/', '.page-head', '.page-head + .sec'], ['/', '.hero-d2', '.hero-d2 + .wrap > .sec:first-child']]) {
  test(`the first section below the head on ${path} has no top rule and no extra gap`, async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.port}${base}${path}`);
    const m = await page.evaluate(([h, s]) => {
      const el = document.querySelector(s);
      return { border: getComputedStyle(el).borderTopWidth, gap: el.getBoundingClientRect().top - document.querySelector(h).getBoundingClientRect().bottom };
    }, [head, sec]);
    assert.equal(m.border, '0px');
    assert.ok(Math.abs(m.gap) <= 0.5, `the section starts at the head rule: ${JSON.stringify(m)}`);
    await page.close();
  });
}
