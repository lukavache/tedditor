import { NodeSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { commands } from '../src';
import { parseHtml, serializeHtml } from '../src/document';
import { isSafeImageUrl, normalizeImageUrl } from '../src/schema';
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

  it('round-trips image floats', () => {
    const html = '<p><img src="/uploads/cat.png" alt="" data-e2-float="left"></p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('round-trips responsive image attributes', () => {
    const html =
      '<p><img src="/uploads/cat.png" alt="" srcset="/cat-320.png 320w, /cat-640.png 640w" sizes="(min-width: 600px) 50vw, 100vw" loading="lazy"></p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('drops unknown loading values', () => {
    const result = serializeHtml(
      parseHtml('<p><img src="/uploads/cat.png" alt="" loading="auto"></p>'),
    );

    expect(result).not.toContain('loading');
  });

  it('inserts responsive images with the requested loading strategy', () => {
    const initial = createEditorState('<p>Hello</p>');
    const result = applyCommand(
      initial,
      commands.insertImage({
        src: '/uploads/cat.png',
        srcset: '/cat-320.png 320w, /cat-640.png 640w',
        sizes: '50vw',
        loading: 'lazy',
      }),
    );

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe(
      '<p><img src="/uploads/cat.png" alt="" srcset="/cat-320.png 320w, /cat-640.png 640w" sizes="50vw" loading="lazy">Hello</p>',
    );
  });

  it('updates and clears responsive image attributes', () => {
    const initial = createEditorState('<p><img src="/uploads/cat.png" alt="Cat"></p>');
    const selected = initial.apply(initial.tr.setSelection(NodeSelection.create(initial.doc, 1)));
    const withSrcset = applyCommand(
      selected,
      commands.updateImage({ srcset: '/cat-640.png 640w', sizes: '100vw', loading: 'eager' }),
    );

    expect(serializeHtml(withSrcset.state.doc)).toContain('srcset="/cat-640.png 640w"');
    expect(serializeHtml(withSrcset.state.doc)).toContain('loading="eager"');

    const cleared = applyCommand(
      withSrcset.state,
      commands.updateImage({ srcset: null, sizes: null, loading: null }),
    );

    expect(serializeHtml(cleared.state.doc)).toBe('<p><img src="/uploads/cat.png" alt="Cat"></p>');
  });

  it('updates the selected image float', () => {
    const initial = createEditorState('<p><img src="/uploads/cat.png" alt="Cat"></p>');
    const selected = initial.apply(initial.tr.setSelection(NodeSelection.create(initial.doc, 1)));
    const result = applyCommand(selected, commands.updateImage({ float: 'right' }));

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toContain('data-e2-float="right"');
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

describe('image captions', () => {
  function selectImage(state: ReturnType<typeof createEditorState>) {
    let pos = -1;
    state.doc.descendants((node, nodePos) => {
      if (node.type.name !== 'image') return undefined;
      pos = nodePos;
      return false;
    });
    if (pos < 0) throw new Error('Image not found.');
    return state.apply(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
  }

  it('round-trips figure markup', () => {
    const html =
      '<figure><p><img src="/cat.png" alt="Cat"></p><figcaption>A cat</figcaption></figure>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('wraps loose figure images in a paragraph', () => {
    const result = serializeHtml(
      parseHtml('<figure><img src="/cat.png" alt="Cat"><figcaption>A cat</figcaption></figure>'),
    );

    expect(result).toBe(
      '<figure><p><img src="/cat.png" alt="Cat"></p><figcaption>A cat</figcaption></figure>',
    );
  });

  it('wraps the selected image and focuses an empty caption', () => {
    const initial = selectImage(createEditorState('<p><img src="/cat.png" alt="Cat"></p>'));
    const result = applyCommand(initial, commands.wrapImageInFigure());

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe(
      '<figure><p><img src="/cat.png" alt="Cat"></p><figcaption></figcaption></figure>',
    );
    expect(result.state.selection.$from.parent.type.name).toBe('figcaption');
  });

  it('keeps text around the image when wrapping', () => {
    const initial = selectImage(
      createEditorState('<p>Before <img src="/cat.png" alt="Cat"> after</p>'),
    );
    const result = applyCommand(initial, commands.wrapImageInFigure('A cat'));
    const html = serializeHtml(result.state.doc);

    expect(html).toContain('<p>Before </p>');
    expect(html).toContain('<p> after</p>');
    expect(html).toContain('<figure>');
    expect(html).toContain('<figcaption>A cat</figcaption>');
  });

  it('sets and reads the caption through the selection', () => {
    const wrapped = applyCommand(
      selectImage(createEditorState('<p><img src="/cat.png" alt="Cat"></p>')),
      commands.wrapImageInFigure(),
    );
    const updated = applyCommand(selectImage(wrapped.state), commands.setImageCaption('A cat'));

    expect(updated.changed).toBe(true);
    expect(serializeHtml(updated.state.doc)).toContain('<figcaption>A cat</figcaption>');
    expect(commands.getImageCaption(updated.state)).toBe('A cat');
  });

  it('unwraps the figure and keeps the caption as a paragraph', () => {
    const initial = selectImage(
      createEditorState(
        '<figure><p><img src="/cat.png" alt="Cat"></p><figcaption>A cat</figcaption></figure>',
      ),
    );
    const result = applyCommand(initial, commands.unwrapImageFigure());

    expect(result.changed).toBe(true);
    expect(serializeHtml(result.state.doc)).toBe(
      '<p><img src="/cat.png" alt="Cat"></p><p>A cat</p>',
    );
  });

  it('toggles a caption on and off', () => {
    const initial = selectImage(createEditorState('<p><img src="/cat.png" alt="Cat"></p>'));
    const wrapped = applyCommand(initial, commands.toggleImageCaption);

    expect(serializeHtml(wrapped.state.doc)).toContain('<figure>');

    const unwrapped = applyCommand(selectImage(wrapped.state), commands.toggleImageCaption);

    expect(serializeHtml(unwrapped.state.doc)).toBe('<p><img src="/cat.png" alt="Cat"></p>');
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

describe('normalizeImageUrl', () => {
  it('adds https to bare hosts', () => {
    expect(normalizeImageUrl('example.com/cat.png')).toBe('https://example.com/cat.png');
    expect(normalizeImageUrl('www.example.com/cat.png')).toBe('https://www.example.com/cat.png');
    expect(normalizeImageUrl('  cdn.example.test:8080/a.png?x=1  ')).toBe(
      'https://cdn.example.test:8080/a.png?x=1',
    );
  });

  it('keeps explicit schemes, protocol-relative and relative URLs', () => {
    expect(normalizeImageUrl('http://example.com/a.png')).toBe('http://example.com/a.png');
    expect(normalizeImageUrl('https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(normalizeImageUrl('//cdn.example.test/a.png')).toBe('//cdn.example.test/a.png');
    expect(normalizeImageUrl('/uploads/a.png')).toBe('/uploads/a.png');
    expect(normalizeImageUrl('./a.png')).toBe('./a.png');
    expect(normalizeImageUrl('blob:https://example.test/123')).toBe(
      'blob:https://example.test/123',
    );
    expect(normalizeImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );
  });

  it('rejects unsafe and empty values', () => {
    expect(normalizeImageUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeImageUrl('data:text/html,x')).toBeNull();
    expect(normalizeImageUrl('   ')).toBeNull();
    expect(normalizeImageUrl('')).toBeNull();
    expect(normalizeImageUrl(null)).toBeNull();
  });

  it('normalizes sources when inserting and parsing images', () => {
    const state = createEditorState();
    const inserted = applyCommand(state, commands.insertImage({ src: 'example.com/cat.png' }));
    expect(serializeHtml(inserted.state.doc)).toContain('src="https://example.com/cat.png"');

    const parsed = parseHtml('<p><img src="example.com/cat.png"></p>');
    expect(serializeHtml(parsed)).toBe('<p><img src="https://example.com/cat.png" alt=""></p>');
  });
});
