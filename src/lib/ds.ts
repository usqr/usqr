// Pure helpers for the web design system page: read the tokens from CSS text and the component docs from .astro source.
// No Astro imports, so node --test can load this file.

export interface Token {
  /** Without the leading dashes: "space-4" for --space-4. */
  name: string;
  value: string;
  /** The comment after the declaration on the same line. */
  note?: string;
  /** The last comment line before the declaration in its block. */
  group?: string;
}

export interface CssBlock {
  selector: string;
  /** The at-rule around the block, for example "@media (min-width: 768px)". */
  media?: string;
  tokens: Token[];
}

const COMMENT_LINE = /^\s*\/\*\s*(.*?)\s*\*\/\s*$/;
const DECL = /--([\w-]+)\s*:\s*([^;]+);(?:\s*\/\*\s*(.*?)\s*\*\/)?/g;

/** The at-rule that contains the position, for example "@media (min-width: 768px)". Only one level of nesting. */
function atRuleAt(css: string, index: number): string | undefined {
  const before = css.slice(0, index);
  const depth = (before.match(/\{/g)?.length ?? 0) - (before.match(/\}/g)?.length ?? 0);
  if (depth === 0) return undefined;
  const at = before.lastIndexOf('@');
  return before.slice(at, before.indexOf('{', at)).trim();
}

/** The innermost rule blocks of a stylesheet with their custom properties. A block in @media keeps its own selector. */
export function parseBlocks(css: string): CssBlock[] {
  const blocks: CssBlock[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, selector, body] = match;
    const index = match.index ?? 0;
    let group: string | undefined;
    const tokens: Token[] = [];
    for (const line of body.split('\n')) {
      const heading = line.match(COMMENT_LINE);
      if (heading) {
        group = heading[1];
        continue;
      }
      for (const [, name, value, note] of line.matchAll(DECL)) tokens.push({ name, value: value.trim(), note, group });
    }
    if (tokens.length === 0) continue;
    const media = atRuleAt(css, index);
    blocks.push({ selector: selector.replace(/\/\*[\s\S]*?\*\//g, '').trim(), media, tokens });
  }
  return blocks;
}

/** The tokens of the first block with this selector outside at-rules. With `has`, only a block that declares that token. */
export function blockTokens(blocks: CssBlock[], selector: string, has?: string): Token[] {
  return blocks.find((b) => b.selector === selector && !b.media && (!has || b.tokens.some((t) => t.name === has)))?.tokens ?? [];
}

export function tokensOf(css: string, selector: string, has?: string): Token[] {
  return blockTokens(parseBlocks(css), selector, has);
}

/** Replaces each var(--x) with the value of x from the first map that has it. Unknown names stay. */
export function resolveValue(value: string, ...maps: Record<string, string>[]): string {
  let out = value;
  for (let i = 0; i < 5 && out.includes('var(--'); i++) {
    out = out.replace(/var\(--([\w-]+)\)/g, (m, name: string) => maps.find((map) => name in map)?.[name] ?? m);
  }
  return out;
}

export type TokenKind = 'color' | 'space' | 'size' | 'font' | 'weight' | 'radius' | 'shadow' | 'motion' | 'other';

/** What a token controls, from its name and value. The DS page draws a preview for each kind. */
export function tokenKind({ name, value }: Pick<Token, 'name' | 'value'>): TokenKind {
  if (/^(elev|focus-ring)/.test(name)) return 'shadow';
  if (/^font-/.test(name)) return 'font';
  if (/^w-/.test(name) || name === 'body-weight') return 'weight';
  if (/^(radius|corner)/.test(name)) return 'radius';
  if (/^(space-|gutter$|col-gap$|deep-head$|usq$)/.test(name)) return 'space';
  if (/^(text-(xs|sm|md|lg|xl|2xl)$|s\d$)/.test(name)) return 'size';
  if (/^(motion|ease)/.test(name)) return 'motion';
  if (/^(#|rgba?\()/.test(value) || /^var\(--usqr-[\w-]+\)$/.test(value) || name.startsWith('usqr-')) return 'color';
  return 'other';
}

export interface Prop {
  name: string;
  type: string;
  optional: boolean;
  doc?: string;
}

export interface ComponentDoc {
  name: string;
  /** The comment lines at the top of the frontmatter. */
  description: string;
  props: Prop[];
  /** Named slots and the default slot, in source order. */
  slots: string[];
}

/** The text between the braces that start at `open`. */
function braced(src: string, open: number): string {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) return src.slice(open + 1, i);
  }
  return '';
}

/** Splits a Props body into members at ; and line ends outside brackets. */
function members(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of body) {
    if ('{[(<'.includes(ch)) depth++;
    if ('}])>'.includes(ch)) depth--;
    if (depth === 0 && (ch === ';' || ch === '\n')) {
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

export function parseProps(src: string): Prop[] {
  const start = src.search(/interface Props\s*\{/);
  if (start < 0) return [];
  const props: Prop[] = [];
  let doc: string | undefined;
  for (const m of members(braced(src, src.indexOf('{', start)))) {
    const comment = m.match(/^\/\*\*?\s*(.*?)\s*\*\/$/) ?? m.match(/^\/\/\s*(.*)$/);
    if (comment) {
      doc = comment[1];
      continue;
    }
    const prop = m.match(/^(\w+)(\?)?\s*:\s*([\s\S]+)$/);
    if (prop) props.push({ name: prop[1], optional: Boolean(prop[2]), type: prop[3].trim(), doc });
    doc = undefined;
  }
  return props;
}

/** Name, description, props, and slots of one .astro component. */
export function describeComponent(name: string, src: string): ComponentDoc {
  const front = src.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const lead = front.match(/^(\/\/.*\n?)+/)?.[0] ?? '';
  const description = lead.split('\n').map((l) => l.replace(/^\/\/\s?/, '').trim()).filter(Boolean).join(' ');
  const template = src.slice(front.length + 8);
  const slots = [...new Set([...template.matchAll(/<slot(?:\s+name="([\w-]+)")?/g)].map((m) => m[1] ?? 'default'))];
  return { name, description, props: parseProps(front), slots };
}

/** "/src/pages/blog/[slug].astro" → "/blog/[slug]/", "/src/pages/index.astro" → "/", 404 → "/404.html". Other files: the path under src/. */
export function routeOf(file: string): string {
  const page = file.match(/\/pages\/(.*)\.astro$/);
  if (!page) return file.replace(/^.*\/src\//, '');
  const path = page[1].replace(/(^|\/)index$/, '');
  if (path === '404') return '/404.html';
  return path ? `/${path}/` : '/';
}

/** The files whose source uses the component as a tag: <Name or <Name/. */
export function usedIn(name: string, files: Record<string, string>): string[] {
  const tag = new RegExp(`<${name}[\\s/>]`);
  return Object.entries(files)
    .filter(([, src]) => tag.test(src))
    .map(([file]) => file)
    .sort();
}

export interface TokenRow extends Token {
  kind: TokenKind;
  /** The value in the dark theme, when it is different. */
  dark?: string;
  /** Values on wider screens: [label, value], for example ["≥768px", "2rem"]. */
  wider: [string, string][];
}

/** Token name → value. */
export const toMap = (tokens: Token[]) => Object.fromEntries(tokens.map((t) => [t.name, t.value]));

/** One row for each base token, with its dark value and its values in min-width media blocks. */
export function tokenRows(base: Token[], dark: Token[] = [], media: CssBlock[] = []): TokenRow[] {
  const darkMap = toMap(dark);
  return base.map((t) => ({
    ...t,
    kind: tokenKind(t),
    dark: darkMap[t.name] !== undefined && darkMap[t.name] !== t.value ? darkMap[t.name] : undefined,
    wider: media.flatMap((b) => {
      const value = b.tokens.find((m) => m.name === t.name)?.value;
      const width = b.media?.match(/min-width:\s*([\w.]+)/)?.[1];
      return value && width ? [[`≥${width}`, value] as [string, string]] : [];
    }),
  }));
}

/** Rows grouped by their group comment, in source order. */
export function groupRows(rows: TokenRow[], fallback: string): { group: string; rows: TokenRow[] }[] {
  const groups = new Map<string, TokenRow[]>();
  for (const row of rows) {
    const key = row.group ?? fallback;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([group, list]) => ({ group, rows: list }));
}
