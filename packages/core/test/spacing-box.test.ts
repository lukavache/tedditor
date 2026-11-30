import { NodeSelection, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import {
  commands,
  formatBoxSpacing,
  normalizeBlockWidth,
  normalizeBoxSpacing,
  parseBoxSpacing,
  resolveBreakpoints,
} from '../src';
import { parseHtml, serializeHtml } from '../src/document';
import { createEditorState } from '../src/state';
import { applyCommand } from './helpers';

describe('box spacing values', () => {
  it('expands CSS shorthand into logical sides', () => {
    expect(normalizeBoxSpacing('8px')).toBe('8px 8px 8px 8px');
    expect(normalizeBoxSpacing('8px 16px')).toBe('8px 16px 8px 16px');
    expect(normalizeBoxSpacing('8px 16px 24px')).toBe('8px 16px 24px 16px');
    expect(normalizeBoxSpacing('8px 16px 24px 32px')).toBe('8px 16px 24px 32px');
  });

  it('parses sides in block-start, inline-end, block-end, inline-start order', () => {
    expect(parseBoxSpacing('8px 16px 24px 32px')).toEqual({
      blockStart: '8px',
      inlineEnd: '16px',
      blockEnd: '24px',
      inlineStart: '32px',
    });
  });

  it('accepts unitless zero and common units', () => {
    expect(normalizeBoxSpacing('0 0.5rem 1em 10%')).toBe('0 0.5rem 1em 10%');
  });

  it('rejects invalid values', () => {
    expect(normalizeBoxSpacing('')).toBeNull();
    expect(normalizeBoxSpacing('8')).toBeNull();
    expect(normalizeBoxSpacing('8vh')).toBeNull();
    expect(normalizeBoxSpacing('1px 2px 3px 4px 5px')).toBeNull();
    expect(normalizeBoxSpacing('-8px', { allowNegative: false })).toBeNull();
  });

  it('formats partial sides with zero defaults', () => {
    expect(formatBoxSpacing({ blockStart: '8px', blockEnd: '8px' })).toBe('8px 0 8px 0');
    expect(formatBoxSpacing({})).toBe('0 0 0 0');
  });

  it('round-trips margin and padding attributes', () => {
    const html =
      '<p data-td-margin="8px 0" data-td-padding="4px 12px">Body</p><h2 data-td-margin="0 8px 16px">Title</h2>';

    expect(serializeHtml(parseHtml(html))).toBe(
      '<p data-td-margin="8px 0 8px 0" data-td-padding="4px 12px 4px 12px">Body</p><h2 data-td-margin="0 8px 16px 8px">Title</h2>',
    );
  });

  it('drops invalid spacing attributes while parsing', () => {
    expect(
      serializeHtml(parseHtml('<p data-td-margin="8vh" data-td-padding="-4px">Body</p>')),
    ).toBe('<p>Body</p>');
  });
});

describe('breakpoint values', () => {
  it('merges partial overrides with defaults', () => {
    expect(resolveBreakpoints({ sm: 480, xl: 1440 })).toEqual({
      sm: 480,
      md: 768,
      lg: 1024,
      xl: 1440,
    });
    expect(resolveBreakpoints()).toEqual({ sm: 640, md: 768, lg: 1024, xl: 1280 });
  });

  it('rejects unknown keys, non-integers and non-ascending thresholds', () => {
    expect(() => resolveBreakpoints({ xxl: 1600 } as never)).toThrow(RangeError);
    expect(() => resolveBreakpoints({ sm: 640.5 })).toThrow(RangeError);
    expect(() => resolveBreakpoints({ md: 600 })).toThrow(RangeError);
  });

  it('round-trips per-breakpoint margin and padding attributes', () => {
    const html =
      '<p data-td-margin="8px 0" data-td-margin-md="4px" data-td-padding-lg="12px 0">Body</p>';

    expect(serializeHtml(parseHtml(html))).toBe(
      '<p data-td-margin="8px 0 8px 0" data-td-margin-md="4px 4px 4px 4px" data-td-padding-lg="12px 0 12px 0">Body</p>',
    );
  });

  it('drops invalid breakpoint values while parsing', () => {
    expect(
      serializeHtml(parseHtml('<p data-td-margin-sm="8vh" data-td-padding-md="-4px">Body</p>')),
    ).toBe('<p>Body</p>');
  });

  it('sets and clears a breakpoint override', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));
    const applied = applyCommand(selected, commands.setBoxSpacing('margin', '4px', 'md'));

    expect(serializeHtml(applied.state.doc)).toBe(
      '<p data-td-margin-md="4px 4px 4px 4px">Hello</p>',
    );
    expect(commands.getBoxSpacing(applied.state, 'md')).toEqual({
      margin: '4px 4px 4px 4px',
      padding: null,
    });
    expect(commands.getBoxSpacing(applied.state)).toEqual({ margin: null, padding: null });

    const cleared = applyCommand(applied.state, commands.setBoxSpacing('margin', null, 'md'));
    expect(serializeHtml(cleared.state.doc)).toBe('<p>Hello</p>');
  });
});

describe('block width', () => {
  it('validates tokens and lengths', () => {
    expect(normalizeBlockWidth('narrow')).toBe('narrow');
    expect(normalizeBlockWidth('48rem')).toBe('48rem');
    expect(normalizeBlockWidth('60%')).toBe('60%');
    expect(normalizeBlockWidth('auto')).toBeNull();
    expect(normalizeBlockWidth('-4px')).toBeNull();
    expect(normalizeBlockWidth('0px')).toBeNull();
    expect(normalizeBlockWidth('wide ')).toBe('wide');
  });

  it('round-trips the width attribute', () => {
    const html = '<p data-td-width="wide">Body</p><h2 data-td-width="40rem">Title</h2>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('drops invalid widths while parsing', () => {
    expect(serializeHtml(parseHtml('<p data-td-width="huge">Body</p>'))).toBe('<p>Body</p>');
  });

  it('sets and resets width on the selected blocks', () => {
    const initial = createEditorState('<p>Hello</p><h2>Title</h2>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 1, initial.doc.content.size - 1)),
    );
    const applied = applyCommand(selected, commands.setBlockWidth('narrow'));

    expect(serializeHtml(applied.state.doc)).toBe(
      '<p data-td-width="narrow">Hello</p><h2 data-td-width="narrow">Title</h2>',
    );
    expect(commands.getBlockWidth(applied.state)).toBe('narrow');

    const cleared = applyCommand(applied.state, commands.setBlockWidth(null));
    expect(serializeHtml(cleared.state.doc)).toBe('<p>Hello</p><h2>Title</h2>');
  });

  it('rejects invalid widths', () => {
    const initial = createEditorState('<p>Hello</p>');

    expect(commands.setBlockWidth('auto')(initial)).toBe(false);
    expect(commands.setBlockWidth('-2rem')(initial)).toBe(false);
  });
});

describe('setBoxSpacing', () => {
  it('sets margin and padding on the block at the cursor', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));

    const margin = applyCommand(selected, commands.setBoxSpacing('margin', '8px 0'));
    expect(margin.changed).toBe(true);
    expect(serializeHtml(margin.state.doc)).toBe('<p data-td-margin="8px 0 8px 0">Hello</p>');

    const padding = applyCommand(margin.state, commands.setBoxSpacing('padding', '4px 12px'));
    expect(padding.changed).toBe(true);
    expect(commands.getBoxSpacing(padding.state)).toEqual({
      margin: '8px 0 8px 0',
      padding: '4px 12px 4px 12px',
    });
  });

  it('applies spacing to every selected block', () => {
    const initial = createEditorState('<p>One</p><h2>Two</h2>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 1, initial.doc.content.size - 1)),
    );
    const result = applyCommand(selected, commands.setBoxSpacing('margin', '0 0 12px 0'));

    expect(serializeHtml(result.state.doc)).toBe(
      '<p data-td-margin="0 0 12px 0">One</p><h2 data-td-margin="0 0 12px 0">Two</h2>',
    );
  });

  it('clears the selected kind when passed null', () => {
    const initial = createEditorState('<p data-td-margin="8px" data-td-padding="4px">Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));
    const result = applyCommand(selected, commands.setBoxSpacing('margin', null));

    expect(serializeHtml(result.state.doc)).toBe('<p data-td-padding="4px 4px 4px 4px">Hello</p>');
  });

  it('rejects invalid values and negative padding', () => {
    const initial = createEditorState('<p>Hello</p>');

    expect(commands.setBoxSpacing('margin', '8vh')(initial)).toBe(false);
    expect(commands.setBoxSpacing('margin', '1px 2px 3px 4px 5px')(initial)).toBe(false);
    expect(commands.setBoxSpacing('padding', '-4px')(initial)).toBe(false);
  });

  it('returns false outside a textblock', () => {
    const initial = createEditorState('<p>Hello</p><hr>');
    const selected = initial.apply(initial.tr.setSelection(NodeSelection.create(initial.doc, 7)));

    expect(commands.setBoxSpacing('margin', '8px')(selected)).toBe(false);
  });
});
