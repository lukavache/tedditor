import { TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { commands } from '../src';
import { serializeHtml } from '../src/document';
import { sanitizeHtml } from '../src/sanitize';
import { createEditorState } from '../src/state';
import { applyCommand } from './helpers';

function cursor(html: string, from: number, to = from) {
  const initial = createEditorState(html);
  return initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, from, to)));
}

describe('alignment', () => {
  it('sets and reads alignment on the block at the cursor', () => {
    const initial = cursor('<p>Hello</p>', 1);
    const result = applyCommand(initial, commands.setAlignment('center'));

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p data-e2-align="center">Hello</p>');
    expect(commands.getAlignment(result.state)).toBe('center');
  });

  it('applies alignment to every selected block', () => {
    const initial = cursor('<p>One</p><h2>Two</h2>', 1, 9);
    const result = applyCommand(initial, commands.setAlignment('right'));
    const html = serializeHtml(result.state.doc);

    expect(html).toContain('<p data-e2-align="right">One</p>');
    expect(html).toContain('<h2 data-e2-align="right">Two</h2>');
  });

  it('resets alignment with null', () => {
    const initial = cursor('<p data-e2-align="center">Hello</p>', 1);
    const result = applyCommand(initial, commands.setAlignment(null));

    expect(serializeHtml(result.state.doc)).toBe('<p>Hello</p>');
  });
});

describe('text color and highlight', () => {
  it('applies and reads a text color', () => {
    const initial = cursor('<p>Hello</p>', 1, 6);
    const result = applyCommand(initial, commands.setTextColor('red'));

    expect(serializeHtml(result.state.doc)).toBe('<p><span data-e2-color="red">Hello</span></p>');
    expect(commands.getTextColor(result.state)).toBe('red');
  });

  it('applies and reads a highlight', () => {
    const initial = cursor('<p>Hello</p>', 1, 6);
    const result = applyCommand(initial, commands.setHighlight('yellow'));

    expect(serializeHtml(result.state.doc)).toBe(
      '<p><span data-e2-highlight="yellow">Hello</span></p>',
    );
    expect(commands.getHighlight(result.state)).toBe('yellow');
  });

  it('applies and reads a custom hex text color', () => {
    const initial = cursor('<p>Hello</p>', 1, 6);
    const result = applyCommand(initial, commands.setTextColor('#FF5500'));

    expect(serializeHtml(result.state.doc)).toBe(
      '<p><span data-e2-color="#ff5500">Hello</span></p>',
    );
    expect(commands.getTextColor(result.state)).toBe('#ff5500');
  });

  it('applies custom highlight colors and rejects invalid values', () => {
    const initial = cursor('<p>Hello</p>', 1, 6);
    const result = applyCommand(initial, commands.setHighlight('#00ff00'));

    expect(serializeHtml(result.state.doc)).toBe(
      '<p><span data-e2-highlight="#00ff00">Hello</span></p>',
    );
    expect(commands.getHighlight(result.state)).toBe('#00ff00');

    const rejected = applyCommand(initial, commands.setTextColor('rgb(0, 0, 0)' as never));
    expect(rejected.changed).toBe(false);
    expect(serializeHtml(rejected.state.doc)).toBe('<p>Hello</p>');
  });

  it('removes color marks with null', () => {
    const initial = cursor('<p><span data-e2-color="blue">Hello</span></p>', 1, 6);
    const result = applyCommand(initial, commands.setTextColor(null));

    expect(serializeHtml(result.state.doc)).toBe('<p>Hello</p>');
    expect(commands.getTextColor(result.state)).toBeNull();
  });
});

describe('superscript and subscript', () => {
  it('toggles superscript', () => {
    const initial = cursor('<p>H2O</p>', 2, 3);
    const result = applyCommand(initial, commands.toggleSuperscript);

    expect(serializeHtml(result.state.doc)).toBe('<p>H<sup>2</sup>O</p>');
  });

  it('toggles subscript', () => {
    const initial = cursor('<p>H2O</p>', 2, 3);
    const result = applyCommand(initial, commands.toggleSubscript);

    expect(serializeHtml(result.state.doc)).toBe('<p>H<sub>2</sub>O</p>');
  });
});

describe('clear formatting', () => {
  it('removes marks and turns headings into paragraphs', () => {
    const initial = cursor('<h2><strong>Hello</strong> world</h2>', 1, 12);
    const result = applyCommand(initial, commands.clearFormatting);

    expect(serializeHtml(result.state.doc)).toBe('<p>Hello world</p>');
  });
});

describe('links', () => {
  it('adds a link to the selection', () => {
    const initial = cursor('<p>Hello</p>', 1, 6);
    const result = applyCommand(
      initial,
      commands.setLink({ href: 'https://example.com', title: 'Example' }),
    );

    expect(serializeHtml(result.state.doc)).toBe(
      '<p><a href="https://example.com" title="Example">Hello</a></p>',
    );
    expect(commands.getLink(result.state)).toMatchObject({
      href: 'https://example.com',
      title: 'Example',
    });
  });

  it('inserts link text when the selection is empty', () => {
    const initial = cursor('<p></p>', 1);
    const result = applyCommand(
      initial,
      commands.setLink({ href: 'https://example.com', text: 'Example' }),
    );

    expect(serializeHtml(result.state.doc)).toBe(
      '<p><a href="https://example.com">Example</a></p>',
    );
  });

  it('rejects unsafe URLs', () => {
    const initial = cursor('<p>Hello</p>', 1, 6);
    const result = applyCommand(initial, commands.setLink({ href: 'javascript:alert(1)' }));

    expect(result.changed).toBe(false);
    expect(serializeHtml(result.state.doc)).toBe('<p>Hello</p>');
  });

  it('removes a link', () => {
    const initial = cursor('<p><a href="https://example.com">Hello</a></p>', 1, 6);
    const result = applyCommand(initial, commands.removeLink);

    expect(serializeHtml(result.state.doc)).toBe('<p>Hello</p>');
  });
});

describe('task lists', () => {
  it('wraps blocks in a task list', () => {
    const initial = cursor('<p>Buy milk</p>', 1);
    const result = applyCommand(initial, commands.toggleTaskList);

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe(
      '<ul data-e2-task-list="true"><li data-e2-checked="false"><p>Buy milk</p></li></ul>',
    );
  });

  it('unwraps an existing task list', () => {
    const initial = cursor(
      '<ul data-e2-task-list="true"><li data-e2-checked="false"><p>Buy milk</p></li></ul>',
      3,
    );
    const result = applyCommand(initial, commands.toggleTaskList);

    expect(serializeHtml(result.state.doc)).toBe('<p>Buy milk</p>');
  });

  it('converts a bullet list to a task list', () => {
    const initial = cursor('<ul><li><p>One</p></li><li><p>Two</p></li></ul>', 3);
    const result = applyCommand(initial, commands.toggleTaskList);
    const html = serializeHtml(result.state.doc);

    expect(html).toContain('<ul data-e2-task-list="true">');
    expect(html).toContain('<li data-e2-checked="false"><p>One</p></li>');
    expect(html).toContain('<li data-e2-checked="false"><p>Two</p></li>');
  });

  it('toggles the checked state at the cursor', () => {
    const initial = cursor(
      '<ul data-e2-task-list="true"><li data-e2-checked="false"><p>Buy milk</p></li></ul>',
      3,
    );
    const result = applyCommand(initial, commands.setTaskChecked());

    expect(serializeHtml(result.state.doc)).toContain('<li data-e2-checked="true">');
    expect(commands.setTaskChecked(true)(result.state, undefined)).toBe(false);
  });
});

describe('phase 1 sanitizer allowlist', () => {
  it('keeps color, highlight and task list markup', () => {
    const html =
      '<p data-e2-align="center"><span data-e2-color="red"><span data-e2-highlight="yellow">Hi</span></span></p><ul data-e2-task-list="true"><li data-e2-checked="true"><p><sup>1</sup><sub>2</sub></p></li></ul>';

    expect(sanitizeHtml(html)).toBe(html);
  });
});
