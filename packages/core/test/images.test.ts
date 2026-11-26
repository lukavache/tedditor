import { NodeSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { commands } from '../src';
import { parseHtml, serializeHtml } from '../src/document';
import { isSafeImageUrl } from '../src/schema';
import { createEditorState } from '../src/state';
import { applyCommand } from './helpers';

const IMAGE_HTML =
  '<p><img src="https://cdn.example.test/cat.png" alt="A cat" width="320" height="200"></p>';

describe('images', () => {
  it('round-trips image markup', () => {
    expect(serializeHtml(parseHtml(IMAGE_HTML))).toBe(IMAGE_HTML);
  });

  it('adds an empty alt attribute for accessibility', () => {
    const result = serializeHtml(parseHtml('<p><img src="/uploads/cat.png"></p>'));

    expect(result).toBe('<p><img src="/uploads/cat.png" alt=""></p>');
  });

  it('drops images with unsafe sources', () => {
    const result = serializeHtml(
      parseHtml('<p><img src="javascript:alert(1)" alt="bad"><img src="data:text/html,x"></p>'),
    );

    expect(result).not.toContain('<img');
  });

  it('keeps data image sources', () => {
    const html = '<p><img src="data:image/png;base64,iVBORw0KGgo=" alt="Pixel"></p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('round-trips image alignment', () => {
    const html = '<p><img src="/uploads/cat.png" alt="" data-e2-align="center"></p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('inserts an image at the cursor', () => {
    const initial = createEditorState('<p>Hello</p>');
    const result = applyCommand(
      initial,
      commands.insertImage({ src: 'https://cdn.example.test/cat.png', alt: 'Cat' }),
    );

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe(
      '<p><img src="https://cdn.example.test/cat.png" alt="Cat">Hello</p>',
    );
  });

  it('rejects unsafe image sources', () => {
    const initial = createEditorState('<p>Hello</p>');
    const result = applyCommand(initial, commands.insertImage({ src: 'javascript:alert(1)' }));

    expect(result.changed).toBe(false);
  });

  it('updates and removes an image by upload id', () => {
    const initial = createEditorState('<p>Hello</p>');
    const inserted = applyCommand(
      initial,
      commands.insertImage({
        src: 'blob:https://example.test/preview',
        uploadId: 'upload-1',
      }),
    );
    const updated = applyCommand(
      inserted.state,
      commands.updateImage(
        {
          src: 'https://cdn.example.test/final.png',
          alt: 'Final',
          width: 640,
          height: 480,
          uploadId: null,
        },
        'upload-1',
      ),
    );

    expect(updated.changed).toBe(true);
    expect(serializeHtml(updated.state.doc)).toContain(
      '<img src="https://cdn.example.test/final.png" alt="Final" width="640" height="480">',
    );
    expect(updated.state.doc.textBetween(0, updated.state.doc.content.size)).toBe('Hello');
  });

  it('removes an image by upload id', () => {
    const initial = createEditorState('<p>Hello</p>');
    const inserted = applyCommand(
      initial,
      commands.insertImage({ src: 'blob:https://example.test/preview', uploadId: 'upload-2' }),
    );
    const removed = applyCommand(inserted.state, commands.removeImage('upload-2'));

    expect(removed.changed).toBe(true);
    expect(serializeHtml(removed.state.doc)).not.toContain('<img');
  });

  it('updates the selected image', () => {
    const initial = createEditorState('<p><img src="https://cdn.example.test/a.png" alt="A"></p>');
    const selected = initial.apply(initial.tr.setSelection(NodeSelection.create(initial.doc, 1)));
    const result = applyCommand(selected, commands.updateImage({ alt: 'Updated' }));

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toContain('alt="Updated"');
  });
});

describe('isSafeImageUrl', () => {
  it('accepts web, blob and image data URLs', () => {
    expect(isSafeImageUrl('https://cdn.example.test/a.png')).toBe(true);
    expect(isSafeImageUrl('/uploads/a.png')).toBe(true);
    expect(isSafeImageUrl('blob:https://example.test/123')).toBe(true);
    expect(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeImageUrl('data:image/svg+xml;utf8,<svg />')).toBe(true);
  });

  it('rejects scripts, HTML data URLs and empty values', () => {
    expect(isSafeImageUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeImageUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeImageUrl('')).toBe(false);
    expect(isSafeImageUrl(null)).toBe(false);
  });
});
