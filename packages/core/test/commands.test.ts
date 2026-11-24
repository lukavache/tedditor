import type { Command, EditorState } from 'prosemirror-state';
import { TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { commands } from '../src';
import { serializeHtml } from '../src/document';
import { createEditorState } from '../src/state';

function applyCommand(state: EditorState, command: Command) {
  let next = state;
  let changed = false;

  changed = command(state, (tr) => {
    next = state.apply(tr);
  });

  return { changed, state: next };
}

describe('commands', () => {
  it('toggles bold on a selection', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 1, 6)),
    );
    const result = applyCommand(selected, commands.toggleBold);

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p><strong>Hello</strong></p>');
  });

  it('sets a heading', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 1)));
    const result = applyCommand(selected, commands.setHeading(2));

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<h2>Hello</h2>');
  });

  it('wraps a paragraph in a bullet list', () => {
    const initial = createEditorState('<p>One</p><p>Two</p>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 1, 4)),
    );
    const result = applyCommand(selected, commands.toggleBulletList);

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toContain('<ul>');
    expect(serializeHtml(result.state.doc)).toContain('<li><p>One</p></li>');
  });

  it('toggles bold back off', () => {
    const initial = createEditorState('<p><strong>Hello</strong></p>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 1, 6)),
    );
    const result = applyCommand(selected, commands.toggleBold);

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p>Hello</p>');
  });

  it('unwraps a list when toggled again', () => {
    const initial = createEditorState('<ul><li><p>One</p></li></ul>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 3, 6)),
    );
    const result = applyCommand(selected, commands.toggleBulletList);

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p>One</p>');
  });

  it('toggles a blockquote both ways', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 1)));
    const wrapped = applyCommand(selected, commands.toggleBlockquote);

    expect(serializeHtml(wrapped.state.doc)).toBe('<blockquote><p>Hello</p></blockquote>');

    const unwrapped = applyCommand(wrapped.state, commands.toggleBlockquote);

    expect(serializeHtml(unwrapped.state.doc)).toBe('<p>Hello</p>');
  });

  it('inserts a hard break', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 6)));
    const result = applyCommand(selected, commands.insertHardBreak);

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p>Hello<br></p>');
  });
});
