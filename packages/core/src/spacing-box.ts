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

export const BREAKPOINT_KEYS = ['sm', 'md', 'lg', 'xl'] as const;

export type BreakpointKey = (typeof BREAKPOINT_KEYS)[number];

/** Editor-width thresholds, in CSS pixels. */
export const DEFAULT_BREAKPOINTS: Readonly<Record<BreakpointKey, number>> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

export type BreakpointMap = Record<BreakpointKey, number>;

export function isBreakpointKey(value: unknown): value is BreakpointKey {
  return typeof value === 'string' && (BREAKPOINT_KEYS as readonly string[]).includes(value);
}

/**
 * Merges partial breakpoint overrides with the defaults and validates that thresholds are positive
 * integers in ascending order. Throws a RangeError for values the stylesheet cannot use.
 */
export function resolveBreakpoints(input?: Partial<Record<string, number>> | null): BreakpointMap {
  const resolved = { ...DEFAULT_BREAKPOINTS };

  if (input != null) {
    if (typeof input !== 'object' || Array.isArray(input)) {
      throw new RangeError('Breakpoints must be an object such as { sm: 640, md: 768 }.');
    }

    for (const [key, value] of Object.entries(input)) {
      if (!isBreakpointKey(key)) {
        throw new RangeError(`Unknown breakpoint "${key}". Expected sm, md, lg or xl.`);
      }
      if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
        throw new RangeError(`Breakpoint "${key}" must be a positive integer (pixels).`);
      }
      resolved[key] = value;
    }
  }

  let previous = 0;
  for (const key of BREAKPOINT_KEYS) {
    if (resolved[key] <= previous) {
      throw new RangeError('Breakpoints must increase from sm to xl.');
    }
    previous = resolved[key];
  }

  return resolved;
}

export const BLOCK_WIDTH_TOKENS = ['full', 'narrow', 'wide'] as const;

export type BlockWidthToken = (typeof BLOCK_WIDTH_TOKENS)[number];

const WIDTH_TOKEN = /^(?:\d+|\d*\.\d+)(?:px|rem|em|%)$/;

export type BlockWidthValue = BlockWidthToken | string;

/** Validates a block width: a named token or a positive length such as `48rem` or `600px`. */
export function normalizeBlockWidth(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if ((BLOCK_WIDTH_TOKENS as readonly string[]).includes(trimmed)) return trimmed;
  if (!WIDTH_TOKEN.test(trimmed)) return null;

  return Number.parseFloat(trimmed) > 0 ? trimmed : null;
}

export function isBlockWidthToken(value: unknown): value is BlockWidthToken {
  return typeof value === 'string' && (BLOCK_WIDTH_TOKENS as readonly string[]).includes(value);
}

/** Named max-width values used by generated styles. */
export const BLOCK_WIDTH_MAX: Readonly<Record<'narrow' | 'wide', string>> = {
  narrow: '48rem',
  wide: '72rem',
};

/** Builds the attribute name for a box spacing value at a breakpoint (`margin` or `marginSm`). */
export function boxSpacingAttr(
  kind: 'margin' | 'padding',
  breakpoint?: BreakpointKey | null,
): string {
  if (!breakpoint) return kind;
  return `${kind}${breakpoint[0]!.toUpperCase()}${breakpoint.slice(1)}`;
}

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
