import {
  BLOCK_WIDTH_ATTR,
  BLOCK_WIDTH_MAX,
  BREAKPOINT_KEYS,
  type BreakpointKey,
  type BreakpointMap,
  boxSpacingAttr,
  COLOR_ATTR,
  HIGHLIGHT_ATTR,
  MARGIN_ATTR,
  normalizeTextColor,
  PADDING_ATTR,
  parseBoxSpacing,
} from '@tadditor/core';
import type { Node as PMNode } from 'prosemirror-model';

const PROPERTIES = {
  blockStart: 'block-start',
  inlineEnd: 'inline-end',
  blockEnd: 'block-end',
  inlineStart: 'inline-start',
} as const;

let instanceCounter = 0;

function declarations(kind: 'margin' | 'padding', value: string): string {
  const sides = parseBoxSpacing(value);
  if (!sides) return '';

  return Object.entries(PROPERTIES)
    .map(([side, property]) => `${kind}-${property}: ${sides[side as keyof typeof sides]};`)
    .join(' ');
}

function rules(scope: string, attribute: string, kind: 'margin' | 'padding', values: Set<string>) {
  return [...values]
    .sort()
    .map((value) => {
      const body = declarations(kind, value);
      if (!body) return '';
      return `[data-td-instance="${scope}"] [${attribute}="${value}"] { ${body} }`;
    })
    .filter(Boolean)
    .join('\n');
}

function widthRule(scope: string, value: string): string {
  const selector = `[data-td-instance="${scope}"] [${BLOCK_WIDTH_ATTR}="${value}"]`;

  if (value === 'full') return `${selector} { width: 100%; }`;

  const maxWidth = value === 'narrow' || value === 'wide' ? BLOCK_WIDTH_MAX[value] : value;
  return `${selector} { width: 100%; max-width: ${maxWidth}; margin-inline: auto; }`;
}

function widthRules(scope: string, values: Set<string>): string {
  return [...values]
    .sort()
    .map((value) => widthRule(scope, value))
    .join('\n');
}

function customColorRules(
  scope: string,
  attribute: string,
  property: 'color' | 'background-color',
  values: Set<string>,
): string {
  return [...values]
    .sort()
    .map((value) => {
      const color = normalizeTextColor(value);
      if (!color?.startsWith('#')) return '';
      return `[data-td-instance="${scope}"] [${attribute}="${color}"] { ${property}: ${color}; }`;
    })
    .filter(Boolean)
    .join('\n');
}

function indent(css: string): string {
  return css
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
}

function wrapBreakpoint(minWidth: number, css: string): string {
  const container = `@container td-content (min-width: ${minWidth}px) {\n${indent(css)}\n}`;
  const fallback = `@supports not (container-type: inline-size) {\n  @media (min-width: ${minWidth}px) {\n${indent(css)}\n  }\n}`;

  return `${container}\n${fallback}`;
}

interface BreakpointValues {
  margins: Set<string>;
  paddings: Set<string>;
}

function emptyBreakpointValues(): BreakpointValues {
  return { margins: new Set(), paddings: new Set() };
}

function breakpointCss(
  scope: string,
  key: BreakpointKey,
  values: BreakpointValues,
  breakpoints: BreakpointMap,
): string {
  const css = [
    rules(scope, `${MARGIN_ATTR}-${key}`, 'margin', values.margins),
    rules(scope, `${PADDING_ATTR}-${key}`, 'padding', values.paddings),
  ]
    .filter(Boolean)
    .join('\n');

  return css ? wrapBreakpoint(breakpoints[key], css) : '';
}

/**
 * Emits only the rules a document actually uses, scoped to one editor instance. Base spacing values
 * apply at every width; breakpoint values are wrapped in container queries (with a viewport media
 * query fallback) so they respond to editor width rather than window width. Custom hex text and
 * highlight colors get one rule each. Keeping the rules in a `<style>` element (with an optional CSP
 * nonce) avoids inline styles in the stored HTML.
 */
export class ContentStyleSheet {
  private readonly style: HTMLStyleElement;
  private readonly scope: string;
  private signature = '';

  constructor(
    root: HTMLElement,
    private readonly breakpoints: BreakpointMap,
    nonce?: string | null,
  ) {
    instanceCounter += 1;
    this.scope = `td-${instanceCounter}`;
    root.dataset.tdInstance = this.scope;

    this.style = document.createElement('style');
    this.style.dataset.tdSpacing = '';
    if (nonce) this.style.nonce = nonce;
    root.append(this.style);
  }

  update(doc: PMNode): void {
    const margins = new Set<string>();
    const paddings = new Set<string>();
    const widths = new Set<string>();
    const textColors = new Set<string>();
    const highlights = new Set<string>();
    const overrides = new Map<BreakpointKey, BreakpointValues>(
      BREAKPOINT_KEYS.map((key) => [key, emptyBreakpointValues()]),
    );

    doc.descendants((node) => {
      const margin = node.attrs.margin;
      const padding = node.attrs.padding;
      const width = node.attrs.width;

      if (typeof margin === 'string') margins.add(margin);
      if (typeof padding === 'string') paddings.add(padding);
      if (typeof width === 'string') widths.add(width);

      for (const mark of node.marks) {
        const color = mark.attrs.color;
        if (typeof color !== 'string' || !color.startsWith('#')) continue;

        if (mark.type.name === 'textColor') textColors.add(color);
        if (mark.type.name === 'highlight') highlights.add(color);
      }

      for (const key of BREAKPOINT_KEYS) {
        const override = overrides.get(key)!;
        const marginKey = boxSpacingAttr('margin', key);
        const paddingKey = boxSpacingAttr('padding', key);

        if (typeof node.attrs[marginKey] === 'string') {
          override.margins.add(node.attrs[marginKey]);
        }
        if (typeof node.attrs[paddingKey] === 'string') {
          override.paddings.add(node.attrs[paddingKey]);
        }
      }
    });

    const signature = JSON.stringify([
      [...margins].sort(),
      [...paddings].sort(),
      [...widths].sort(),
      [...textColors].sort(),
      [...highlights].sort(),
      BREAKPOINT_KEYS.map((key) => {
        const override = overrides.get(key)!;
        return [[...override.margins].sort(), [...override.paddings].sort()];
      }),
    ]);

    if (signature === this.signature) return;
    this.signature = signature;

    this.style.textContent = [
      rules(this.scope, MARGIN_ATTR, 'margin', margins),
      rules(this.scope, PADDING_ATTR, 'padding', paddings),
      ...BREAKPOINT_KEYS.map((key) =>
        breakpointCss(this.scope, key, overrides.get(key)!, this.breakpoints),
      ),
      // Width rules come last: `margin-inline: auto` must win over any spacing rule that resets
      // inline margins, including breakpoint overrides, so capped blocks stay centered.
      widthRules(this.scope, widths),
      customColorRules(this.scope, COLOR_ATTR, 'color', textColors),
      customColorRules(this.scope, HIGHLIGHT_ATTR, 'background-color', highlights),
    ]
      .filter(Boolean)
      .join('\n');
  }

  destroy(): void {
    this.style.remove();
  }
}
