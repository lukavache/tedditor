/** Attributes accepted on any element. */
const GLOBAL_ATTRIBUTES = new Set([
  'accesskey',
  'class',
  'contenteditable',
  'dir',
  'draggable',
  'hidden',
  'id',
  'lang',
  'role',
  'spellcheck',
  'style',
  'tabindex',
  'title',
  'translate',
]);

/** Tag-specific attributes beyond `GLOBAL_ATTRIBUTES`; unknown tags are not linted. */
const TAG_ATTRIBUTES: Record<string, readonly string[]> = {
  a: ['href', 'target', 'rel', 'download', 'hreflang', 'type'],
  area: ['alt', 'coords', 'href', 'shape', 'target', 'rel'],
  audio: ['src', 'controls', 'loop', 'muted', 'preload', 'autoplay'],
  blockquote: ['cite'],
  button: ['type', 'name', 'value', 'disabled'],
  col: ['span', 'width'],
  colgroup: ['span', 'width'],
  del: ['cite', 'datetime'],
  details: ['open'],
  figcaption: [],
  figure: [],
  form: ['action', 'method', 'name', 'target', 'novalidate'],
  iframe: ['src', 'width', 'height', 'title', 'loading', 'allow', 'allowfullscreen'],
  img: [
    'src',
    'alt',
    'width',
    'height',
    'srcset',
    'sizes',
    'loading',
    'decoding',
    'crossorigin',
    'referrerpolicy',
  ],
  input: ['type', 'name', 'value', 'placeholder', 'checked', 'disabled', 'required'],
  ins: ['cite', 'datetime'],
  label: ['for'],
  li: ['value'],
  ol: ['start', 'reversed', 'type'],
  option: ['value', 'selected', 'disabled'],
  q: ['cite'],
  select: ['name', 'multiple', 'disabled', 'required'],
  source: ['src', 'srcset', 'sizes', 'type', 'media'],
  summary: [],
  table: ['border', 'cellpadding', 'cellspacing', 'summary'],
  td: ['colspan', 'rowspan', 'headers', 'scope', 'abbr'],
  textarea: ['name', 'rows', 'cols', 'placeholder', 'disabled', 'required', 'readonly'],
  th: ['colspan', 'rowspan', 'headers', 'scope', 'abbr'],
  time: ['datetime'],
  track: ['src', 'kind', 'srclang', 'label', 'default'],
  video: ['src', 'width', 'height', 'controls', 'loop', 'muted', 'poster', 'preload', 'autoplay'],
};

const LINTED_TAGS = new Set([
  ...Object.keys(TAG_ATTRIBUTES),
  'address',
  'article',
  'aside',
  'b',
  'br',
  'caption',
  'code',
  'dd',
  'div',
  'dl',
  'dt',
  'em',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'i',
  'main',
  'nav',
  'p',
  'pre',
  's',
  'section',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'tbody',
  'tfoot',
  'thead',
  'tr',
  'u',
  'ul',
]);

function isNamespacedAttribute(name: string): boolean {
  return (
    name.startsWith('data-') ||
    name.startsWith('aria-') ||
    name.startsWith('on') ||
    name.startsWith('xmlns') ||
    name.includes(':')
  );
}

/** Reports attributes that are not part of the HTML schema Tadditor targets. */
export function unknownAttribute(tag: string, name: string): boolean {
  if (!LINTED_TAGS.has(tag) || isNamespacedAttribute(name)) return false;
  if (GLOBAL_ATTRIBUTES.has(name)) return false;

  const allowed = TAG_ATTRIBUTES[tag];
  return allowed ? !allowed.includes(name) : true;
}
