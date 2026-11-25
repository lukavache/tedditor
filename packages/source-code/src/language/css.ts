import {
  type CompletionItem,
  getCSSLanguageService,
  type Hover,
  type Stylesheet,
} from 'vscode-css-languageservice';
import { TextDocument } from 'vscode-languageserver-textdocument';
import type { Diagnostic } from 'vscode-languageserver-types';
import { offsetAt } from './offsets';

const DOCUMENT_URI = 'file:///edit2-source.css';
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;

export interface StyleBlock {
  /** Offset of the first CSS character inside the `<style>` element. */
  from: number;
  /** Offset just after the last CSS character. */
  to: number;
  text: string;
}

export interface CssCompletionResult {
  items: CompletionItem[];
  isIncomplete: boolean;
  /** Offset of the style block in the host document. */
  offsetBase: number;
}

let service: ReturnType<typeof getCSSLanguageService> | undefined;

function getService(): ReturnType<typeof getCSSLanguageService> {
  service ??= getCSSLanguageService();
  return service;
}

function createDocument(text: string): TextDocument {
  return TextDocument.create(DOCUMENT_URI, 'css', 1, text);
}

function parse(text: string): { document: TextDocument; stylesheet: Stylesheet } {
  const document = createDocument(text);
  return { document, stylesheet: getService().parseStylesheet(document) };
}

export function findStyleBlocks(text: string): StyleBlock[] {
  const blocks: StyleBlock[] = [];
  STYLE_BLOCK.lastIndex = 0;

  for (let match = STYLE_BLOCK.exec(text); match; match = STYLE_BLOCK.exec(text)) {
    const openTagLength = match[0].indexOf('>') + 1;
    const from = (match.index ?? 0) + openTagLength;
    const content = match[1] ?? '';

    blocks.push({ from, to: from + content.length, text: content });
  }

  return blocks;
}

function blockAt(text: string, offset: number): StyleBlock | null {
  return findStyleBlocks(text).find((block) => offset >= block.from && offset <= block.to) ?? null;
}

export function cssCompletions(text: string, offset: number): CssCompletionResult | null {
  const block = blockAt(text, offset);
  if (!block) return null;

  const { document, stylesheet } = parse(block.text);
  const result = getService().doComplete(
    document,
    document.positionAt(offset - block.from),
    stylesheet,
  );

  if (!result) return null;

  return {
    items: result.items,
    isIncomplete: result.isIncomplete ?? false,
    offsetBase: block.from,
  };
}

export function cssHover(text: string, offset: number): Hover | null {
  const block = blockAt(text, offset);
  if (!block) return null;

  const { document, stylesheet } = parse(block.text);
  return getService().doHover(document, document.positionAt(offset - block.from), stylesheet);
}

export function cssDiagnostics(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  for (const block of findStyleBlocks(text)) {
    const { document, stylesheet } = parse(block.text);

    for (const diagnostic of getService().doValidation(document, stylesheet)) {
      const start = offsetAt(
        block.text,
        diagnostic.range.start.line,
        diagnostic.range.start.character,
      );
      const end = offsetAt(block.text, diagnostic.range.end.line, diagnostic.range.end.character);

      diagnostics.push({
        ...diagnostic,
        range: toAbsoluteRange(block, text, start, end),
      });
    }
  }

  return diagnostics;
}

function toAbsoluteRange(
  block: StyleBlock,
  text: string,
  start: number,
  end: number,
): Diagnostic['range'] {
  const from = block.from + start;
  const to = block.from + end;
  const document = TextDocument.create(DOCUMENT_URI, 'html', 1, text);

  return { start: document.positionAt(from), end: document.positionAt(to) };
}

export type { CompletionItem, Hover };
