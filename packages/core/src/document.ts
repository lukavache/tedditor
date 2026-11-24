import {
  DOMSerializer,
  DOMParser as ProseMirrorDOMParser,
  type Node as ProseMirrorNode,
} from 'prosemirror-model';
import { sanitizeHtml } from './sanitize';
import { schema } from './schema';

export function parseHtml(html: string): ProseMirrorNode {
  const sanitized = sanitizeHtml(html);
  const parsed = new DOMParser().parseFromString(sanitized || '<p></p>', 'text/html');
  return ProseMirrorDOMParser.fromSchema(schema).parse(parsed.body);
}

export function serializeHtml(doc: ProseMirrorNode): string {
  const fragment = DOMSerializer.fromSchema(schema).serializeFragment(doc.content);
  const container = document.createElement('div');
  container.appendChild(fragment);
  return container.innerHTML;
}
