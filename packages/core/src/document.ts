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

interface WordListInfo {
  level: number;
  ordered: boolean;
}

function wordListInfo(element: Element): WordListInfo | null {
  const style = element.getAttribute('style') ?? '';
  const match = /mso-list\s*:[^;]*?level(\d+)/i.exec(style);
  if (!match) return null;

  const marker = Array.from(element.querySelectorAll('span')).find((span) =>
    /mso-list\s*:\s*ignore/i.test(span.getAttribute('style') ?? ''),
  );
  const markerText = marker?.textContent?.trim() ?? '';
  const ordered = /^(?:\(?\d+[.)]|[a-z][.)]|\(?[ivxlcdm]{1,5}[.)])$/i.test(markerText);

  return {
    level: Number.parseInt(match[1] ?? '1', 10) || 1,
    ordered,
  };
}

function stripWordListMarker(element: Element): void {
  const marker = Array.from(element.querySelectorAll('span')).find((span) =>
    /mso-list\s*:\s*ignore/i.test(span.getAttribute('style') ?? ''),
  );

  if (marker) {
    marker.remove();
    return;
  }

  // Some exporters put the marker directly in the paragraph instead of an ignore span.
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const first = walker.nextNode();
  if (first?.textContent) {
    first.textContent = first.textContent.replace(/^\s*(?:[·•‣▪◦§]|\d+[.)])\s*/, '');
  }
}

/**
 * Word and some other exporters represent lists as sibling `<p>` elements with `mso-list` styles.
 * Turn those runs into real `<ul>`/`<ol>` markup before ProseMirror parses the clipboard.
 */
function normalizeWordLists(root: ParentNode): void {
  const children = Array.from(root.children);
  let index = 0;

  while (index < children.length) {
    const info = wordListInfo(children[index] as Element);
    if (!info) {
      index += 1;
      continue;
    }

    const document = (root as Element).ownerDocument ?? (root as Document);
    const list = document.createElement(info.ordered ? 'ol' : 'ul');
    children[index]?.before(list);

    const stack: Array<{ level: number; list: Element }> = [{ level: info.level, list }];

    while (index < children.length) {
      const child = children[index] as Element;
      const current = wordListInfo(child);
      if (!current || current.level < info.level) break;

      while (stack.length > 1 && current.level < stack[stack.length - 1]!.level) {
        stack.pop();
      }

      let target = stack[stack.length - 1]!;
      if (current.level > target.level) {
        const nested = document.createElement(current.ordered ? 'ol' : 'ul');
        const lastItem = target.list.lastElementChild;
        (lastItem ?? target.list).append(nested);
        target = { level: current.level, list: nested };
        stack.push(target);
      }

      const item = document.createElement('li');
      stripWordListMarker(child);
      while (child.firstChild) item.append(child.firstChild);
      target.list.append(item);
      child.remove();
      index += 1;
    }
  }
}

/** Normalizes Word lists and loose figures in pasted HTML. */
export function normalizePastedHtml(html: string): string {
  if (!/mso-list|<figure[\s>]/i.test(html)) return html;

  const parsed = new DOMParser().parseFromString(html, 'text/html');
  normalizeWordLists(parsed.body);
  normalizeFigures(parsed.body);
  return parsed.body.innerHTML;
}

export function parseHtml(html: string): ProseMirrorNode {
  const sanitized = sanitizeHtml(normalizePastedHtml(html));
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
