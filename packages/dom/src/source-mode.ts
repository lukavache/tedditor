import { sanitizeHtml } from '@tedditor/core';

/** Lists each element and its attribute names so sanitizer changes are easy to spot. */
function collectSignatures(element: Element, lines: string[]): void {
  for (const child of element.children) {
    const attributes = [...child.attributes]
      .map((attribute) => attribute.name)
      .sort()
      .join(',');
    lines.push(`${child.tagName.toLowerCase()}[${attributes}]`);
    collectSignatures(child, lines);
  }
}

function visibleText(element: Element): string {
  return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Reports whether applying this HTML would drop information: elements or attributes the sanitizer
 * does not allow, or text that only exists inside them (script and style bodies). It is a
 * conservative check; it does not predict every schema-level normalization.
 */
export function hasUnsupportedMarkup(html: string): boolean {
  if (!html.trim()) return false;

  const parser = new DOMParser();
  const raw = parser.parseFromString(`<!doctype html><body>${html}`, 'text/html').body;
  const clean = parser.parseFromString(
    `<!doctype html><body>${sanitizeHtml(html)}`,
    'text/html',
  ).body;

  const rawLines: string[] = [];
  const cleanLines: string[] = [];
  collectSignatures(raw, rawLines);
  collectSignatures(clean, cleanLines);

  return visibleText(raw) !== visibleText(clean) || rawLines.join('\n') !== cleanLines.join('\n');
}
