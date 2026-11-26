import { describe, expect, it } from 'vitest';
import { commands } from '../src';
import { serializeHtml } from '../src/document';
import { createEditorState } from '../src/state';
import { applyCommand } from './helpers';

describe('large tables', () => {
  it('builds, formats and serializes a 100 × 12 table', () => {
    const started = performance.now();
    const initial = createEditorState('<p>Intro</p>');
    const inserted = applyCommand(initial, commands.insertTable({ rows: 100, cols: 12 }));

    expect(inserted.changed).toBe(true);
    expect(inserted.state.doc.nodeAt(0)?.type.name).toBe('table');

    const distributed = applyCommand(inserted.state, commands.tableDistributeColumns);
    expect(distributed.changed).toBe(true);

    const html = serializeHtml(distributed.state.doc);

    expect(html.match(/<tr>/g)).toHaveLength(100);
    expect(html.match(/<td|<th/g)).toHaveLength(1200);
    expect(performance.now() - started).toBeLessThan(5000);
  }, 15000);
});
