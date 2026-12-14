// Checks in Chromium that all columns of a chart stand on one baseline, and that the labels are easy to read. Run `pnpm build` first.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright';

// Runs in the page. For each column chart: the bottom of each column, the words that break in two lines, and the labels with less than 2px between them.
const measure = () => [...document.querySelectorAll('.chart-cols')].map((chart) => {
  const words = [...chart.querySelectorAll('tbody th')].flatMap((th, col) => {
    const text = (th.querySelector('[aria-hidden]') ?? th).firstChild;
    return [...text.data.matchAll(/[^\s–]+–?/g)].map((m) => {
      const range = document.createRange();
      range.setStart(text, m.index);
      range.setEnd(text, m.index + m[0].length);
      return { col, word: m[0], lines: range.getClientRects().length, box: range.getBoundingClientRect() };
    });
  });
  const touch = (a, b) => a.col < b.col && a.box.right + 2 > b.box.left && a.box.top < b.box.bottom && b.box.top < a.box.bottom;
  return {
    bottoms: [...chart.querySelectorAll('td')].map((td) => Math.round(td.getBoundingClientRect().bottom)),
    broken: words.filter((w) => w.lines > 1).map((w) => w.word),
    touching: words.flatMap((a) => words.filter((b) => touch(a, b)).map((b) => `${a.word} ${b.word}`)),
  };
});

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

for (const path of ['font-analysis', 'precog', 'lato-var', 'vitraj']) {
  for (const width of [320, 360, 768, 1280]) {
    test(`the chart columns on ${path} stand on one baseline with readable labels at ${width}px`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.goto(`http://localhost:${server.port}${base}/portfolio/${path}/`);
      await page.evaluate(() => document.fonts.ready);
      const charts = await page.evaluate(measure);
      await page.close();
      assert.ok(charts.length > 0, 'the page has a column chart');
      for (const { bottoms, broken, touching } of charts) {
        assert.equal(new Set(bottoms).size, 1, `baselines: ${bottoms.join(', ')}`);
        assert.deepEqual(broken, [], 'no label breaks in a word');
        assert.deepEqual(touching, [], 'the labels have a space between them');
      }
    });
  }
}
