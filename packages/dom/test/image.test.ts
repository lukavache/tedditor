import type { FileManagerAdapter } from '@edit2/file-manager';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, type Edit2Editor } from '../src';

let container: HTMLElement;

function mount(config: Partial<Parameters<typeof createEditor>[0]> = {}): Edit2Editor {
  return createEditor({
    target: container,
    content: '<p>Hello</p>',
    ...config,
  });
}

function createPngFile(name = 'pixel.png'): File {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  return new File([png], name, { type: 'image/png' });
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('image insertion', () => {
  it('inserts an image from a URL', () => {
    const editor = mount();

    expect(editor.insertImage({ src: 'https://cdn.example.test/cat.png', alt: 'Cat' })).toBe(true);
    expect(editor.getHTML()).toContain('<img src="https://cdn.example.test/cat.png" alt="Cat">');

    editor.destroy();
  });

  it('rejects unsafe image URLs', () => {
    const editor = mount();

    expect(editor.insertImage({ src: 'javascript:alert(1)' })).toBe(false);
    expect(editor.getHTML()).not.toContain('<img');

    editor.destroy();
  });

  it('inline fallback stores the image as a data URL', async () => {
    const editor = mount();

    const inserted = await editor.insertImageFile(createPngFile());

    expect(inserted).toBe(true);
    expect(editor.getHTML()).toMatch(/<img src="data:image\/png;base64,/);

    editor.destroy();
  });

  it('rejects non-image files', async () => {
    const onError = vi.fn();
    const editor = mount({ onError });

    const inserted = await editor.insertImageFile(
      new File(['text'], 'notes.txt', { type: 'text/plain' }),
    );

    expect(inserted).toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(editor.getHTML()).not.toContain('<img');

    editor.destroy();
  });
});

describe('image uploads', () => {
  it('uses the file manager and applies returned metadata', async () => {
    const fileManager: FileManagerAdapter = {
      upload: vi.fn(async (file, context) => {
        context.onProgress?.({ loaded: 5, total: 10, percent: 50 });
        return {
          id: 'file-1',
          name: file.name,
          url: 'https://cdn.example.test/final.png',
          mime: file.type,
          width: 640,
          height: 480,
          alt: 'A pixel',
        };
      }),
    };
    const editor = mount({ fileManager });
    const events: string[] = [];
    const uploadIds: string[] = [];
    for (const name of ['edit2:upload-start', 'edit2:upload-progress', 'edit2:upload-success']) {
      editor.root.addEventListener(name, (event) => {
        events.push(name);
        uploadIds.push((event as CustomEvent<{ uploadId: string }>).detail.uploadId);
      });
    }

    const inserted = await editor.insertImageFile(createPngFile());

    expect(inserted).toBe(true);
    expect(fileManager.upload).toHaveBeenCalledOnce();
    expect(editor.getHTML()).toContain(
      '<img src="https://cdn.example.test/final.png" alt="A pixel" width="640" height="480">',
    );
    expect(events).toEqual(['edit2:upload-start', 'edit2:upload-progress', 'edit2:upload-success']);
    expect(new Set(uploadIds).size).toBe(1);
    expect(uploadIds[0]).toBeTruthy();

    editor.destroy();
  });

  it('removes the image and reports the error when an upload fails', async () => {
    const onError = vi.fn();
    const failure = new Error('Network down');
    const fileManager: FileManagerAdapter = {
      upload: vi.fn(async () => {
        throw failure;
      }),
    };
    const editor = mount({ fileManager, onError });

    const inserted = await editor.insertImageFile(createPngFile());

    expect(inserted).toBe(false);
    expect(onError).toHaveBeenCalledWith(failure);
    expect(editor.getHTML()).not.toContain('<img');

    editor.destroy();
  });

  it('accepts a file manager after mount', async () => {
    const editor = mount();
    const upload = vi.fn(async (file: File) => ({
      id: 'late',
      name: file.name,
      url: 'https://cdn.example.test/late.png',
      mime: file.type,
    }));

    editor.setFileManager({ upload });
    await editor.insertImageFile(createPngFile());

    expect(upload).toHaveBeenCalledOnce();
    expect(editor.getHTML()).toContain('https://cdn.example.test/late.png');

    editor.destroy();
  });
});
