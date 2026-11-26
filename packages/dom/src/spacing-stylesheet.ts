import { parseBoxSpacing } from '@edit2/core';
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

function rules(scope: string, kind: 'margin' | 'padding', values: Iterable<string>): string {
  return [...values]
    .sort()
    .map((value) => {
      const body = declarations(kind, value);
      if (!body) return '';
      return `[data-e2-instance="${scope}"] [data-e2-${kind}="${value}"] { ${body} }`;
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * Emits only the spacing rules a document actually uses, scoped to one editor instance. Keeping the
 * rules in a `<style>` element (with an optional CSP nonce) avoids inline styles in the stored HTML.
 */
export class SpacingStyleSheet {
  private readonly style: HTMLStyleElement;
  private readonly scope: string;
  private signature = '';

  constructor(root: HTMLElement, nonce?: string | null) {
    instanceCounter += 1;
    this.scope = `e2-${instanceCounter}`;
    root.dataset.e2Instance = this.scope;

    this.style = document.createElement('style');
    this.style.dataset.e2Spacing = '';
    if (nonce) this.style.nonce = nonce;
    root.append(this.style);
  }

  update(doc: PMNode): void {
    const margins = new Set<string>();
    const paddings = new Set<string>();

    doc.descendants((node) => {
      const margin = node.attrs.margin;
      const padding = node.attrs.padding;

      if (typeof margin === 'string') margins.add(margin);
      if (typeof padding === 'string') paddings.add(padding);
    });

    const signature = `${[...margins].sort().join('|')}::${[...paddings].sort().join('|')}`;
    if (signature === this.signature) return;
    this.signature = signature;

    this.style.textContent = [
      rules(this.scope, 'margin', margins),
      rules(this.scope, 'padding', paddings),
    ]
      .filter(Boolean)
      .join('\n');
  }

  destroy(): void {
    this.style.remove();
  }
}
