import OrderedMap from 'orderedmap';
import { type MarkSpec, type NodeSpec, Schema } from 'prosemirror-model';
import { addListNodes } from 'prosemirror-schema-list';
import { tableNodes } from 'prosemirror-tables';
import {
  BREAKPOINT_KEYS,
  boxSpacingAttr,
  normalizeBlockWidth,
  normalizeBoxSpacing,
} from './spacing-box';

export const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function isSafeUrl(url: string): boolean {
  if (!url) return false;

  try {
    const parsed = new URL(url, 'https://tedditor.invalid');
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

const IMAGE_DATA_URL = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|svg\+xml)(?:;[^,]*)?,/i;

/**
 * Image sources are allowed to use `http(s)`, `blob:` previews and raster (or SVG) data URLs.
 * Links stay stricter because `javascript:` works in `href`, while scripts do not run in `img`.
 */
export function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (IMAGE_DATA_URL.test(url)) return true;

  try {
    const parsed = new URL(url, 'https://tedditor.invalid');
    return (
      parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'blob:'
    );
  } catch {
    return false;
  }
}

const URL_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const OPAQUE_SCHEME = /^(?:data|blob):/i;
const BARE_HOST = /^(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,24}(?::\d+)?[/?#]/i;
const WWW_HOST = /^www\./i;

/**
 * Normalizes user-entered image sources. Authors commonly paste `example.com/cat.png` or
 * `www.example.com/cat.png`; without a scheme the browser resolves those as paths inside the host
 * application. Bare hosts get `https://`, while relative paths, data URLs and blob previews are kept
 * as-is so local development and optimistic uploads keep working.
 *
 * Returns `null` for empty or unsafe values.
 */
export function normalizeImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;

  let url = value.trim();
  if (!url) return null;

  if (!URL_SCHEME.test(url) && !OPAQUE_SCHEME.test(url) && !url.startsWith('//')) {
    if (WWW_HOST.test(url) || BARE_HOST.test(url)) url = `https://${url}`;
  }

  return isSafeImageUrl(url) ? url : null;
}

/** Spacing tokens available on block nodes. Rendered through the editor stylesheet. */
export const SPACING_VALUES = ['none', 'xs', 'sm', 'md', 'lg', 'xl'] as const;

export type SpacingValue = (typeof SPACING_VALUES)[number];

export function isSpacingValue(value: unknown): value is SpacingValue {
  return typeof value === 'string' && (SPACING_VALUES as readonly string[]).includes(value);
}

/** Attribute name used in serialized HTML so spacing survives a round-trip. */
export const SPACING_ATTR = 'data-td-spacing';
export const MARGIN_ATTR = 'data-td-margin';
export const PADDING_ATTR = 'data-td-padding';
export const BLOCK_WIDTH_ATTR = 'data-td-width';

/** Horizontal alignment tokens for paragraphs and headings. */
export const ALIGNMENT_VALUES = ['left', 'center', 'right', 'justify'] as const;

export type AlignmentValue = (typeof ALIGNMENT_VALUES)[number];

export function isAlignmentValue(value: unknown): value is AlignmentValue {
  return typeof value === 'string' && (ALIGNMENT_VALUES as readonly string[]).includes(value);
}

/** Attribute name used in serialized HTML so alignment survives a round-trip. */
export const ALIGNMENT_ATTR = 'data-td-align';

/** Images align but do not justify. */
export const IMAGE_ALIGNMENT_VALUES = ['left', 'center', 'right'] as const;

export type ImageAlignment = (typeof IMAGE_ALIGNMENT_VALUES)[number];

export function isImageAlignment(value: unknown): value is ImageAlignment {
  return typeof value === 'string' && (IMAGE_ALIGNMENT_VALUES as readonly string[]).includes(value);
}

/** Images can float so surrounding text wraps around them. */
export const IMAGE_FLOAT_VALUES = ['left', 'right'] as const;

export type ImageFloat = (typeof IMAGE_FLOAT_VALUES)[number];

export function isImageFloat(value: unknown): value is ImageFloat {
  return typeof value === 'string' && (IMAGE_FLOAT_VALUES as readonly string[]).includes(value);
}

/** Attribute name used in serialized HTML so image floats survive a round-trip. */
export const IMAGE_FLOAT_ATTR = 'data-td-float';

/** Native lazy-loading strategies supported by the image node. */
export const IMAGE_LOADING_VALUES = ['lazy', 'eager'] as const;

export type ImageLoading = (typeof IMAGE_LOADING_VALUES)[number];

export function isImageLoading(value: unknown): value is ImageLoading {
  return typeof value === 'string' && (IMAGE_LOADING_VALUES as readonly string[]).includes(value);
}

/** Trims optional text attributes and stores empty values as `null`. */
export function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** Named colors for the text color and highlight marks. The stylesheet owns the actual values. */
export const COLOR_VALUES = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'gray'] as const;

export type ColorValue = (typeof COLOR_VALUES)[number];

export function isColorValue(value: unknown): value is ColorValue {
  return typeof value === 'string' && (COLOR_VALUES as readonly string[]).includes(value);
}

/** Custom text and highlight colors are restricted to hex so generated CSS stays predictable. */
const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/;

/** A named palette token or an arbitrary hex color such as `#ff5500`. */
export type TextColorValue = ColorValue | `#${string}`;

/** Normalizes a text color to a lowercase hex value or a palette token. */
export function normalizeTextColor(value: unknown): TextColorValue | null {
  if (isColorValue(value)) return value;
  if (typeof value !== 'string') return null;

  const color = value.trim().toLowerCase();
  return HEX_COLOR_PATTERN.test(color) ? (color as TextColorValue) : null;
}

export function isTextColorValue(value: unknown): value is TextColorValue {
  return normalizeTextColor(value) !== null;
}

export const COLOR_ATTR = 'data-td-color';
export const HIGHLIGHT_ATTR = 'data-td-highlight';

/** Horizontal and vertical alignment supported on table cells. */
export const CELL_ALIGN_VALUES = ['left', 'center', 'right'] as const;
export const CELL_VALIGN_VALUES = ['top', 'middle', 'bottom'] as const;
export const CELL_BORDER_VALUES = ['none', 'strong'] as const;

export type CellAlign = (typeof CELL_ALIGN_VALUES)[number];
export type CellVAlign = (typeof CELL_VALIGN_VALUES)[number];
export type CellBorder = (typeof CELL_BORDER_VALUES)[number];

export function isCellAlign(value: unknown): value is CellAlign {
  return typeof value === 'string' && (CELL_ALIGN_VALUES as readonly string[]).includes(value);
}

export function isCellVAlign(value: unknown): value is CellVAlign {
  return typeof value === 'string' && (CELL_VALIGN_VALUES as readonly string[]).includes(value);
}

export function isCellBorder(value: unknown): value is CellBorder {
  return typeof value === 'string' && (CELL_BORDER_VALUES as readonly string[]).includes(value);
}

export const CELL_ALIGN_ATTR = 'data-td-cell-align';
export const CELL_VALIGN_ATTR = 'data-td-cell-valign';
export const CELL_BG_ATTR = 'data-td-cell-bg';
export const CELL_BORDER_ATTR = 'data-td-cell-border';
export const TABLE_HEIGHT_ATTR = 'data-td-table-height';

const spacingAttr = {
  default: null,
  validate: (value: unknown) => {
    if (value != null && !isSpacingValue(value)) {
      throw new RangeError(
        `Invalid spacing "${String(value)}". Expected one of: ${SPACING_VALUES.join(', ')}.`,
      );
    }
  },
};

const alignmentAttr = {
  default: null,
  validate: (value: unknown) => {
    if (value != null && !isAlignmentValue(value)) {
      throw new RangeError(
        `Invalid alignment "${String(value)}". Expected one of: ${ALIGNMENT_VALUES.join(', ')}.`,
      );
    }
  },
};

const marginAttr = {
  default: null,
  validate: (value: unknown) => {
    if (value != null && normalizeBoxSpacing(value) === null) {
      throw new RangeError(
        'Invalid margin. Expected one to four lengths such as "8px" or "8px 0 8px 0".',
      );
    }
  },
};

const paddingAttr = {
  default: null,
  validate: (value: unknown) => {
    if (value != null && normalizeBoxSpacing(value, { allowNegative: false }) === null) {
      throw new RangeError(
        'Invalid padding. Expected one to four non-negative lengths such as "8px" or "8px 0 8px 0".',
      );
    }
  },
};

const widthAttr = {
  default: null,
  validate: (value: unknown) => {
    if (value != null && normalizeBlockWidth(value) === null) {
      throw new RangeError(
        'Invalid width. Expected "full", "narrow", "wide" or a positive length such as "48rem".',
      );
    }
  },
};

const blockAttrs = {
  margin: marginAttr,
  padding: paddingAttr,
  width: widthAttr,
  ...Object.fromEntries(
    BREAKPOINT_KEYS.flatMap((key) => [
      [boxSpacingAttr('margin', key), marginAttr],
      [boxSpacingAttr('padding', key), paddingAttr],
    ]),
  ),
};

function readBlockAttrs(dom: HTMLElement | string): Record<string, unknown> {
  const attrs: Record<string, unknown> = {
    spacing: null,
    alignment: null,
    margin: null,
    padding: null,
    width: null,
  };

  for (const key of BREAKPOINT_KEYS) {
    attrs[boxSpacingAttr('margin', key)] = null;
    attrs[boxSpacingAttr('padding', key)] = null;
  }

  if (typeof dom === 'string') return attrs;

  const spacing = dom.getAttribute(SPACING_ATTR);
  const alignment = dom.getAttribute(ALIGNMENT_ATTR);

  attrs.spacing = isSpacingValue(spacing) ? spacing : null;
  attrs.alignment = isAlignmentValue(alignment) ? alignment : null;
  attrs.margin = normalizeBoxSpacing(dom.getAttribute(MARGIN_ATTR));
  attrs.padding = normalizeBoxSpacing(dom.getAttribute(PADDING_ATTR), { allowNegative: false });
  attrs.width = normalizeBlockWidth(dom.getAttribute(BLOCK_WIDTH_ATTR));

  for (const key of BREAKPOINT_KEYS) {
    const marginKey = boxSpacingAttr('margin', key);
    const paddingKey = boxSpacingAttr('padding', key);

    attrs[marginKey] = normalizeBoxSpacing(dom.getAttribute(`${MARGIN_ATTR}-${key}`));
    attrs[paddingKey] = normalizeBoxSpacing(dom.getAttribute(`${PADDING_ATTR}-${key}`), {
      allowNegative: false,
    });
  }

  return attrs;
}

function readDimension(value: string | null): number | null {
  if (!value) return null;

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function writeBlockAttrs(node: { attrs: Record<string, unknown> }): Record<string, string> {
  const attrs: Record<string, string> = {};

  if (isSpacingValue(node.attrs.spacing)) attrs[SPACING_ATTR] = node.attrs.spacing;
  if (isAlignmentValue(node.attrs.alignment)) attrs[ALIGNMENT_ATTR] = node.attrs.alignment;

  const margin = normalizeBoxSpacing(node.attrs.margin);
  if (margin) attrs[MARGIN_ATTR] = margin;

  const padding = normalizeBoxSpacing(node.attrs.padding, { allowNegative: false });
  if (padding) attrs[PADDING_ATTR] = padding;

  const width = normalizeBlockWidth(node.attrs.width);
  if (width) attrs[BLOCK_WIDTH_ATTR] = width;

  for (const key of BREAKPOINT_KEYS) {
    const margin = normalizeBoxSpacing(node.attrs[boxSpacingAttr('margin', key)]);
    if (margin) attrs[`${MARGIN_ATTR}-${key}`] = margin;

    const padding = normalizeBoxSpacing(node.attrs[boxSpacingAttr('padding', key)], {
      allowNegative: false,
    });
    if (padding) attrs[`${PADDING_ATTR}-${key}`] = padding;
  }

  return attrs;
}

const baseNodes: Record<string, NodeSpec> = {
  doc: { content: 'block+' },
  paragraph: {
    group: 'block',
    content: 'inline*',
    attrs: {
      spacing: spacingAttr,
      alignment: alignmentAttr,
      ...blockAttrs,
    },
    parseDOM: [{ tag: 'p', getAttrs: readBlockAttrs }],
    toDOM: (node) => ['p', writeBlockAttrs(node), 0],
  },
  heading: {
    attrs: {
      level: { default: 1 },
      spacing: spacingAttr,
      alignment: alignmentAttr,
      ...blockAttrs,
    },
    content: 'inline*',
    group: 'block',
    defining: true,
    parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({
      tag: `h${level}`,
      getAttrs: (dom: HTMLElement | string) => ({ level, ...readBlockAttrs(dom) }),
    })),
    toDOM: (node) => [`h${node.attrs.level}`, writeBlockAttrs(node), 0],
  },
  blockquote: {
    group: 'block',
    content: 'block+',
    defining: true,
    parseDOM: [{ tag: 'blockquote' }],
    toDOM: () => ['blockquote', 0],
  },
  code_block: {
    content: 'text*',
    marks: '',
    group: 'block',
    code: true,
    defining: true,
    parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
    toDOM: () => ['pre', ['code', 0]],
  },
  horizontal_rule: {
    group: 'block',
    parseDOM: [{ tag: 'hr' }],
    toDOM: () => ['hr'],
  },
  figure: {
    group: 'block',
    content: 'block+',
    defining: true,
    parseDOM: [{ tag: 'figure' }],
    toDOM: () => ['figure', 0],
  },
  figcaption: {
    group: 'block',
    content: 'inline*',
    defining: true,
    parseDOM: [{ tag: 'figcaption' }],
    toDOM: () => ['figcaption', 0],
  },
  hard_break: {
    inline: true,
    group: 'inline',
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM: () => ['br'],
  },
  image: {
    inline: true,
    group: 'inline',
    draggable: true,
    atom: true,
    attrs: {
      src: {},
      alt: { default: null },
      title: { default: null },
      width: { default: null },
      height: { default: null },
      alignment: {
        default: null,
        validate: (value: unknown) => {
          if (value != null && !isImageAlignment(value)) {
            throw new RangeError(
              `Invalid image alignment "${String(value)}". Expected one of: ${IMAGE_ALIGNMENT_VALUES.join(', ')}.`,
            );
          }
        },
      },
      float: {
        default: null,
        validate: (value: unknown) => {
          if (value != null && !isImageFloat(value)) {
            throw new RangeError(
              `Invalid image float "${String(value)}". Expected one of: ${IMAGE_FLOAT_VALUES.join(', ')}.`,
            );
          }
        },
      },
      srcset: { default: null },
      sizes: { default: null },
      loading: {
        default: null,
        validate: (value: unknown) => {
          if (value != null && !isImageLoading(value)) {
            throw new RangeError(
              `Invalid image loading "${String(value)}". Expected one of: ${IMAGE_LOADING_VALUES.join(', ')}.`,
            );
          }
        },
      },
      /** Internal marker used to find an image while its upload is in flight. Never serialized. */
      uploadId: { default: null },
    },
    parseDOM: [
      {
        tag: 'img[src]',
        getAttrs: (dom) => {
          if (typeof dom === 'string') return false;

          const src = normalizeImageUrl(dom.getAttribute('src'));
          if (!src) return false;

          return {
            src,
            alt: dom.getAttribute('alt'),
            title: dom.getAttribute('title'),
            width: readDimension(dom.getAttribute('width')),
            height: readDimension(dom.getAttribute('height')),
            alignment: isImageAlignment(dom.getAttribute(ALIGNMENT_ATTR))
              ? (dom.getAttribute(ALIGNMENT_ATTR) as ImageAlignment)
              : null,
            float: isImageFloat(dom.getAttribute(IMAGE_FLOAT_ATTR))
              ? (dom.getAttribute(IMAGE_FLOAT_ATTR) as ImageFloat)
              : null,
            srcset: optionalText(dom.getAttribute('srcset')),
            sizes: optionalText(dom.getAttribute('sizes')),
            loading: isImageLoading(dom.getAttribute('loading'))
              ? (dom.getAttribute('loading') as ImageLoading)
              : null,
          };
        },
      },
    ],
    toDOM: (node) => {
      const attrs: Record<string, string> = {
        src: node.attrs.src,
        alt: node.attrs.alt ?? '',
      };

      if (node.attrs.title) attrs.title = node.attrs.title;
      if (typeof node.attrs.width === 'number') attrs.width = String(node.attrs.width);
      if (typeof node.attrs.height === 'number') attrs.height = String(node.attrs.height);
      if (isImageAlignment(node.attrs.alignment)) attrs[ALIGNMENT_ATTR] = node.attrs.alignment;
      if (isImageFloat(node.attrs.float)) attrs[IMAGE_FLOAT_ATTR] = node.attrs.float;
      if (optionalText(node.attrs.srcset)) attrs.srcset = node.attrs.srcset;
      if (optionalText(node.attrs.sizes)) attrs.sizes = node.attrs.sizes;
      if (isImageLoading(node.attrs.loading)) attrs.loading = node.attrs.loading;

      return ['img', attrs];
    },
  },
  text: {
    group: 'inline',
  },
};

const tableNodeSpecs = tableNodes({
  tableGroup: 'block',
  cellContent: 'block+',
  cellAttributes: {
    horizontalAlign: {
      default: null,
      getFromDOM: (dom) =>
        isCellAlign(dom.getAttribute(CELL_ALIGN_ATTR))
          ? (dom.getAttribute(CELL_ALIGN_ATTR) as CellAlign)
          : null,
      setDOMAttr: (value, attrs) => {
        if (isCellAlign(value)) attrs[CELL_ALIGN_ATTR] = value;
      },
    },
    verticalAlign: {
      default: null,
      getFromDOM: (dom) =>
        isCellVAlign(dom.getAttribute(CELL_VALIGN_ATTR))
          ? (dom.getAttribute(CELL_VALIGN_ATTR) as CellVAlign)
          : null,
      setDOMAttr: (value, attrs) => {
        if (isCellVAlign(value)) attrs[CELL_VALIGN_ATTR] = value;
      },
    },
    background: {
      default: null,
      getFromDOM: (dom) =>
        isColorValue(dom.getAttribute(CELL_BG_ATTR))
          ? (dom.getAttribute(CELL_BG_ATTR) as ColorValue)
          : null,
      setDOMAttr: (value, attrs) => {
        if (isColorValue(value)) attrs[CELL_BG_ATTR] = value;
      },
    },
    border: {
      default: null,
      getFromDOM: (dom) =>
        isCellBorder(dom.getAttribute(CELL_BORDER_ATTR))
          ? (dom.getAttribute(CELL_BORDER_ATTR) as CellBorder)
          : null,
      setDOMAttr: (value, attrs) => {
        if (isCellBorder(value)) attrs[CELL_BORDER_ATTR] = value;
      },
    },
  },
});

tableNodeSpecs.table = {
  ...tableNodeSpecs.table,
  attrs: {
    bordered: { default: false },
    striped: { default: false },
    compact: { default: false },
    caption: { default: null },
    height: { default: null },
  },
  parseDOM: [
    {
      tag: 'table',
      getAttrs: (dom) => {
        if (typeof dom === 'string') return false;

        const caption = Array.from(dom.children).find(
          (child) => child.tagName.toLowerCase() === 'caption',
        );
        const height = Number(dom.getAttribute(TABLE_HEIGHT_ATTR));

        return {
          bordered: dom.getAttribute('data-td-bordered') === 'true',
          striped: dom.getAttribute('data-td-striped') === 'true',
          compact: dom.getAttribute('data-td-compact') === 'true',
          caption: caption?.textContent?.trim() || null,
          height: Number.isSafeInteger(height) && height > 0 ? height : null,
        };
      },
    },
    // The caption is stored as a table attribute, so its text must not also become a row.
    { tag: 'caption', ignore: true },
  ],
  toDOM: (node) => {
    const attrs: Record<string, string> = {};
    if (node.attrs.bordered) attrs['data-td-bordered'] = 'true';
    if (node.attrs.striped) attrs['data-td-striped'] = 'true';
    if (node.attrs.compact) attrs['data-td-compact'] = 'true';
    if (Number.isSafeInteger(node.attrs.height) && node.attrs.height > 0) {
      attrs[TABLE_HEIGHT_ATTR] = String(node.attrs.height);
    }

    const caption =
      typeof node.attrs.caption === 'string' && node.attrs.caption.trim()
        ? [['caption', node.attrs.caption]]
        : [];

    return ['table', attrs, ...caption, ['tbody', 0]];
  },
};

const taskNodes: Record<string, NodeSpec> = {
  task_list: {
    group: 'block',
    content: 'task_item+',
    defining: true,
    parseDOM: [{ tag: 'ul[data-td-task-list]', priority: 60 }],
    toDOM: () => ['ul', { 'data-td-task-list': 'true' }, 0],
  },
  task_item: {
    content: 'paragraph block*',
    defining: true,
    attrs: {
      checked: {
        default: false,
        validate: (value: unknown) => {
          if (typeof value !== 'boolean') throw new TypeError('task_item.checked must be boolean');
        },
      },
    },
    parseDOM: [
      {
        tag: 'li[data-td-checked]',
        priority: 60,
        getAttrs: (dom) => {
          if (typeof dom === 'string') return false;
          return { checked: dom.getAttribute('data-td-checked') === 'true' };
        },
      },
    ],
    toDOM: (node) => ['li', { 'data-td-checked': String(node.attrs.checked) }, 0],
  },
};

const nodes = addListNodes(OrderedMap.from(baseNodes), 'paragraph block*', 'block')
  .append(taskNodes)
  .append(tableNodeSpecs);

function isBoldWeight(value: string): boolean {
  const weight = value.trim().toLowerCase();
  if (weight === 'bold' || weight === 'bolder') return true;

  const numeric = Number.parseInt(weight, 10);
  return Number.isFinite(numeric) && numeric >= 600;
}

function isItalicSlant(value: string): boolean {
  const style = value.trim().toLowerCase();
  return style === 'italic' || style === 'oblique';
}

function hasDecoration(value: string, decoration: string): boolean {
  return value.trim().toLowerCase().split(/\s+/).includes(decoration);
}

const marks: Record<string, MarkSpec> = {
  strong: {
    parseDOM: [
      { tag: 'strong' },
      {
        tag: 'b',
        // Google Docs wraps pasted documents in `<b style="font-weight:normal">`.
        getAttrs: (dom) =>
          typeof dom === 'string' || !dom.style.fontWeight || isBoldWeight(dom.style.fontWeight)
            ? null
            : false,
      },
      {
        style: 'font-weight',
        getAttrs: (value) => (isBoldWeight(value) ? null : false),
      },
    ],
    toDOM: () => ['strong', 0],
  },
  em: {
    parseDOM: [
      { tag: 'em' },
      {
        tag: 'i',
        getAttrs: (dom) =>
          typeof dom === 'string' || !dom.style.fontStyle || isItalicSlant(dom.style.fontStyle)
            ? null
            : false,
      },
      { style: 'font-style', getAttrs: (value) => (isItalicSlant(value) ? null : false) },
    ],
    toDOM: () => ['em', 0],
  },
  underline: {
    parseDOM: [
      { tag: 'u' },
      {
        style: 'text-decoration',
        getAttrs: (value) => (hasDecoration(value, 'underline') ? null : false),
      },
    ],
    toDOM: () => ['u', 0],
  },
  strikethrough: {
    parseDOM: [
      { tag: 's' },
      { tag: 'strike' },
      { tag: 'del' },
      {
        style: 'text-decoration',
        getAttrs: (value) => (hasDecoration(value, 'line-through') ? null : false),
      },
    ],
    toDOM: () => ['s', 0],
  },
  code: {
    parseDOM: [{ tag: 'code' }],
    toDOM: () => ['code', 0],
  },
  superscript: {
    parseDOM: [{ tag: 'sup' }],
    toDOM: () => ['sup', 0],
  },
  subscript: {
    parseDOM: [{ tag: 'sub' }],
    toDOM: () => ['sub', 0],
  },
  textColor: {
    attrs: { color: { validate: (value: unknown) => isTextColorValue(value) } },
    parseDOM: [
      {
        tag: `span[${COLOR_ATTR}]`,
        getAttrs: (dom) => {
          if (typeof dom === 'string') return false;
          const color = normalizeTextColor(dom.getAttribute(COLOR_ATTR));
          return color ? { color } : false;
        },
      },
    ],
    toDOM: (mark) => [
      'span',
      { [COLOR_ATTR]: normalizeTextColor(mark.attrs.color) ?? mark.attrs.color },
      0,
    ],
  },
  highlight: {
    attrs: { color: { validate: (value: unknown) => isTextColorValue(value) } },
    parseDOM: [
      {
        tag: `span[${HIGHLIGHT_ATTR}]`,
        getAttrs: (dom) => {
          if (typeof dom === 'string') return false;
          const color = normalizeTextColor(dom.getAttribute(HIGHLIGHT_ATTR));
          return color ? { color } : false;
        },
      },
    ],
    toDOM: (mark) => [
      'span',
      { [HIGHLIGHT_ATTR]: normalizeTextColor(mark.attrs.color) ?? mark.attrs.color },
      0,
    ],
  },
  link: {
    attrs: {
      href: {},
      title: { default: null },
      target: { default: null },
      rel: { default: null },
    },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (dom) => {
          const element = dom as Element;
          const href = element.getAttribute('href');
          if (!href || !isSafeUrl(href)) return false;

          return {
            href,
            title: element.getAttribute('title'),
            target: element.getAttribute('target'),
            rel: element.getAttribute('rel'),
          };
        },
      },
    ],
    toDOM: (mark) => {
      const attrs: Record<string, string> = { href: mark.attrs.href };

      if (mark.attrs.title) attrs.title = mark.attrs.title;
      if (mark.attrs.target) attrs.target = mark.attrs.target;
      if (mark.attrs.rel) attrs.rel = mark.attrs.rel;

      return ['a', attrs, 0];
    },
  },
};

export const schema = new Schema({ nodes, marks: OrderedMap.from(marks) });
