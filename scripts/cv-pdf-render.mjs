// Renders the print CV page to a PDF. Used by the build (cv-pdf.mjs) and by the dev server.
// Size, margins, and the running footer come from @page in src/styles/print.css.

/** The file name of the PDF CV, at the site root. The links use `download`, so the browser saves the file. */
export const CV_PDF = 'Datkowski_Lukasz_CV.pdf';

const trim = (base) => base.replace(/\/$/, '');

/** The LatoVar weights that the print CV uses, as static files. scripts/build-fonts.sh makes them. */
export const PDF_WEIGHTS = [300, 400, 700];

/** The Bitter weights that the print CV uses (--w-serif, --w-serif-bold), as static files. */
export const PDF_SERIF_WEIGHTS = [485, 715];

/** The PDF title. ATS tools and PDF viewers show it, so it says who and what, not "Print CV". */
export const PDF_TITLE = 'Łukasz Datkowski — CV — Senior Frontend Developer, UX Designer';

/**
 * CSS for the PDF: static LatoVar instances as data URLs, in their own family. Chromium embeds a variable font
 * in a PDF as Type 3 glyph drawings, but a static font as a real TrueType font. A static face in the family
 * "LatoVar" does not help: for weight 300, Chromium still selects the variable face.
 */
export async function pdfFontCss() {
  const { readFile } = await import('node:fs/promises');
  const face = async (family, file, w) => {
    const data = await readFile(new URL(`./pdf-fonts/${file}-${w}.woff2`, import.meta.url));
    return `@font-face { font-family: "${family}"; font-style: normal; font-weight: ${w}; src: url(data:font/woff2;base64,${data.toString('base64')}) format("woff2"); }`;
  };
  // Bitter is variable too. As Type 3 fonts, the headings lose their font box, and some parsers drop Type 3 text.
  const faces = await Promise.all([
    ...PDF_WEIGHTS.map((w) => face('LatoVar PDF', 'latovar', w)),
    ...PDF_SERIF_WEIGHTS.map((w) => face('Bitter PDF', 'bitter', w)),
  ]);
  return `${faces.join('\n')}\n:root { --font-sans: "LatoVar PDF", "LatoVar", system-ui, sans-serif !important;`
    + ` --font-serif: "Bitter PDF", "Bitter", system-ui, sans-serif !important; }`;
}

/** Open the print CV at `url` and return the PDF bytes. */
export async function renderCvPdf(url) {
  // Lazy import: astro.config loads this file, and playwright is only a dev dependency.
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    if (!response?.ok()) throw new Error(`CV page failed: ${response?.status()} ${url}`);
    await page.emulateMedia({ media: 'print' });
    await page.addStyleTag({ content: await pdfFontCss() });
    // Wait for the fonts, so that the PDF uses LatoVar and Bitter and not the fallback.
    await page.evaluate(() => document.fonts.ready);
    // Chromium writes the document title as the PDF title.
    await page.evaluate((title) => { document.title = title; }, PDF_TITLE);
    // tagged: a structure tree (headings, lists) for parsers and screen readers. outline: bookmarks from the headings.
    return await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  } finally {
    await browser.close();
  }
}

/** The CV page URL on a server at `origin`, for example http://localhost:4321. */
export function cvUrl(origin, base = process.env.BASE ?? '/usqr') {
  return new URL(`${trim(base)}/cv/`, origin).href;
}

/** True for a request to the PDF path that the build makes: <base>/CV_PDF, with or without a query. */
export function isCvPdfPath(url, base) {
  return (url ?? '').split('?')[0] === `${trim(base)}/${CV_PDF}`;
}

/** Connect middleware for the dev server: render the PDF from the live /cv/ page. */
function cvPdfHandler(getBase, https) {
  return async (req, res, next) => {
    // Vite removes the base from req.url. originalUrl keeps the full path.
    if (!isCvPdfPath(req.originalUrl ?? req.url, getBase())) return next();
    try {
      const origin = `http${https ? 's' : ''}://${req.headers.host ?? 'localhost'}`;
      const pdf = await renderCvPdf(cvUrl(origin, getBase()));
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'no-store');
      res.end(pdf);
    } catch (err) {
      next(err);
    }
  };
}

/** Astro integration: in `astro dev`, serve <base>/CV_PDF as the build does. */
export function cvPdfDev() {
  let base = '/';
  return {
    name: 'cv-pdf-dev',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base;
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(cvPdfHandler(() => base, Boolean(server.config.server.https)));
      },
    },
  };
}
