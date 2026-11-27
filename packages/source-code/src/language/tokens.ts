/** Edit2 CSS custom properties exposed for theming, with short hints for completions. */
export interface ThemeToken {
  name: `--e2-${string}`;
  description: string;
}

export const THEME_TOKENS: readonly ThemeToken[] = [
  { name: '--e2-color-primary', description: 'Primary accent color.' },
  { name: '--e2-color-primary-soft', description: 'Soft primary background.' },
  { name: '--e2-color-text', description: 'Default text color.' },
  { name: '--e2-color-muted', description: 'Secondary text color.' },
  { name: '--e2-color-surface', description: 'Toolbar and panel surface.' },
  { name: '--e2-color-bg', description: 'Editor background.' },
  { name: '--e2-color-border', description: 'Borders and separators.' },
  { name: '--e2-color-danger', description: 'Destructive actions and errors.' },
  { name: '--e2-color-warning', description: 'Warnings and unsupported markup.' },
  { name: '--e2-color-red', description: 'Red palette color.' },
  { name: '--e2-color-orange', description: 'Orange palette color.' },
  { name: '--e2-color-yellow', description: 'Yellow palette color.' },
  { name: '--e2-color-green', description: 'Green palette color.' },
  { name: '--e2-color-blue', description: 'Blue palette color.' },
  { name: '--e2-color-purple', description: 'Purple palette color.' },
  { name: '--e2-color-gray', description: 'Gray palette color.' },
  { name: '--e2-highlight-red', description: 'Red highlight background.' },
  { name: '--e2-highlight-orange', description: 'Orange highlight background.' },
  { name: '--e2-highlight-yellow', description: 'Yellow highlight background.' },
  { name: '--e2-highlight-green', description: 'Green highlight background.' },
  { name: '--e2-highlight-blue', description: 'Blue highlight background.' },
  { name: '--e2-highlight-purple', description: 'Purple highlight background.' },
  { name: '--e2-highlight-gray', description: 'Gray highlight background.' },
  { name: '--e2-font-sans', description: 'UI and body font stack.' },
  { name: '--e2-font-mono', description: 'Monospace font stack.' },
  { name: '--e2-space-1', description: 'Smallest spacing step.' },
  { name: '--e2-space-2', description: 'Small spacing step.' },
  { name: '--e2-space-3', description: 'Medium spacing step.' },
  { name: '--e2-space-4', description: 'Large spacing step.' },
  { name: '--e2-space-5', description: 'Largest spacing step.' },
  { name: '--e2-space-scale', description: 'Multiplier applied to spacing steps.' },
  { name: '--e2-block-gap', description: 'Vertical gap between blocks.' },
  { name: '--e2-radius-sm', description: 'Small corner radius.' },
  { name: '--e2-radius-md', description: 'Medium corner radius.' },
  { name: '--e2-shadow-md', description: 'Popover and menu shadow.' },
  { name: '--e2-image-resize-cursor', description: 'Cursor used by image resize handles.' },
];

const TOKEN_BY_NAME = new Map(THEME_TOKENS.map((token) => [token.name, token]));

const TOKEN_PATTERN = /--e2-[\w-]*/g;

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
