/**
 * Formats an HTML fragment with two-space indentation. Everything the formatter needs lives inside
 * the function so its source can be sent to a Web Worker with `Function.prototype.toString`.
 */
export function formatHtml(text: string): string {
  const budget = 200_000;
  if (text.length > budget) return text;

  type Node =
    | { kind: 'text'; value: string }
    | { kind: 'comment'; value: string }
    | {
        kind: 'element';
        tag: string;
        open: string;
        close: string;
        void: boolean;
        raw: string | null;
        children: Node[];
      };

  const BLOCK_TAGS = new Set([
    'address',
    'article',
    'aside',
    'blockquote',
    'body',
    'caption',
    'colgroup',
    'dd',
    'details',
    'div',
    'dl',
    'dt',
    'fieldset',
    'figcaption',
    'figure',
    'footer',
    'form',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'head',
    'header',
    'html',
    'hr',
    'li',
    'main',
    'nav',
    'ol',
    'p',
    'pre',
    'section',
    'style',
    'script',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'ul',
  ]);

  const VOID_TAGS = new Set([
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
  ]);

  const RAW_TAGS = new Set(['pre', 'code', 'textarea', 'script', 'style']);

  const nameOf = (token: string): string => {
    const match = /^<\/?\s*([a-zA-Z][\w:-]*)/.exec(token);
    return match ? match[1].toLowerCase() : '';
  };

  /** Finds the first `>` outside quotes, or -1. */
  const findEnd = (value: string, from: number): number => {
    let quote: string | null = null;

    for (let cursor = from + 1; cursor < value.length; cursor += 1) {
      const char = value[cursor];

      if (quote) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        return cursor;
      }
    }

    return -1;
  };

  const collapse = (value: string): string => value.replace(/\s+/g, ' ');

  const source = text.replace(/\r\n?/g, '\n').trim();
  if (!source) return '';

  const root: Node = {
    kind: 'element',
    tag: 'root',
    open: '',
    close: '',
    void: false,
    raw: null,
    children: [],
  };
  const stack: Array<Extract<Node, { kind: 'element' }>> = [root];
  const current = (): Extract<Node, { kind: 'element' }> => stack[stack.length - 1];

  let index = 0;

  while (index < source.length) {
    if (source[index] === '<') {
      const end = findEnd(source, index);
      if (end === -1) {
        current().children.push({ kind: 'text', value: source.slice(index) });
        break;
      }

      const token = source.slice(index, end + 1);
      index = end + 1;

      if (token.startsWith('<!--') || token.startsWith('<!')) {
        current().children.push({ kind: 'comment', value: token });
        continue;
      }

      const tag = nameOf(token);
      const closing = /^<\//.test(token);
      const voidTag = VOID_TAGS.has(tag) || /\/\s*>$/.test(token);

      if (closing) {
        for (let depth = stack.length - 1; depth > 0; depth -= 1) {
          if (stack[depth].tag !== tag) continue;
          stack[depth].close = token;
          stack.length = depth;
          break;
        }
        continue;
      }

      const element: Extract<Node, { kind: 'element' }> = {
        kind: 'element',
        tag,
        open: token,
        close: '',
        void: voidTag,
        raw: null,
        children: [],
      };
      current().children.push(element);

      if (voidTag) continue;

      if (RAW_TAGS.has(tag)) {
        const closeIndex = source.toLowerCase().indexOf(`</${tag}`, index);
        element.raw = closeIndex === -1 ? source.slice(index) : source.slice(index, closeIndex);
        const closeEnd = closeIndex === -1 ? -1 : findEnd(source, closeIndex);

        if (closeEnd !== -1) {
          element.close = source.slice(closeIndex, closeEnd + 1);
          index = closeEnd + 1;
        } else {
          index = source.length;
        }
        continue;
      }

      stack.push(element);
      continue;
    }

    const nextTag = source.indexOf('<', index);
    const chunk = source.slice(index, nextTag === -1 ? source.length : nextTag);
    current().children.push({ kind: 'text', value: chunk });
    index = nextTag === -1 ? source.length : nextTag;
  }

  const isBlock = (node: Node): boolean =>
    node.kind === 'element' && BLOCK_TAGS.has(node.tag) && node.raw === null;

  const inline = (node: Node): string => {
    if (node.kind === 'text') return collapse(node.value);
    if (node.kind === 'comment') return node.value;
    if (node.void) return node.open;
    if (node.raw !== null) return node.open + node.raw + node.close;

    return node.open + node.children.map(inline).join('') + node.close;
  };

  const canInline = (node: Node): boolean =>
    node.kind === 'element' &&
    node.raw === null &&
    !node.void &&
    node.children.every((child) => !isBlock(child));

  const lines: string[] = [];
  const indent = (depth: number): string => '  '.repeat(Math.max(0, depth));

  const render = (nodes: Node[], depth: number): void => {
    for (const node of nodes) {
      if (node.kind === 'text') {
        const value = collapse(node.value);
        if (value.trim()) lines.push(indent(depth) + value.trim());
        continue;
      }

      if (node.kind === 'comment') {
        lines.push(indent(depth) + collapse(node.value));
        continue;
      }

      if (node.void) {
        lines.push(indent(depth) + node.open);
        continue;
      }

      if (node.raw !== null) {
        if (node.tag === 'pre' || node.tag === 'style' || node.tag === 'script') {
          lines.push(indent(depth) + node.open);
          if (node.raw.trim()) {
            for (const line of node.raw.replace(/^\n+|\n+$/g, '').split('\n')) {
              lines.push(line.trimEnd());
            }
          }
          if (node.close) lines.push(indent(depth) + node.close);
        } else {
          lines.push(indent(depth) + inline(node).trim());
        }
        continue;
      }

      if (canInline(node)) {
        lines.push(indent(depth) + inline(node).trim());
        continue;
      }

      lines.push(indent(depth) + node.open);
      render(node.children, depth + 1);
      if (node.close) lines.push(indent(depth) + node.close);
    }
  };

  render(root.children, 0);
  return lines.join('\n');
}
