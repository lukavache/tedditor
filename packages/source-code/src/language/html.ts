import type { CompletionList, Hover, HTMLDocument } from 'vscode-html-languageservice';
import * as htmlLanguageService from 'vscode-html-languageservice';
import { TextDocument } from 'vscode-languageserver-textdocument';
import type { Diagnostic, DiagnosticSeverity, Range } from 'vscode-languageserver-types';
import { unknownAttribute } from './attributes';

// Node reads the CommonJS entry, where TokenType is exposed on module.exports.
const { getLanguageService, TokenType } =
  (Reflect.get(htmlLanguageService, 'default') as typeof htmlLanguageService | undefined) ??
  htmlLanguageService;

const DOCUMENT_URI = 'file:///tedditor-source.html';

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

const URL_ATTRIBUTES = new Set(['href', 'src', 'srcset', 'action', 'formaction', 'poster', 'data']);

interface TagAttribute {
  offset: number;
  length: number;
  value?: string;
}

/** Decodes the character references browsers accept inside URL schemes. */
function decodeCharacterReferences(value: string): string {
  return value
    .replace(/&#(x?)([0-9a-f]+);?/gi, (match, hex: string, digits: string) => {
      const code = Number.parseInt(digits, hex ? 16 : 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n');
}

/** Browsers ignore ASCII whitespace and controls inside a URL, so `java\tscript:` still runs. */
function stripControls(value: string): string {
  let result = '';
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) > 0x20) result += value[index];
  }
  return result;
}

function isUnsafeUrl(value: string): boolean {
  return /^javascript:/i.test(stripControls(decodeCharacterReferences(value)));
}

const CLASS_ATTRIBUTE = /\bclass\s*=\s*(?:"([^"]*)"?|'([^']*)'?|([^\s>]*))$/i;
const CLASS_DECLARATION = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/** Class names used in the current document, for `class` attribute completion. */
export function documentClasses(text: string): string[] {
  const classes = new Set<string>();
  CLASS_DECLARATION.lastIndex = 0;

  for (let match = CLASS_DECLARATION.exec(text); match; match = CLASS_DECLARATION.exec(text)) {
    for (const name of (match[1] ?? match[2] ?? '').split(/\s+/)) {
      if (name) classes.add(name);
    }
  }

  return [...classes];
}

export interface ClassCompletion {
  /** Offset where the current class token starts. */
  from: number;
  classes: string[];
}

/**
 * Detects a cursor inside a `class` attribute value. Returns the token start so the editor can
 * replace the partial class name, plus classes already used in the document.
 */
export function classAttributeCompletions(text: string, offset: number): ClassCompletion | null {
  const tagStart = text.lastIndexOf('<', offset);
  if (tagStart === -1) return null;

  const segment = text.slice(tagStart, offset);
  if (segment.includes('>')) return null;

  const match = CLASS_ATTRIBUTE.exec(segment);
  if (!match) return null;

  // A closing quote means the cursor is past the value.
  if (/["']$/.test(match[0])) return null;

  const value = match[1] ?? match[2] ?? match[3] ?? '';
  const word = /[^\s"']*$/.exec(value)?.[0] ?? '';
  const classes = documentClasses(text);

  if (classes.length === 0) return null;

  return { from: offset - word.length, classes };
}

function unquote(value: string): string {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }

  return value;
}

/**
 * `vscode-html-languageservice` does not ship diagnostics, so this checks tag balance and the
 * security rules the editor enforces with its scanner. Optional end tags are ignored to avoid
 * false positives.
 */
export function htmlDiagnostics(text: string): Diagnostic[] {
  const scanner = getService().createScanner(text);
  const stack: Array<{ tag: string; offset: number }> = [];
  const diagnostics: Diagnostic[] = [];
  const ids = new Map<string, number>();

  let openTag: {
    tag: string;
    offset: number;
    attrs: Map<string, TagAttribute>;
  } | null = null;
  let lastAttribute: string | null = null;

  function finishOpenTag(): void {
    if (!openTag) return;

    const { tag, offset, attrs } = openTag;
    openTag = null;
    lastAttribute = null;

    if (tag === 'img' && !attrs.has('alt')) {
      diagnostics.push(createDiagnostic(text, offset, tag.length, 'Add alt text to <img>', 2));
    }

    for (const [name, attribute] of attrs) {
      if (name.startsWith('on')) {
        diagnostics.push(
          createDiagnostic(
            text,
            attribute.offset,
            attribute.length,
            `Remove the inline event handler "${name}"`,
            1,
          ),
        );
      } else if (unknownAttribute(tag, name)) {
        diagnostics.push(
          createDiagnostic(
            text,
            attribute.offset,
            attribute.length,
            `Unknown attribute "${name}" on <${tag}>`,
            2,
          ),
        );
      }

      if (name !== 'id' || attribute.value == null) continue;

      const firstOffset = ids.get(attribute.value);
      if (firstOffset == null) {
        ids.set(attribute.value, attribute.offset);
        continue;
      }

      diagnostics.push(
        createDiagnostic(
          text,
          attribute.offset,
          attribute.length,
          `Duplicate id "${attribute.value}" (first used earlier)`,
          2,
        ),
      );
    }
  }

  for (let token = scanner.scan(); token !== TokenType.EOS; token = scanner.scan()) {
    const tokenText = scanner.getTokenText();

    if (token === TokenType.StartTag) {
      finishOpenTag();
      const tag = tokenText.toLowerCase();
      openTag = { tag, offset: scanner.getTokenOffset(), attrs: new Map() };
      if (!VOID_ELEMENTS.has(tag)) stack.push({ tag, offset: scanner.getTokenOffset() });
      continue;
    }

    if (token === TokenType.AttributeName && openTag) {
      lastAttribute = tokenText.toLowerCase();
      openTag.attrs.set(lastAttribute, {
        offset: scanner.getTokenOffset(),
        length: scanner.getTokenLength(),
      });
      continue;
    }

    if (token === TokenType.AttributeValue && openTag && lastAttribute) {
      const attribute = openTag.attrs.get(lastAttribute);
      const value = unquote(tokenText);

      if (attribute) {
        attribute.value = value;
      }

      if (URL_ATTRIBUTES.has(lastAttribute) && isUnsafeUrl(value)) {
        diagnostics.push(
          createDiagnostic(
            text,
            scanner.getTokenOffset(),
            scanner.getTokenLength(),
            'JavaScript URLs are removed when the markup is applied',
            1,
          ),
        );
      }
      continue;
    }

    if (token === TokenType.StartTagClose || token === TokenType.StartTagSelfClose) {
      finishOpenTag();
      continue;
    }

    if (token !== TokenType.EndTag) continue;

    finishOpenTag();
    const tag = tokenText.toLowerCase();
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

  finishOpenTag();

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
  severity: DiagnosticSeverity = 2,
): Diagnostic {
  const document = TextDocument.create(DOCUMENT_URI, 'html', 1, text);
  const range: Range = {
    start: document.positionAt(offset),
    end: document.positionAt(offset + length),
  };

  return { range, severity, message, source: 'html' };
}

export type { CompletionItem, CompletionList, Hover } from 'vscode-html-languageservice';
