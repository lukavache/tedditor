import {
  type CompletionItem,
  CompletionItemKind,
  getCSSLanguageService,
  type Hover,
  type Stylesheet,
} from 'vscode-css-languageservice';
import { TextDocument } from 'vscode-languageserver-textdocument';
import type { Diagnostic } from 'vscode-languageserver-types';
import { type BreakpointMap, resolveBreakpoints } from './breakpoints';
import { offsetAt } from './offsets';
import { customPropertyWord, THEME_TOKENS } from './tokens';

const DOCUMENT_URI = 'file:///tedditor-source.css';
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const CUSTOM_PROPERTY = /--[\w-]+\s*:/g;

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

export interface CssCompletionOptions {
  /** Editor-width breakpoints used for `@media` completion. */
  breakpoints?: Partial<BreakpointMap>;
}

function mergeItems(items: CompletionItem[], extra: CompletionItem[]): CompletionItem[] {
  if (extra.length === 0) return items;

  const labels = new Set(items.map((item) => item.label));
  return [...items, ...extra.filter((item) => !labels.has(item.label))];
}

function customPropertyItems(blockText: string, offset: number): CompletionItem[] {
  const word = customPropertyWord(blockText, 0, offset);
  if (word == null) return [];

  const items: CompletionItem[] = THEME_TOKENS.map((token) => ({
    label: token.name,
    kind: CompletionItemKind.Variable,
    detail: 'Tedditor theme token',
    documentation: token.description,
    insertText: token.name,
  }));

  CUSTOM_PROPERTY.lastIndex = 0;
  for (
    let match = CUSTOM_PROPERTY.exec(blockText);
    match;
    match = CUSTOM_PROPERTY.exec(blockText)
  ) {
    const name = match[0].replace(/\s*:$/, '');
    items.push({
      label: name,
      kind: CompletionItemKind.Variable,
      detail: 'Custom property in this document',
      insertText: name,
    });
  }

  return items;
}

function breakpointItems(
  blockText: string,
  offset: number,
  options: CssCompletionOptions,
): CompletionItem[] {
  const before = blockText.slice(0, offset);
  if (!/@media[^{;]*$/i.test(before)) return [];

  const breakpoints = resolveBreakpoints(options.breakpoints);

  return Object.entries(breakpoints).map(([name, width]) => ({
    label: `(min-width: ${width}px)`,
    kind: CompletionItemKind.Snippet,
    detail: `${name} breakpoint`,
    documentation: `Tedditor ${name} breakpoint at ${width}px.`,
    insertText: `(min-width: ${width}px)`,
  }));
}

export function cssCompletions(
  text: string,
  offset: number,
  options: CssCompletionOptions = {},
): CssCompletionResult | null {
  const block = blockAt(text, offset);
  if (!block) return null;

  const { document, stylesheet } = parse(block.text);
  const localOffset = offset - block.from;
  const result = getService().doComplete(document, document.positionAt(localOffset), stylesheet);
  const extra = [
    ...customPropertyItems(block.text, localOffset),
    ...breakpointItems(block.text, localOffset, options),
  ];
  const items = mergeItems(result?.items ?? [], extra);

  if (items.length === 0) return null;

  return {
    items,
    isIncomplete: result?.isIncomplete ?? false,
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
