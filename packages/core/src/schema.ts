import OrderedMap from 'orderedmap';
import { type MarkSpec, type NodeSpec, Schema } from 'prosemirror-model';
import { addListNodes } from 'prosemirror-schema-list';
import { tableNodes } from 'prosemirror-tables';

export const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function isSafeUrl(url: string): boolean {
  if (!url) return false;

  try {
    const parsed = new URL(url, 'https://edit2.invalid');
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
    const parsed = new URL(url, 'https://edit2.invalid');
    return (
      parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'blob:'
    );
  } catch {
    return false;
  }
}

/** Spacing tokens available on block nodes. Rendered through the editor stylesheet. */
export const SPACING_VALUES = ['none', 'xs', 'sm', 'md', 'lg', 'xl'] as const;

export type SpacingValue = (typeof SPACING_VALUES)[number];

export function isSpacingValue(value: unknown): value is SpacingValue {
  return typeof value === 'string' && (SPACING_VALUES as readonly string[]).includes(value);
}

/** Attribute name used in serialized HTML so spacing survives a round-trip. */
export const SPACING_ATTR = 'data-e2-spacing';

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

function readBlockAttrs(dom: HTMLElement | string): { spacing: SpacingValue | null } {
  if (typeof dom === 'string') return { spacing: null };

  const spacing = dom.getAttribute(SPACING_ATTR);
  return { spacing: isSpacingValue(spacing) ? spacing : null };
}

function readDimension(value: string | null): number | null {
  if (!value) return null;

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function writeBlockAttrs(node: { attrs: Record<string, unknown> }): Record<string, string> {
  const attrs: Record<string, string> = {};

  if (isSpacingValue(node.attrs.spacing)) attrs[SPACING_ATTR] = node.attrs.spacing;

  return attrs;
}

const baseNodes: Record<string, NodeSpec> = {
  doc: { content: 'block+' },
  paragraph: {
    group: 'block',
    content: 'inline*',
    attrs: { spacing: spacingAttr },
    parseDOM: [{ tag: 'p', getAttrs: readBlockAttrs }],
    toDOM: (node) => ['p', writeBlockAttrs(node), 0],
  },
  heading: {
    attrs: { level: { default: 1 }, spacing: spacingAttr },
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
      /** Internal marker used to find an image while its upload is in flight. Never serialized. */
      uploadId: { default: null },
    },
    parseDOM: [
      {
        tag: 'img[src]',
        getAttrs: (dom) => {
          if (typeof dom === 'string') return false;

          const src = dom.getAttribute('src');
          if (!src || !isSafeImageUrl(src)) return false;

          return {
            src,
            alt: dom.getAttribute('alt'),
            title: dom.getAttribute('title'),
            width: readDimension(dom.getAttribute('width')),
            height: readDimension(dom.getAttribute('height')),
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
  cellAttributes: {},
});

const nodes = addListNodes(OrderedMap.from(baseNodes), 'paragraph block*', 'block').append(
  tableNodeSpecs,
);

const marks: Record<string, MarkSpec> = {
  strong: {
    parseDOM: [{ tag: 'strong' }, { tag: 'b' }, { style: 'font-weight=bold' }],
    toDOM: () => ['strong', 0],
  },
  em: {
    parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }],
    toDOM: () => ['em', 0],
  },
  underline: {
    parseDOM: [{ tag: 'u' }, { style: 'text-decoration=underline' }],
    toDOM: () => ['u', 0],
  },
  strikethrough: {
    parseDOM: [
      { tag: 's' },
      { tag: 'strike' },
      { tag: 'del' },
      { style: 'text-decoration=line-through' },
    ],
    toDOM: () => ['s', 0],
  },
  code: {
    parseDOM: [{ tag: 'code' }],
    toDOM: () => ['code', 0],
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
