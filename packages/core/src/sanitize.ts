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
  'data-td-spacing',
  'data-td-margin',
  'data-td-padding',
  'data-td-margin-sm',
  'data-td-margin-md',
  'data-td-margin-lg',
  'data-td-margin-xl',
  'data-td-padding-sm',
  'data-td-padding-md',
  'data-td-padding-lg',
  'data-td-padding-xl',
  'data-td-width',
  'data-td-align',
  'data-td-float',
  'data-td-cell-align',
  'data-td-cell-valign',
  'data-td-cell-bg',
  'data-td-cell-border',
  'data-td-bordered',
  'data-td-striped',
  'data-td-compact',
  'data-td-table-height',
  'srcset',
  'sizes',
  'loading',
  'data-td-color',
  'data-td-highlight',
  'data-td-task-list',
  'data-td-checked',
];

let purifier: DOMPurifyInstance | undefined;

function getPurifier(): DOMPurifyInstance {
  if (typeof window === 'undefined') {
    throw new Error(
      '@tedditor/core requires a DOM. Run it in the browser or provide a DOM implementation such as jsdom.',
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
