import {
  DOMSerializer,
  DOMParser as ProseMirrorDOMParser,
  type Node as ProseMirrorNode,
} from 'prosemirror-model';
import { sanitizeHtml } from './sanitize';
import { schema } from './schema';

const BLOCK_TAGS = new Set([
  'ADDRESS',
  'BLOCKQUOTE',
  'DIV',
  'DL',
  'FIELDSET',
  'FIGCAPTION',
  'FIGURE',
  'FORM',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HR',
  'LI',
  'OL',
  'P',
  'PRE',
  'TABLE',
  'TBODY',
  'TD',
  'TFOOT',
  'TH',
  'THEAD',
  'TR',
  'UL',
]);

function isBlockElement(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as Element).tagName);
}

/**
 * Figures from other editors often put `<img>` straight under `<figure>`. The schema expects
 * block content, so loose inline nodes are wrapped in a paragraph before parsing.
 */
export function normalizeFigures(root: ParentNode): void {
  for (const figure of root.querySelectorAll('figure')) {
    const document = figure.ownerDocument;
    const paragraph = document.createElement('p');
    let hasLooseContent = false;

    for (const child of Array.from(figure.childNodes)) {
      if (isBlockElement(child)) continue;
      if (child.nodeType === Node.TEXT_NODE && !child.textContent?.trim()) continue;

      paragraph.appendChild(child);
      hasLooseContent = true;
    }

    if (hasLooseContent) figure.insertBefore(paragraph, figure.firstChild);
  }
}

/** Normalizes figure markup in an HTML string, used for pasted content. */
export function normalizeFigureHtml(html: string): string {
  if (!/<figure[\s>]/i.test(html)) return html;

  const parsed = new DOMParser().parseFromString(html, 'text/html');
  normalizeFigures(parsed.body);
  return parsed.body.innerHTML;
}

export function parseHtml(html: string): ProseMirrorNode {
  const sanitized = sanitizeHtml(html);
  const parsed = new DOMParser().parseFromString(sanitized || '<p></p>', 'text/html');
  normalizeFigures(parsed.body);
  return ProseMirrorDOMParser.fromSchema(schema).parse(parsed.body);
}

export function serializeHtml(doc: ProseMirrorNode): string {
  const fragment = DOMSerializer.fromSchema(schema).serializeFragment(doc.content);
  const container = document.createElement('div');
  container.appendChild(fragment);
  return container.innerHTML;
}
