// Checks the built site in dist/. Run `pnpm build` first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { CV_VARIANTS } from '../scripts/cv-pdf-render.mjs';

const dist = new URL('../dist/', import.meta.url).pathname;
const base = (process.env.BASE ?? '/usqr').replace(/\/$/, '');
const { projects } = await import('../src/data/portfolio.ts');
const PROJECTS = projects.map((p) => p.id);
// The old URLs that astro.config.mjs redirects. Frozen: only these old pages existed.
const OLD = ['', 'brandbook/', 'lato-var/', 'font-analysis/', 'vitraj/', 'precog/', 'kindle-writer/'];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const htmlFiles = existsSync(dist) ? files(dist).filter((f) => f.endsWith('.html')) : [];
const all = htmlFiles.map((f) => ({ name: relative(dist, f), html: readFileSync(f, 'utf8') }));
// Old URLs that Astro redirects (astro.config.mjs). They are not pages, so the page tests skip them.
const isRedirect = ({ name }) => name.startsWith('sidequests/');
const pages = all.filter((p) => !isRedirect(p));
const redirects = all.filter(isRedirect);

test('dist exists with the places from the flow', () => {
  for (const p of ['index.html', 'blog/index.html', 'skills/index.html', 'colophon/index.html', '404.html', 'rss.xml', ...CV_VARIANTS.map((v) => v.pdf), ...CV_VARIANTS.map((v) => `${v.path}index.html`)]) {
    assert.ok(existsSync(join(dist, p)), `missing ${p}`);
  }
});

test('pages ship no JavaScript except count.js, the print shortcut, the sticky header, the theme switch, and the lattice peel', () => {
  for (const { name, html } of pages) {
    // JSON-LD is data, not JavaScript: the browser does not run it.
    const scripts = (html.match(/<script\b[^>]*>/gi) ?? []).filter((tag) => !/type="application\/ld\+json"/.test(tag));
    for (const tag of scripts) assert.match(tag, /src="https:\/\/gc\.zgo\.at\/count\.js"|data-print-shortcut|data-nav-script|data-theme-init|data-theme-script|data-lattice-script/, `${name}: ${tag}`);
  }
});

test('every page has one print shortcut script that points to the print CV', () => {
  for (const { name, html } of pages) {
    const shortcut = html.match(/<script\b[^>]*data-print-shortcut[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
    assert.equal(shortcut.length, 1, name);
    assert.ok(shortcut[0].includes(`"${base}/cv/"`), `${name}: print CV URL`);
  }
});

test('each id is unique on its page (Shot dialogs, anchors)', () => {
  for (const { name, html } of pages) {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    assert.deepEqual(dupes, [], name);
  }
});

test('each Shot figure ends with its figcaption (valid figure content)', () => {
  for (const { name, html } of pages) {
    for (const [figure] of html.matchAll(/<figure class="shot[\s"][\s\S]*?<\/figure>/g)) {
      assert.match(figure, /<\/figcaption>\s*<\/figure>$/, name);
    }
  }
});

// The one public email: the CV alias, on the print CV pages only (the PDFs are made from them). ATS tools need a contact.
const CV_EMAIL = 'datkowski.lukasz+cv@gmail.com';

test('pages contain no email address and no phone number (private data)', () => {
  for (const { name, html } of pages) {
    const rest = CV_VARIANTS.some((v) => name === `${v.path}index.html`) ? html.replaceAll(CV_EMAIL, '') : html;
    assert.doesNotMatch(rest, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, `${name}: email`);
    assert.doesNotMatch(html, /\+?\d{2,3}[ -]?\d{3}[ -]?\d{3}[ -]?\d{3}\b/, `${name}: phone`);
  }
});

test('draft posts are not built', () => {
  const drafts = readdirSync(new URL('../src/content/blog/', import.meta.url))
    .filter((f) => /^draft:\s*true/m.test(readFileSync(new URL(`../src/content/blog/${f}`, import.meta.url), 'utf8')))
    .map((f) => f.replace(/\.md$/, ''));
  for (const slug of drafts) assert.ok(!existsSync(join(dist, 'blog', slug)), slug);
});

test('every internal link and fragment resolves', () => {
  const ids = new Map(pages.map(({ name, html }) => [name, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
  for (const { name, html } of pages) {
    for (const [, href] of html.matchAll(/\shref="([^"]+)"/g)) {
      if (/^(https?:|mailto:)/.test(href)) continue;
      const [path, hash] = href.split('#');
      const target = path ? relative(dist, join(dist, path.replace(base, ''), path.endsWith('/') ? 'index.html' : '')) : name;
      assert.ok(existsSync(join(dist, target)), `${name} → ${href}`);
      if (hash && target.endsWith('.html')) assert.ok(ids.get(target)?.has(hash), `${name} → ${href} (no #${hash})`);
    }
  }
});

test('Bitter is the only serif in the font stacks', () => {
  const css = files(dist).filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n');
  const stacks = [...css.matchAll(/(?:font-family|--font-[\w-]+)\s*:\s*([^;}]+)/g)].map((m) => m[1]);
  assert.ok(stacks.length > 0);
  for (const stack of stacks) {
    assert.doesNotMatch(stack, /Georgia|Times|Cambria|Palatino|ui-serif|(?<![\w-])serif\b/i, stack);
  }
});

// Bitter has no tabular oldstyle figures: with tabular-nums, its tnum changes the figures back to lining.
test('the serif numerals use oldstyle figures without tabular-nums', () => {
  const css = files(dist).filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const sel of ['.num', '.year', '.pnum']) {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').some((s) => s.trim() === sel));
    const decl = rules.map((m) => m[2]).join(';');
    assert.match(decl, /font-variant-numeric:\s*oldstyle-nums/, sel);
    assert.doesNotMatch(decl, /tabular-nums/, sel);
  }
});

test('the main nav links to Portfolio on every page', () => {
  for (const { name, html } of pages) {
    const nav = html.match(/<nav aria-label="Main">[\s\S]*?<\/nav>/)?.[0] ?? '';
    assert.ok(nav.includes(`href="${base}/portfolio/"`), name);
  }
  for (const p of ['portfolio/index.html', ...PROJECTS.map((id) => `portfolio/${id}/index.html`)]) assert.ok(existsSync(join(dist, p)), `missing ${p}`);
});

test('each old /sidequests/ URL redirects to its /portfolio/ URL', () => {
  assert.equal(redirects.length, OLD.length, 'only the old URLs are redirect pages');
  for (const id of OLD) {
    const html = redirects.find((p) => p.name === `sidequests/${id}index.html`)?.html ?? '';
    const target = `${base}/portfolio/${id}`;
    assert.ok(html.includes(`<meta http-equiv="refresh" content="0;url=${target}">`), `sidequests/${id}`);
  }
});

test('the portfolio says that it holds personal projects, not client work', () => {
  const html = pages.find((p) => p.name === 'portfolio/index.html')?.html ?? '';
  assert.match(html, /Personal projects/);
  assert.match(html, /not client work/);
});

test('the header logo and the favicon are the fat brandmark', () => {
  const fat = 'M60.3,12.5C73.9,12.6';
  const icon = readFileSync(join(dist, 'favicon.svg'), 'utf8');
  assert.ok(icon.includes(fat), 'favicon');
  assert.doesNotMatch(icon, /<rect/, 'favicon has no tile');
  for (const { name, html } of pages) {
    const brand = html.match(/<a class="brand"[\s\S]*?<\/a>/)?.[0];
    if (brand) assert.ok(brand.includes(fat), name);
  }
});

test('every page has the theme switch, hidden until JS shows it', () => {
  for (const { name, html } of pages) {
    const sw = html.match(/<button\b[^>]*data-theme-switch[^>]*>/gi) ?? [];
    assert.equal(sw.length, 1, name);
    assert.match(sw[0], /\shidden[\s>]/, `${name}: hidden`);
    assert.match(sw[0], /role="switch"/, `${name}: role`);
    const head = html.slice(0, html.indexOf('</head>'));
    assert.ok(head.includes('data-theme-init'), `${name}: saved theme applies in <head>`);
  }
});

test('each portfolio project links its source in the intro and jumps to "Try it"', () => {
  for (const id of ['lato-var', 'vitraj', 'font-analysis', 'precog', 'kindle-writer']) {
    const html = pages.find((p) => p.name === `portfolio/${id}/index.html`)?.html ?? '';
    const links = html.match(/<ul class="head-links"[^>]*>.*?<\/ul>/s)?.[0] ?? '';
    assert.match(links, /href="https:\/\/github\.com\/usqr\//, id);
    assert.match(links, /href="#try"/, id);
    assert.match(html, /id="try"/, id);
  }
});

test('the Fontgauge commit chart marks the first day and the 9 Dec peak', () => {
  const html = pages.find((p) => p.name === 'portfolio/font-analysis/index.html')?.html ?? '';
  const marked = [...html.matchAll(/<tr class="is-mark"[^>]*title="([^":]+): \d+ commits?"/g)].map((m) => m[1]);
  assert.deepEqual(marked, ['16 Mar', '9 Dec']);
});

test('the Fontgauge commit chart gaps have no tooltip, and the note total is the sum of the rows', () => {
  const html = pages.find((p) => p.name === 'portfolio/font-analysis/index.html')?.html ?? '';
  const gaps = [...html.matchAll(/<tr class="is-gap"([^>]*)>/g)];
  assert.equal(gaps.length, 3);
  for (const [, attrs] of gaps) assert.doesNotMatch(attrs, /title=/);
  const values = [...html.matchAll(/title="[^":]+: (\d+) commits?"/g)].map((m) => Number(m[1]));
  const total = values.reduce((n, v) => n + v, 0);
  assert.match(html, new RegExp(`<figcaption>${total} commits: `));
});

test('the Fontgauge commit chart uses the singular unit for 1, and each gap tells its dates', () => {
  const html = pages.find((p) => p.name === 'portfolio/font-analysis/index.html')?.html ?? '';
  assert.match(html, /title="18 Mar: 1 commit"/);
  assert.doesNotMatch(html, /title="[^"]*: 1 commits"/);
  const gaps = [...html.matchAll(/<tr class="is-gap"[^>]*>.*?<span class="sr-only">([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.deepEqual(gaps, ['gap: no commits from 19 Mar to 17 Nov', 'gap: no commits from 21 to 26 Nov', 'gap: no commits from 2 to 7 Dec']);
});

test('the Fontgauge commit chart gives screen readers the full date when the label shows only the day', () => {
  const html = pages.find((p) => p.name === 'portfolio/font-analysis/index.html')?.html ?? '';
  assert.match(html, /<th scope="row"[^>]*><span class="sr-only">17 Mar<\/span><span aria-hidden="true">17<\/span><\/th>/);
});

test('no chart tooltip on any page shows the plural unit for the value 1', () => {
  for (const { name, html } of pages) assert.doesNotMatch(html, /title="[^"]*: 1 (commits|glyphs|lines)"/, name);
});

test('the Fontgauge history paragraph takes its gap lengths from the chart rows', () => {
  const html = pages.find((p) => p.name === 'portfolio/font-analysis/index.html')?.html ?? '';
  assert.match(html, /Eight months separate the first burst from the second\. The third burst followed it after one week\./);
});

test('the print CV links the website', () => {
  const html = pages.find((p) => p.name === 'cv/index.html')?.html ?? '';
  assert.match(html, new RegExp(`Website: <a href="https://[^"/]+${base}/">`));
});

test('the PDF CV links download the file', () => {
  for (const name of ['index.html', 'colophon/index.html', ...CV_VARIANTS.map((v) => `${v.path}index.html`)]) {
    const html = pages.find((p) => p.name === name)?.html ?? '';
    for (const { pdf } of CV_VARIANTS) {
      const links = html.match(new RegExp(`<a [^>]*href="${base}/${pdf}"[^>]*>`, 'g')) ?? [];
      assert.ok(links.length > 0, `${name}: ${pdf}`);
      for (const a of links) assert.match(a, /\sdownload[\s>=]/, name);
    }
  }
});

test('each print CV version has its own headline', () => {
  for (const v of CV_VARIANTS) {
    const html = pages.find((p) => p.name === `${v.path}index.html`)?.html ?? '';
    assert.ok(html.includes(`<p class="hybrid">${v.headline.join(' · ')}</p>`), v.id);
  }
});

test('the home page has schema.org Person data, without email or phone', () => {
  const html = pages.find((p) => p.name === 'index.html')?.html ?? '';
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const person = JSON.parse(blocks[0][1]);
  assert.equal(person['@type'], 'Person');
  assert.equal(person.name, 'Łukasz Datkowski');
  assert.equal(person.address.addressLocality, 'Warsaw');
  assert.ok(person.jobTitle && person.worksFor?.name, 'current role');
  assert.ok(person.knowsAbout.includes('JavaScript'));
  assert.ok(person.sameAs.some((h) => h.includes('linkedin.com')));
  assert.equal(person.email, undefined);
  assert.equal(person.telephone, undefined);
});

test('each print CV ends with the consent clause in Polish (klauzula RODO)', () => {
  for (const v of CV_VARIANTS) {
    const html = pages.find((p) => p.name === `${v.path}index.html`)?.html ?? '';
    const consent = html.match(/<p class="consent" lang="pl">([^<]+)<\/p>/);
    assert.ok(consent, v.id);
    assert.match(consent[1], /^Wyrażam zgodę na przetwarzanie moich danych osobowych.*\(RODO\)\.$/);
    // Last text of the CV: after Languages, so ATS tools read it last.
    assert.ok(html.indexOf(consent[0]) > html.indexOf('id="p-lang"'), v.id);
  }
});

test('the LatoVar page preloads the italic file in its head: the Project layout passes the head slot to Base', () => {
  const html = readFileSync(join(dist, 'portfolio/lato-var/index.html'), 'utf8');
  const end = html.indexOf('</head>');
  assert.ok(end > 0, 'the page has a head');
  const href = html.slice(0, end).match(/<link rel="preload" href="([^"]*latovar-italic\.[\w-]+\.woff2)" as="font" type="font\/woff2" crossorigin>/)?.[1];
  assert.ok(href, 'the italic preload is in the head');
  // The preload is the file of the italic @font-face, or the browser downloads the font two times.
  const css = files(dist).filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n');
  assert.match(css, new RegExp(`font-style:italic;[^}]*url\\(${href.replace(/[.]/g, '\\.')}\\)`));
});
