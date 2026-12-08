// Blocks of the web design system: CSS patterns that have no component. The DS page lists them.
// tests/ds.test.ts fails when a selector is not in its file, so this list cannot go out of date in silence.

export interface Block {
  /** The class selector, for example ".copy". */
  selector: string;
  file: 'site.css' | 'blocks.css' | 'figures.css' | 'brandbook.css' | 'print.css';
  use: string;
}

export const blockGroups: { group: string; blocks: Block[] }[] = [
  {
    group: 'Layout',
    blocks: [
      { selector: '.wrap', file: 'site.css', use: 'The page width (75rem) with the gutter on the two sides.' },
      { selector: '.mgrid', file: 'site.css', use: 'Inner pages from 1024px: margin column : text column = 1 : 2.414. Children go in the text column.' },
      { selector: '.m', file: 'site.css', use: 'A child of .mgrid in the margin column: kickers, section numbers, captions.' },
      { selector: '.sub', file: 'site.css', use: 'A child that spans the two columns and uses the same columns (subgrid).' },
      { selector: '.cgrid', file: 'site.css', use: 'The CV page from 1024px: 12 tracks with the lines of a 6 grid and a 4 grid.' },
      { selector: '.sec', file: 'site.css', use: 'A section: a top rule and the vertical space around it.' },
      { selector: '.pg', file: 'print.css', use: 'The root-2 grid of the print CV: margin column, gap, text column in mm.' },
    ],
  },
  {
    group: 'Text',
    blocks: [
      { selector: '.copy', file: 'blocks.css', use: 'A text column: the reading measure and the vertical rhythm. An h3 starts a group.' },
      { selector: '.lede', file: 'site.css', use: 'The first paragraph under the h1 of a page.' },
      { selector: '.standfirst', file: 'site.css', use: 'A large serif statement with a thick gold rule at its start.' },
      { selector: '.note', file: 'blocks.css', use: 'Small secondary text: a comment on the section, a source, a warning.' },
      { selector: '.bullets', file: 'blocks.css', use: 'Square bullets with quiet markers.' },
      { selector: '.hl', file: 'site.css', use: 'The highlights of a role: bullets with the measure.' },
      { selector: '.num', file: 'site.css', use: 'A section number in Bitter with oldstyle figures.' },
      { selector: '.count', file: 'site.css', use: 'The meta line under a kicker: a count or a back link.' },
      { selector: '.prose', file: 'site.css', use: 'Markdown in a blog post: drop cap, small caps first line, lists.' },
      { selector: '.pull', file: 'site.css', use: 'A pull quote that starts in the margin column. Hidden on phones.' },
    ],
  },
  {
    group: 'Links',
    blocks: [
      { selector: '.more', file: 'site.css', use: 'A bold link alone on its line, with a 44px target.' },
      { selector: '.post-link', file: 'site.css', use: 'A title link that fills its line, with a 44px target.' },
      { selector: '.proof', file: 'site.css', use: 'A line of bold links in the CV hero.' },
      { selector: '.skill-list', file: 'site.css', use: 'Serif links in a list with rules and an unsquare bullet.' },
    ],
  },
  {
    group: 'Brand',
    blocks: [
      { selector: '.usq', file: 'site.css', use: 'The unsquare mark: a square with one round corner. Decoration only.' },
      { selector: '.lattice', file: 'site.css', use: 'The 45° lines on a 64px tile, with one peel that opens more when you scroll. The CV hero, the inner page heads, and the footer only.' },
      { selector: '.band', file: 'site.css', use: 'The corner label on the 45° axis, scaled up. The CV hero, and smaller in the inner page heads.' },
      { selector: '.fold', file: 'blocks.css', use: 'The folded corner: a solid triangle on the top-right corner of a card. On hover with a mouse, the card moves up 2px and the fold opens more. With reduced motion, hover does not change the card.' },
    ],
  },
  {
    group: 'Utility',
    blocks: [
      { selector: '.sr-only', file: 'blocks.css', use: 'Text for screen readers only.' },
      { selector: '.tnum', file: 'site.css', use: 'Tabular oldstyle figures, for numbers in columns.' },
      { selector: '.table-scroll', file: 'site.css', use: 'A wrapper that lets a wide table scroll on its own.' },
    ],
  },
];
