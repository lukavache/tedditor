import { describe, expect, it } from 'vitest';
import { commands, parseCsv } from '../src';
import { serializeHtml } from '../src/document';
import { createEditorState } from '../src/state';
import { applyCommand } from './helpers';

describe('CSV parsing', () => {
  it('parses comma-separated rows with quotes', () => {
    expect(parseCsv('Name,Role\n"Ada, Lovelace",Engineer')).toEqual([
      ['Name', 'Role'],
      ['Ada, Lovelace', 'Engineer'],
    ]);
  });

  it('supports escaped quotes and newlines inside quoted fields', () => {
    expect(parseCsv('id,note\n1,"She said ""hi""\nthen left"')).toEqual([
      ['id', 'note'],
      ['1', 'She said "hi"\nthen left'],
    ]);
  });

  it('detects semicolon and tab delimiters', () => {
    expect(parseCsv('a;b;c\n1;2;3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);

    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('ignores a byte-order mark and trailing blank lines', () => {
    expect(parseCsv('\uFEFFname,age\nAda,36\n\n')).toEqual([
      ['name', 'age'],
      ['Ada', '36'],
    ]);
  });

  it('keeps empty fields and pads missing trailing fields when building a table', () => {
    expect(parseCsv('a,,c\n1,2')).toEqual([
      ['a', '', 'c'],
      ['1', '2'],
    ]);
  });

  it('rejects multi-character delimiters', () => {
    expect(() => parseCsv('a||b', { delimiter: '||' })).toThrow(TypeError);
  });
});

describe('insertTableFromCsv', () => {
  it('inserts a header table padded to the widest record', () => {
    const initial = createEditorState('<p>Intro</p>');
    const result = applyCommand(initial, commands.insertTableFromCsv('Name,Age\nAda,36\nGrace'));
    const html = serializeHtml(result.state.doc);

    expect(result.changed).toBe(true);
    expect(html.match(/<th>/g)).toHaveLength(2);
    expect(html.match(/<td>/g)).toHaveLength(4);
    expect(html).toContain('<th><p>Name</p></th>');
    expect(html).toContain('<td><p>36</p></td>');
  });

  it('supports a body-only table and multiline cells', () => {
    const initial = createEditorState('<p>Intro</p>');
    const result = applyCommand(
      initial,
      commands.insertTableFromCsv('"one\ntwo"', { withHeaderRow: false }),
    );
    const html = serializeHtml(result.state.doc);

    expect(result.changed).toBe(true);
    expect(html).not.toContain('<th>');
    expect(html).toContain('<p>one</p><p>two</p>');
  });

  it('returns false for empty input', () => {
    const initial = createEditorState('<p>Intro</p>');

    expect(commands.insertTableFromCsv('')(initial)).toBe(false);
    expect(commands.insertTableFromCsv('\n\n')(initial)).toBe(false);
  });

  it('returns false for an invalid delimiter', () => {
    const initial = createEditorState('<p>Intro</p>');

    expect(commands.insertTableFromCsv('a,b', { delimiter: '||' })(initial)).toBe(false);
  });
});
