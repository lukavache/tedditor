import type { Transaction } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { serializeHtml } from '../src/document';
import { buildPlugins } from '../src/plugins';
import { createEditorState } from '../src/state';

interface TextInputView {
  state: ReturnType<typeof createEditorState>;
  composing: boolean;
  dispatch: (transaction: Transaction) => void;
}

/**
 * Simulates typing the final character of an input rule. The typed character is not part of the
 * document yet, matching how ProseMirror calls `handleTextInput` before the browser inserts it.
 */
function typeAtEnd(html: string, text: string) {
  let state = createEditorState(html);
  const view: TextInputView = {
    state,
    composing: false,
    dispatch: (transaction) => {
      state = state.apply(transaction);
      view.state = state;
    },
  };

  const plugin = buildPlugins().find((candidate) => candidate.spec.isInputRules);
  const handleTextInput = plugin?.props?.handleTextInput as
    | ((view: TextInputView, from: number, to: number, text: string) => boolean)
    | undefined;
  if (!handleTextInput) throw new Error('Input rules plugin is missing.');

  const position = state.doc.content.size - 1;
  const handled = handleTextInput(view, position, position, text);

  return { handled, html: serializeHtml(state.doc) };
}

describe('autolink input rule', () => {
  it('links a URL followed by a space', () => {
    const result = typeAtEnd('<p>See https://example.com</p>', ' ');

    expect(result.handled).toBe(true);
    expect(result.html).toBe('<p>See <a href="https://example.com">https://example.com</a></p>');
  });

  it('adds https to a www URL', () => {
    const result = typeAtEnd('<p>Visit www.example.com</p>', ' ');

    expect(result.html).toBe('<p>Visit <a href="https://www.example.com">www.example.com</a></p>');
  });

  it('turns an email address into a mailto link', () => {
    const result = typeAtEnd('<p>Contact hello@example.com</p>', ' ');

    expect(result.html).toBe(
      '<p>Contact <a href="mailto:hello@example.com">hello@example.com</a></p>',
    );
  });

  it('only links the typed address, not the preceding text', () => {
    const result = typeAtEnd('<p>Docs at https://example.com/guide</p>', ' ');

    expect(result.html).toBe(
      '<p>Docs at <a href="https://example.com/guide">https://example.com/guide</a></p>',
    );
  });

  it('ignores ordinary words', () => {
    const result = typeAtEnd('<p>Hello world</p>', ' ');

    expect(result.handled).toBe(false);
    expect(result.html).toBe('<p>Hello world</p>');
  });

  it('does not link inside a code block', () => {
    const result = typeAtEnd('<pre><code>https://example.com</code></pre>', ' ');

    expect(result.handled).toBe(false);
  });
});
