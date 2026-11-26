import DOMPurify, { type DOMPurify as DOMPurifyInstance, type WindowLike } from 'dompurify';

const ALLOWED_TAGS = [
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'code',
  'pre',
  'span',
  'sup',
  'sub',
  'a',
  'blockquote',
  'hr',
  'br',
  'img',
  'figure',
  'figcaption',
  'ul',
  'ol',
  'li',
  'table',
  'caption',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'colgroup',
  'col',
];

const ALLOWED_ATTR = [
  'href',
  'title',
  'target',
  'rel',
  'src',
  'alt',
  'width',
  'height',
  'colspan',
  'rowspan',
  'span',
  'start',
  'data-colwidth',
  'data-e2-spacing',
  'data-e2-margin',
  'data-e2-padding',
  'data-e2-margin-sm',
  'data-e2-margin-md',
  'data-e2-margin-lg',
  'data-e2-margin-xl',
  'data-e2-padding-sm',
  'data-e2-padding-md',
  'data-e2-padding-lg',
  'data-e2-padding-xl',
  'data-e2-width',
  'data-e2-align',
  'data-e2-float',
  'data-e2-cell-align',
  'data-e2-cell-valign',
  'data-e2-cell-bg',
  'data-e2-cell-border',
  'data-e2-bordered',
  'data-e2-striped',
  'data-e2-compact',
  'srcset',
  'sizes',
  'loading',
  'data-e2-color',
  'data-e2-highlight',
  'data-e2-task-list',
  'data-e2-checked',
];

let purifier: DOMPurifyInstance | undefined;

function getPurifier(): DOMPurifyInstance {
  if (typeof window === 'undefined') {
    throw new Error(
      '@edit2/core requires a DOM. Run it in the browser or provide a DOM implementation such as jsdom.',
    );
  }

  if (!purifier) {
    purifier = DOMPurify(window as unknown as WindowLike);
  }

  return purifier;
}

export function sanitizeHtml(html: string): string {
  return getPurifier().sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
  });
}
