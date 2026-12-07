// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { CV_VARIANTS, cvPdfDev } from './scripts/cv-pdf-render.mjs';

// GitHub Pages target. Set SITE and BASE in CI when the URL changes
// (for example, a custom domain: SITE=https://example.com BASE=/).
const base = process.env.BASE ?? '/usqr';

export default defineConfig({
  site: process.env.SITE ?? 'https://usqr.github.io',
  base,
  trailingSlash: 'always',
  // "Sidequests" became "Portfolio" on 2026-12-04. Keep the old URLs alive.
  // Astro does not add the base to a redirect target, so the target includes it.
  // If a later Astro adds the base, remove it here (tests/dist.test.mjs fails then).
  // A meta refresh drops the #fragment: an old link to a section opens the top of the page.
  redirects: Object.fromEntries(
    ['', 'brandbook/', 'lato-var/', 'font-analysis/', 'vitraj/', 'precog/', 'kindle-writer/']
      .map((id) => [`/sidequests/${id}`, `${base.replace(/\/$/, '')}/portfolio/${id}`]),
  ),
  // The other CV versions repeat /cv/ with another order: keep them out of the sitemap (duplicate content).
  integrations: [sitemap({ filter: (page) => !CV_VARIANTS.slice(1).some((v) => page.endsWith(`/${v.path}`)) }), cvPdfDev()],
});
