// The design system, read from the source files at build time (Vite globs and ?raw imports).
// The parsing is in lib/ds.ts, so node --test can test it without Vite.
import tokensCss from '../styles/tokens.css?raw';
import siteCss from '../styles/site.css?raw';
import { blockGroups } from '../data/ds';
import { blockTokens, describeComponent, groupRows, parseBlocks, routeOf, tokenRows, toMap, usedIn, type ComponentDoc, type CssBlock } from './ds';

const components = import.meta.glob<string>('/src/components/*.astro', { query: '?raw', import: 'default', eager: true });
const layouts = import.meta.glob<string>('/src/layouts/*.astro', { query: '?raw', import: 'default', eager: true });
const pages = import.meta.glob<string>('/src/pages/**/*.astro', { query: '?raw', import: 'default', eager: true });

const nameOf = (file: string) => file.replace(/^.*\//, '').replace(/\.astro$/, '');
/** The DS page files use each component as an example, so they do not count as a use. */
const isDsFile = (file: string) => /\/(Ds\w+\.astro|web\.astro)$/.test(file);
const users = Object.fromEntries(Object.entries({ ...pages, ...layouts, ...components }).filter(([file]) => !isDsFile(file)));

export interface ComponentEntry {
  doc: ComponentDoc;
  /** The path under src/, for example components/Kicker.astro. */
  file: string;
  used: string[];
}

const entry = ([file, src]: [string, string]): ComponentEntry => {
  const name = nameOf(file);
  return { doc: describeComponent(name, src), file: file.replace(/^\/src\//, ''), used: usedIn(name, users).filter((f) => f !== file).map(routeOf) };
};

export const componentEntries: Record<string, ComponentEntry> = Object.fromEntries(Object.entries(components).map((f) => [nameOf(f[0]), entry(f)]));
export const layoutEntries: Record<string, ComponentEntry> = Object.fromEntries(Object.entries(layouts).map((f) => [nameOf(f[0]), entry(f)]));

const tokenBlocks = parseBlocks(tokensCss);
const siteBlocks = parseBlocks(siteCss);
const media = (blocks: CssBlock[], selector: string) => blocks.filter((b) => b.media && b.selector.split(/\s*,\s*/).includes(selector));

const dark = [...blockTokens(tokenBlocks, ':root[data-theme="dark"]'), ...blockTokens(siteBlocks, ':root[data-theme="dark"]')];
const themeHooks = blockTokens(siteBlocks, ':root', 'body-weight');
const layout = blockTokens(siteBlocks, ':root', 'gutter');
const scale = blockTokens(siteBlocks, 'body', 's1');

/** Token tables: tokens.css by its group comments, then the layout and type scale of site.css. */
export const tokenTables = [
  ...groupRows(tokenRows(blockTokens(tokenBlocks, ':root'), dark), 'Tokens').map((g) => ({ ...g, file: 'tokens.css' })),
  { group: 'Theme hooks', file: 'site.css', rows: tokenRows(themeHooks, dark) },
  { group: 'Layout', file: 'site.css', rows: tokenRows(layout, [], media(siteBlocks, ':root')) },
  { group: 'Type scale (on body)', file: 'site.css', rows: tokenRows(scale, [], media(siteBlocks, 'body')) },
];

/** Name → value maps for the var() references in color previews. */
export const lightValues = toMap([...blockTokens(tokenBlocks, ':root'), ...themeHooks, ...layout]);
export const darkValues = toMap(dark);

export const counts = {
  tokens: tokenTables.reduce((n, t) => n + t.rows.length, 0),
  components: Object.keys(componentEntries).length,
  layouts: Object.keys(layoutEntries).length,
  blocks: blockGroups.reduce((n, g) => n + g.blocks.length, 0),
};
