// Makes dist/<pdf> from each print CV page (/cv/, /cv/ux/) with its print stylesheet.
// Runs after `astro build`. Needs Chromium: `pnpm exec playwright install chromium`.
import { writeFile } from 'node:fs/promises';
import { preview } from 'astro';
import { CV_VARIANTS, cvUrl, renderCvPdf } from './cv-pdf-render.mjs';

const server = await preview({ logLevel: 'warn' });
try {
  for (const v of CV_VARIANTS) {
    await writeFile(`dist/${v.pdf}`, await renderCvPdf(cvUrl(`http://localhost:${server.port}`, undefined, v.path), v.title));
    console.log(`${v.pdf}: done`);
  }
} finally {
  await server.stop();
}
