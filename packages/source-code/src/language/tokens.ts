/** Tadditor CSS custom properties exposed for theming, with short hints for completions. */
export interface ThemeToken {
  name: `--td-${string}`;
  description: string;
}

export const THEME_TOKENS: readonly ThemeToken[] = [
  { name: '--td-color-primary', description: 'Primary accent color.' },
  { name: '--td-color-primary-soft', description: 'Soft primary background.' },
  { name: '--td-color-text', description: 'Default text color.' },
  { name: '--td-color-muted', description: 'Secondary text color.' },
  { name: '--td-color-surface', description: 'Toolbar and panel surface.' },
  { name: '--td-color-bg', description: 'Editor background.' },
  { name: '--td-color-border', description: 'Borders and separators.' },
  { name: '--td-color-danger', description: 'Destructive actions and errors.' },
  { name: '--td-color-warning', description: 'Warnings and unsupported markup.' },
  { name: '--td-color-red', description: 'Red palette color.' },
  { name: '--td-color-orange', description: 'Orange palette color.' },
  { name: '--td-color-yellow', description: 'Yellow palette color.' },
  { name: '--td-color-green', description: 'Green palette color.' },
  { name: '--td-color-blue', description: 'Blue palette color.' },
  { name: '--td-color-purple', description: 'Purple palette color.' },
  { name: '--td-color-gray', description: 'Gray palette color.' },
  { name: '--td-highlight-red', description: 'Red highlight background.' },
  { name: '--td-highlight-orange', description: 'Orange highlight background.' },
  { name: '--td-highlight-yellow', description: 'Yellow highlight background.' },
  { name: '--td-highlight-green', description: 'Green highlight background.' },
  { name: '--td-highlight-blue', description: 'Blue highlight background.' },
  { name: '--td-highlight-purple', description: 'Purple highlight background.' },
  { name: '--td-highlight-gray', description: 'Gray highlight background.' },
  { name: '--td-font-sans', description: 'UI and body font stack.' },
  { name: '--td-font-mono', description: 'Monospace font stack.' },
  { name: '--td-space-1', description: 'Smallest spacing step.' },
  { name: '--td-space-2', description: 'Small spacing step.' },
  { name: '--td-space-3', description: 'Medium spacing step.' },
  { name: '--td-space-4', description: 'Large spacing step.' },
  { name: '--td-space-5', description: 'Largest spacing step.' },
  { name: '--td-space-scale', description: 'Multiplier applied to spacing steps.' },
  { name: '--td-block-gap', description: 'Vertical gap between blocks.' },
  { name: '--td-radius-sm', description: 'Small corner radius.' },
  { name: '--td-radius-md', description: 'Medium corner radius.' },
  { name: '--td-shadow-md', description: 'Popover and menu shadow.' },
  { name: '--td-image-resize-cursor', description: 'Cursor used by image resize handles.' },
];

const TOKEN_BY_NAME = new Map(THEME_TOKENS.map((token) => [token.name, token]));

const TOKEN_PATTERN = /--td-[\w-]*/g;

/** Finds the theme token that starts at or contains the offset, if any. */
export function themeTokenAt(text: string, offset: number): ThemeToken | null {
  const start = Math.max(0, offset - 120);
  const window = text.slice(start, Math.min(text.length, offset + 120));
  TOKEN_PATTERN.lastIndex = 0;

  for (let match = TOKEN_PATTERN.exec(window); match; match = TOKEN_PATTERN.exec(window)) {
    const tokenStart = start + match.index;
    const tokenEnd = tokenStart + match[0].length;
    if (offset < tokenStart || offset > tokenEnd) continue;

    return TOKEN_BY_NAME.get(match[0].toLowerCase() as ThemeToken['name']) ?? null;
  }

  return null;
}

/** Returns the current word after a `--` prefix, or null when the cursor is not in a token. */
export function customPropertyWord(text: string, from: number, to: number): string | null {
  const before = text.slice(from, to);
  const match = /(?:^|[^\w-])(--[\w-]*)$/.exec(before);
  return match?.[1] ?? null;
}
