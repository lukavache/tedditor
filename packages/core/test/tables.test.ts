import { TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { commands } from '../src';
import { parseHtml, serializeHtml } from '../src/document';
import { schema } from '../src/schema';
import { createEditorState } from '../src/state';
import { applyCommand } from './helpers';

const TABLE_HTML =
  '<table><tbody><tr><th><p>Name</p></th><th><p>Age</p></th></tr><tr><td><p>Ada</p></td><td><p>36</p></td></tr></tbody></table>';

function count(html: string, tag: string): number {
  return html.match(new RegExp(`<${tag}[ >]`, 'g'))?.length ?? 0;
}

describe('tables', () => {
  it('round-trips table HTML', () => {
    expect(serializeHtml(parseHtml(TABLE_HTML))).toBe(TABLE_HTML);
  });

  it('keeps header and body cells distinct', () => {
    const doc = parseHtml(TABLE_HTML);

    expect(doc.firstChild?.type).toBe(schema.nodes.table);
    expect(count(serializeHtml(doc), 'th')).toBe(2);
    expect(count(serializeHtml(doc), 'td')).toBe(2);
  });

  it('inserts a table and moves the cursor into it', () => {
    const initial = createEditorState('<p>Intro</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 1)));
    const result = applyCommand(selected, commands.insertTable({ rows: 2, cols: 3 }));

    expect(result.changed).toBe(true);

    const html = serializeHtml(result.state.doc);

    expect(count(html, 'tr')).toBe(2);
    expect(count(html, 'th')).toBe(3);
    expect(count(html, 'td')).toBe(3);
    expect(commands.isSelectionInTable(result.state)).toBe(true);
  });

  it('inserts a table without a header row', () => {
    const initial = createEditorState('<p>Intro</p>');
    const result = applyCommand(
      initial,
      commands.insertTable({ rows: 2, cols: 2, withHeaderRow: false }),
    );
    const html = serializeHtml(result.state.doc);

    expect(count(html, 'th')).toBe(0);
    expect(count(html, 'td')).toBe(4);
  });

  it('adds and deletes rows', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));

    const withRow = applyCommand(inserted.state, commands.tableAddRowAfter);

    expect(withRow.changed).toBe(true);
    expect(count(serializeHtml(withRow.state.doc), 'tr')).toBe(3);

    const withoutRow = applyCommand(withRow.state, commands.tableDeleteRow);

    expect(count(serializeHtml(withoutRow.state.doc), 'tr')).toBe(2);
  });

  it('adds columns', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));
    const wider = applyCommand(inserted.state, commands.tableAddColumnAfter);
    const html = serializeHtml(wider.state.doc);

    expect(count(html, 'tr')).toBe(2);
    expect(count(html, 'th')).toBe(3);
    expect(count(html, 'td')).toBe(3);
  });

  it('deletes the whole table', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));
    const removed = applyCommand(inserted.state, commands.tableDelete);

    expect(removed.changed).toBe(true);
    expect(serializeHtml(removed.state.doc)).not.toContain('<table');
  });

  it('round-trips cell alignment, vertical alignment, background and border', () => {
    const html =
      '<table><tbody><tr><td data-td-cell-align="center" data-td-cell-valign="middle" data-td-cell-bg="blue" data-td-cell-border="strong"><p>A</p></td></tr></tbody></table>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('drops unknown cell attribute values while parsing', () => {
    const html =
      '<table><tbody><tr><td data-td-cell-align="justify" data-td-cell-bg="neon" data-td-cell-border="dashed"><p>A</p></td></tr></tbody></table>';

    expect(serializeHtml(parseHtml(html))).toBe(
      '<table><tbody><tr><td><p>A</p></td></tr></tbody></table>',
    );
  });

  it('sets horizontal and vertical alignment on the current cell', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));
    const aligned = applyCommand(inserted.state, commands.setTableCellAlignment('center'));

    expect(aligned.changed).toBe(true);
    expect(serializeHtml(aligned.state.doc)).toContain('data-td-cell-align="center"');

    const middle = applyCommand(aligned.state, commands.setTableCellVerticalAlignment('middle'));

    expect(serializeHtml(middle.state.doc)).toContain('data-td-cell-valign="middle"');
  });

  it('clears cell attributes when passed null', () => {
    const initial = createEditorState(
      '<table><tbody><tr><td data-td-cell-align="center" data-td-cell-bg="blue" data-td-cell-border="strong"><p>A</p></td></tr></tbody></table>',
    );
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 4)));
    const result = applyCommand(selected, commands.setTableCellAlignment(null));
    const unbordered = applyCommand(result.state, commands.setTableCellBorder(null));
    const cleared = applyCommand(unbordered.state, commands.setTableCellBackground(null));
    const html = serializeHtml(cleared.state.doc);

    expect(html).not.toContain('data-td-cell-align');
    expect(html).not.toContain('data-td-cell-bg');
    expect(html).not.toContain('data-td-cell-border');
  });

  it('rejects invalid cell attribute values', () => {
    const initial = createEditorState('<p>Intro</p>');

    expect(commands.setTableCellAlignment('justify' as never)(initial)).toBe(false);
    expect(commands.setTableCellVerticalAlignment('baseline' as never)(initial)).toBe(false);
    expect(commands.setTableCellBackground('neon' as never)(initial)).toBe(false);
    expect(commands.setTableCellBorder('dashed' as never)(initial)).toBe(false);
  });

  it('toggles table presentation flags', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));

    const striped = applyCommand(inserted.state, commands.toggleTableStyle('striped'));
    expect(serializeHtml(striped.state.doc)).toContain('data-td-striped="true"');

    const unstriped = applyCommand(striped.state, commands.toggleTableStyle('striped'));
    expect(serializeHtml(unstriped.state.doc)).not.toContain('data-td-striped');

    const compact = applyCommand(inserted.state, commands.setTableStyle({ compact: true }));
    expect(serializeHtml(compact.state.doc)).toContain('data-td-compact="true"');
  });

  it('round-trips table presentation flags', () => {
    const html =
      '<table data-td-bordered="true" data-td-striped="true" data-td-compact="true"><tbody><tr><td><p>A</p></td></tr></tbody></table>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('rejects an empty table style patch', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));

    expect(commands.setTableStyle({})(inserted.state)).toBe(false);
  });

  it('distributes column widths evenly', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 3 }));
    const even = applyCommand(inserted.state, commands.tableDistributeColumns);
    const html = serializeHtml(even.state.doc);

    expect(even.changed).toBe(true);
    expect(html.match(/data-colwidth="120"/g)).toHaveLength(6);
  });

  it('sets, reads and clears a table caption', () => {
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 2, cols: 2 }));

    const captioned = applyCommand(inserted.state, commands.setTableCaption('  Quarterly  '));
    expect(captioned.changed).toBe(true);
    expect(commands.getTableCaption(captioned.state)).toBe('Quarterly');
    expect(serializeHtml(captioned.state.doc)).toContain('<caption>Quarterly</caption>');

    const cleared = applyCommand(captioned.state, commands.setTableCaption(null));
    expect(cleared.changed).toBe(true);
    expect(commands.getTableCaption(cleared.state)).toBeNull();
    expect(serializeHtml(cleared.state.doc)).not.toContain('<caption>');
  });

  it('round-trips a table caption before the table body', () => {
    const html =
      '<table><caption>Revenue</caption><tbody><tr><td><p>1</p></td></tr></tbody></table>';

    const doc = parseHtml(html);

    expect(serializeHtml(doc)).toBe(html);
  });

  it('keeps header and body rows when a caption is present', () => {
    const html =
      '<table><caption>Revenue</caption><thead><tr><th><p>Quarter</p></th></tr></thead><tbody><tr><td><p>Q1</p></td></tr></tbody></table>';

    const output = serializeHtml(parseHtml(html));

    expect(output).toContain('<caption>Revenue</caption>');
    expect(output).toContain('<th><p>Quarter</p></th>');
    expect(output).toContain('<td><p>Q1</p></td>');
  });

  it('returns false when setting a caption outside a table', () => {
    const initial = createEditorState('<p>Intro</p>');

    expect(commands.setTableCaption('Nope')(initial)).toBe(false);
    expect(commands.getTableCaption(initial)).toBeNull();
  });
});

describe('block spacing', () => {
  it('sets a spacing token at the cursor', () => {
    const initial = createEditorState('<p>Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));
    const result = applyCommand(selected, commands.setSpacing('lg'));

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p data-td-spacing="lg">Hello</p>');
    expect(commands.getSpacing(result.state)).toBe('lg');
  });

  it('resets spacing to the default', () => {
    const initial = createEditorState('<p data-td-spacing="md">Hello</p>');
    const selected = initial.apply(initial.tr.setSelection(TextSelection.create(initial.doc, 3)));
    const result = applyCommand(selected, commands.setSpacing(null));

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe('<p>Hello</p>');
    expect(commands.getSpacing(result.state)).toBeNull();
  });

  it('applies spacing to every selected block', () => {
    const initial = createEditorState('<p>One</p><h2>Two</h2>');
    const selected = initial.apply(
      initial.tr.setSelection(TextSelection.create(initial.doc, 1, initial.doc.content.size - 1)),
    );
    const result = applyCommand(selected, commands.setSpacing('sm'));
    const html = serializeHtml(result.state.doc);

    expect(html).toBe('<p data-td-spacing="sm">One</p><h2 data-td-spacing="sm">Two</h2>');
  });

  it('round-trips the spacing attribute', () => {
    const html = '<h2 data-td-spacing="xl">Title</h2><p data-td-spacing="none">Body</p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('drops unknown spacing tokens while parsing', () => {
    expect(serializeHtml(parseHtml('<p data-td-spacing="huge">Body</p>'))).toBe('<p>Body</p>');
  });

  it('rejects invalid spacing values', () => {
    const initial = createEditorState('<p>Hello</p>');

    expect(commands.setSpacing('huge' as never)(initial)).toBe(false);
  });
});
