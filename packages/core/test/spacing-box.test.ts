import { NodeSelection, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { commands, formatBoxSpacing, normalizeBoxSpacing, parseBoxSpacing } from '../src';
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
      '<p data-e2-margin="8px 0" data-e2-padding="4px 12px">Body</p><h2 data-e2-margin="0 8px 16px">Title</h2>';

    expect(serializeHtml(parseHtml(html))).toBe(
      '<p data-e2-margin="8px 0 8px 0" data-e2-padding="4px 12px 4px 12px">Body</p><h2 data-e2-margin="0 8px 16px 8px">Title</h2>',
    );
  });

  it('drops invalid spacing attributes while parsing', () => {
    expect(
      serializeHtml(parseHtml('<p data-e2-margin="8vh" data-e2-padding="-4px">Body</p>')),
    ).toBe('<p>Body</p>');
  });
});

describe('setBoxSpacing', () => {
  it('sets margin and padding on the block at the cursor', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));

    const margin = applyCommand(selected, commands.setBoxSpacing('margin', '8px 0'));
    expect(margin.changed).toBe(true);
    expect(serializeHtml(margin.state.doc)).toBe('<p data-e2-margin="8px 0 8px 0">Hello</p>');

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
      '<p data-e2-margin="0 0 12px 0">One</p><h2 data-e2-margin="0 0 12px 0">Two</h2>',
    );
  });

  it('clears the selected kind when passed null', () => {
    const initial = createEditorState('<p data-e2-margin="8px" data-e2-padding="4px">Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));
    const result = applyCommand(selected, commands.setBoxSpacing('margin', null));

    expect(serializeHtml(result.state.doc)).toBe('<p data-e2-padding="4px 4px 4px 4px">Hello</p>');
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
