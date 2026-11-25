import {
  type CompletionItem,
  type CompletionList,
  getLanguageService,
  type Hover,
  type HTMLDocument,
  type TextEdit,
  TokenType,
} from 'vscode-html-languageservice';
import { TextDocument } from 'vscode-languageserver-textdocument';
import type { Diagnostic, Range } from 'vscode-languageserver-types';
import { offsetAt } from './offsets';

const DOCUMENT_URI = 'file:///edit2-source.html';

const VOID_ELEMENTS = new Set([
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

/** Elements whose end tag the HTML parser may infer; do not report them as unclosed. */
const OPTIONAL_END_TAGS = new Set([
  'p',
  'li',
  'dt',
  'dd',
  'tr',
  'td',
  'th',
  'thead',
  'tbody',
  'tfoot',
  'option',
  'optgroup',
]);

let service: ReturnType<typeof getLanguageService> | undefined;

function getService(): ReturnType<typeof getLanguageService> {
  service ??= getLanguageService();
  return service;
}

function createDocument(text: string): TextDocument {
  return TextDocument.create(DOCUMENT_URI, 'html', 1, text);
}

function parse(text: string): { document: TextDocument; html: HTMLDocument } {
  const document = createDocument(text);
  return { document, html: getService().parseHTMLDocument(document) };
}

export function htmlCompletions(text: string, offset: number): CompletionList | null {
  const { document, html } = parse(text);
  return getService().doComplete(document, document.positionAt(offset), html);
}

export function htmlHover(text: string, offset: number): Hover | null {
  const { document, html } = parse(text);
  return getService().doHover(document, document.positionAt(offset), html);
}

/**
 * `vscode-html-languageservice` does not ship diagnostics, so this checks tag balance with its
 * scanner. Optional end tags are ignored to avoid false positives.
 */
export function htmlDiagnostics(text: string): Diagnostic[] {
  const scanner = getService().createScanner(text);
  const stack: Array<{ tag: string; offset: number }> = [];
  const diagnostics: Diagnostic[] = [];

  for (let token = scanner.scan(); token !== TokenType.EOS; token = scanner.scan()) {
    if (token === TokenType.StartTag) {
      const tag = scanner.getTokenText().toLowerCase();
      if (!VOID_ELEMENTS.has(tag)) stack.push({ tag, offset: scanner.getTokenOffset() });
      continue;
    }

    if (token !== TokenType.EndTag) continue;

    const tag = scanner.getTokenText().toLowerCase();
    const matchIndex = findLastIndex(stack, (entry) => entry.tag === tag);

    if (matchIndex === -1) {
      diagnostics.push(
        createDiagnostic(
          text,
          scanner.getTokenOffset(),
          scanner.getTokenLength(),
          `Unmatched </${tag}>`,
        ),
      );
      continue;
    }

    for (let index = stack.length - 1; index > matchIndex; index -= 1) {
      const entry = stack[index];
      if (!entry || OPTIONAL_END_TAGS.has(entry.tag)) continue;

      diagnostics.push(
        createDiagnostic(text, entry.offset, entry.tag.length, `Unclosed <${entry.tag}>`),
      );
    }

    stack.length = matchIndex;
  }

  for (const entry of stack) {
    if (OPTIONAL_END_TAGS.has(entry.tag)) continue;
    diagnostics.push(
      createDiagnostic(text, entry.offset, entry.tag.length, `Unclosed <${entry.tag}>`),
    );
  }

  return diagnostics;
}

function findLastIndex<T>(items: T[], predicate: (item: T) => boolean): number {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index];
    if (item !== undefined && predicate(item)) return index;
  }

  return -1;
}

function createDiagnostic(
  text: string,
  offset: number,
  length: number,
  message: string,
): Diagnostic {
  const document = TextDocument.create(DOCUMENT_URI, 'html', 1, text);
  const range: Range = {
    start: document.positionAt(offset),
    end: document.positionAt(offset + length),
  };

  return { range, severity: 2, message, source: 'html' };
}

/** Formats HTML with the VS Code HTML formatter (no extra dependency). */
export function formatHtml(text: string): string {
  const document = createDocument(text);
  const edits: TextEdit[] = getService().format(document, undefined, {
    tabSize: 2,
    insertSpaces: true,
    wrapLineLength: 0,
    unformatted: 'pre,code,textarea',
  });

  return applyEdits(text, edits);
}

function applyEdits(text: string, edits: TextEdit[]): string {
  let result = text;

  for (const edit of [...edits].sort((a, b) => b.range.start.line - a.range.start.line)) {
    const from = offsetAt(result, edit.range.start.line, edit.range.start.character);
    const to = offsetAt(result, edit.range.end.line, edit.range.end.character);
    result = result.slice(0, from) + edit.newText + result.slice(to);
  }

  return result;
}

export type { CompletionItem, CompletionList, Hover };
