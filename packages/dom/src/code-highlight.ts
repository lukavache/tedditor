import { definePlugin } from '@tedditor/core';
import type { Node as PMNode } from 'prosemirror-model';
import { Plugin } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { TedditorDomPlugin } from './config';

const KEYWORDS = new Set([
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'def',
  'default',
  'delete',
  'do',
  'elif',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'from',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'lambda',
  'let',
  'new',
  'None',
  'null',
  'of',
  'private',
  'protected',
  'public',
  'readonly',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'type',
  'typeof',
  'undefined',
  'var',
  'void',
  'while',
  'yield',
]);

/** Comment, string, keyword, number and decorator tokens, in that precedence order. */
const TOKEN = new RegExp(
  [
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/.source,
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/.source,
    /(\b(?:[A-Za-z_$][\w$]*)\b)/.source,
    /(\b\d+(?:\.\d+)?\b)/.source,
    /(@[A-Za-z_$][\w$]*)/.source,
  ].join('|'),
  'g',
);

type TokenClass = 'comment' | 'string' | 'keyword' | 'number' | 'decorator';

function classify(keyword: string): TokenClass | null {
  return KEYWORDS.has(keyword) ? 'keyword' : null;
}

/** Tokenizes a code block into decorated ranges. This is intentionally language-agnostic. */
export function highlightCode(text: string): Array<{ from: number; to: number; kind: TokenClass }> {
  const tokens: Array<{ from: number; to: number; kind: TokenClass }> = [];

  for (const match of text.matchAll(TOKEN)) {
    const value = match[0];
    const from = match.index ?? 0;

    if (match[1]) tokens.push({ from, to: from + value.length, kind: 'comment' });
    else if (match[2]) tokens.push({ from, to: from + value.length, kind: 'string' });
    else if (match[3]) {
      const kind = classify(value);
      if (kind) tokens.push({ from, to: from + value.length, kind });
    } else if (match[4]) tokens.push({ from, to: from + value.length, kind: 'number' });
    else if (match[5]) tokens.push({ from, to: from + value.length, kind: 'decorator' });
  }

  return tokens;
}

function decorate(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (node.type.name !== 'code_block' || !node.textContent) return;

    for (const token of highlightCode(node.textContent)) {
      decorations.push(
        Decoration.inline(pos + 1 + token.from, pos + 1 + token.to, {
          class: `td-token td-token--${token.kind}`,
        }),
      );
    }
  });

  return DecorationSet.create(doc, decorations);
}

/**
 * Reference plugin: syntax highlighting for code blocks. It uses a conservative, language-neutral
 * tokenizer so it adds no dependency and works for JavaScript, TypeScript, CSS, HTML and Python.
 */
export function codeHighlight(): TedditorDomPlugin {
  return definePlugin({
    name: 'code-highlight',
    plugins: [
      new Plugin({
        props: {
          decorations: (state) => decorate(state.doc),
        },
      }),
    ],
  });
}
