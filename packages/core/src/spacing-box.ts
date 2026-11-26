/** Logical sides used by CSS shorthand in block-start, inline-end, block-end, inline-start order. */
export const BOX_SPACING_SIDES = ['blockStart', 'inlineEnd', 'blockEnd', 'inlineStart'] as const;

export type BoxSpacingSide = (typeof BOX_SPACING_SIDES)[number];

export type BoxSpacingValues = Record<BoxSpacingSide, string>;

export interface BoxSpacingState {
  margin: string | null;
  padding: string | null;
}

export interface BoxSpacingOptions {
  /** Margins may be negative; padding may not. Defaults to true. */
  allowNegative?: boolean;
}

const TOKEN = /^-?(?:\d+|\d*\.\d+)(?:px|rem|em|%)$/;
const ZERO = '0';

function isToken(value: string, allowNegative: boolean): boolean {
  if (value === ZERO) return true;
  if (!TOKEN.test(value)) return false;
  return allowNegative || !value.startsWith('-');
}

/**
 * Validates and canonicalizes a CSS-style box shorthand (`top right bottom left` in logical order:
 * block-start, inline-end, block-end, inline-start). Returns four space-separated values or null
 * when the input is empty or invalid.
 */
export function normalizeBoxSpacing(
  value: unknown,
  options: BoxSpacingOptions = {},
): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') return null;

  const allowNegative = options.allowNegative ?? true;
  const tokens = value.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 4) return null;
  if (!tokens.every((token) => isToken(token, allowNegative))) return null;

  const [blockStart, inlineEnd = blockStart, blockEnd = blockStart, inlineStart = inlineEnd] =
    tokens;

  return [blockStart, inlineEnd, blockEnd, inlineStart].join(' ');
}

/** Expands a normalized shorthand into its four logical sides. */
export function parseBoxSpacing(value: string | null | undefined): BoxSpacingValues | null {
  const normalized = normalizeBoxSpacing(value);
  if (!normalized) return null;

  const [blockStart, inlineEnd, blockEnd, inlineStart] = normalized.split(' ') as [
    string,
    string,
    string,
    string,
  ];

  return { blockStart, inlineEnd, blockEnd, inlineStart };
}

/** Builds a shorthand from partial side values, defaulting missing sides to zero. */
export function formatBoxSpacing(values: Partial<BoxSpacingValues>): string | null {
  const sides = BOX_SPACING_SIDES.map((side) => values[side] ?? ZERO);

  return normalizeBoxSpacing(sides.join(' '));
}

export function isBoxSpacingKind(value: unknown): value is 'margin' | 'padding' {
  return value === 'margin' || value === 'padding';
}
