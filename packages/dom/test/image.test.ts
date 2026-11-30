import type { FileManagerAdapter } from '@tadditor/file-manager';
import { redoNoScroll, undoNoScroll } from 'prosemirror-history';
import { NodeSelection } from 'prosemirror-state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, type TadditorEditor } from '../src';

let container: HTMLElement;

function mount(config: Partial<Parameters<typeof createEditor>[0]> = {}): TadditorEditor {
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

function selectImage(editor: TadditorEditor): number {
  let pos: number | null = null;

  editor.state.doc.descendants((node, nodePos) => {
    if (node.type.name !== 'image') return true;
    pos = nodePos;
    return false;
  });

  if (pos == null) throw new Error('No image in the document.');

  editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));

  return pos;
}

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: originalCreateObjectURL,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: originalRevokeObjectURL,
  });
});

describe('image insertion', () => {
  it('inserts an image from a URL', () => {
    const editor = mount();

    expect(editor.insertImage({ src: 'https://cdn.example.test/cat.png', alt: 'Cat' })).toBe(true);
    expect(editor.getHTML()).toContain(
      '<img src="https://cdn.example.test/cat.png" alt="Cat" loading="lazy">',
    );

    editor.destroy();
  });

  it('applies lazy loading to inserted images by default', () => {
    const editor = mount();

    editor.insertImage({ src: 'https://cdn.example.test/cat.png', alt: 'Cat' });
    expect(editor.getHTML()).toContain('loading="lazy"');

    editor.destroy();
  });

  it('can disable or override the default loading strategy', () => {
    const eager = mount({ imageLoading: 'eager' });
    eager.insertImage({ src: 'https://cdn.example.test/cat.png' });
    expect(eager.getHTML()).toContain('loading="eager"');

    const off = mount({ imageLoading: false });
    off.insertImage({ src: 'https://cdn.example.test/cat.png' });
    expect(off.getHTML()).not.toContain('loading');

    const perImage = mount({ imageLoading: 'lazy' });
    perImage.insertImage({ src: 'https://cdn.example.test/cat.png', loading: null });
    expect(perImage.getHTML()).not.toContain('loading');

    eager.destroy();
    off.destroy();
    perImage.destroy();
  });

  it('rejects invalid loading strategies at mount', () => {
    expect(() => mount({ imageLoading: 'auto' as never })).toThrow(/imageLoading/);
  });

  it('copies responsive attributes from a browsed file', () => {
    const editor = mount();

    editor.insertImageItem({
      id: 'cat',
      name: 'cat.png',
      url: 'https://cdn.example.test/cat.png',
      mime: 'image/png',
      srcset:
        'https://cdn.example.test/cat-320.png 320w, https://cdn.example.test/cat-640.png 640w',
      sizes: '50vw',
    });

    const html = editor.getHTML();
    expect(html).toContain('srcset="https://cdn.example.test/cat-320.png 320w');
    expect(html).toContain('sizes="50vw"');
    expect(html).toContain('loading="lazy"');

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
    for (const name of [
      'tadditor:upload-start',
      'tadditor:upload-progress',
      'tadditor:upload-success',
    ]) {
      editor.root.addEventListener(name, (event) => {
        events.push(name);
        uploadIds.push((event as CustomEvent<{ uploadId: string }>).detail.uploadId);
      });
    }

    const inserted = await editor.insertImageFile(createPngFile());

    expect(inserted).toBe(true);
    expect(fileManager.upload).toHaveBeenCalledOnce();
    expect(editor.getHTML()).toContain(
      '<img src="https://cdn.example.test/final.png" alt="A pixel" width="640" height="480" loading="lazy">',
    );
    expect(events).toEqual([
      'tadditor:upload-start',
      'tadditor:upload-progress',
      'tadditor:upload-success',
    ]);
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

describe('image controls', () => {
  const IMAGE = '<p><img src="https://cdn.example.test/cat.png" alt="Cat"></p>';

  it('shows the image toolbar and applies alignment', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    const toolbar = container.querySelector<HTMLElement>('.td-image-toolbar');
    if (!toolbar) throw new Error('Image toolbar is missing.');

    expect(toolbar.hidden).toBe(false);

    toolbar
      .querySelector<HTMLButtonElement>('[data-image-align="center"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).toContain('data-td-align="center"');
    expect(toolbar.querySelector('[data-image-align="center"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );

    editor.destroy();
  });

  it('edits alt text from the image dialog', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="alt"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const dialog = container.querySelector<HTMLElement>('.td-image-dialog');
    if (!dialog) throw new Error('Image dialog is missing.');

    const alt = dialog.querySelector<HTMLInputElement>('input[name="alt"]');
    if (!alt) throw new Error('Alt input is missing.');

    alt.value = 'A relaxed cat';
    dialog
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(editor.getHTML()).toContain('alt="A relaxed cat"');
    expect(container.querySelector('.td-image-dialog')).toBeNull();

    editor.destroy();
  });

  it('keeps stored dimensions when only metadata changes', () => {
    const editor = mount({
      content:
        '<p><img src="https://cdn.example.test/cat.png" alt="Cat" width="200" height="100"></p>',
    });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="alt"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const dialog = container.querySelector<HTMLElement>('.td-image-dialog');
    const alt = dialog?.querySelector<HTMLInputElement>('input[name="alt"]');
    if (!dialog || !alt) throw new Error('Image dialog is missing.');

    alt.value = 'A relaxed cat';
    dialog
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    const html = editor.getHTML();
    expect(html).toContain('alt="A relaxed cat"');
    expect(html).toContain('width="200"');
    expect(html).toContain('height="100"');

    editor.destroy();
  });

  it('edits the image URL and layout from the image dialog', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="alt"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const dialog = container.querySelector<HTMLElement>('.td-image-dialog');
    if (!dialog) throw new Error('Image dialog is missing.');

    const src = dialog.querySelector<HTMLInputElement>('input[name="src"]');
    const width = dialog.querySelector<HTMLInputElement>('input[name="width"]');
    const alignment = dialog.querySelector<HTMLSelectElement>('select[name="alignment"]');
    const float = dialog.querySelector<HTMLSelectElement>('select[name="float"]');
    if (!src || !width || !alignment || !float) throw new Error('Image dialog fields are missing.');

    src.value = 'cdn.example.test/new-cat.png';
    width.value = '320';
    alignment.value = 'right';
    float.value = 'left';

    dialog
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    const html = editor.getHTML();
    expect(html).toContain('src="https://cdn.example.test/new-cat.png"');
    expect(html).toContain('width="320"');
    expect(html).toContain('data-td-align="right"');
    expect(html).toContain('data-td-float="left"');
    expect(container.querySelector('.td-image-dialog')).toBeNull();

    editor.destroy();
  });

  it('rejects an unsafe image URL in the dialog', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="alt"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const dialog = container.querySelector<HTMLElement>('.td-image-dialog');
    if (!dialog) throw new Error('Image dialog is missing.');

    const src = dialog.querySelector<HTMLInputElement>('input[name="src"]');
    if (!src) throw new Error('URL input is missing.');
    src.value = 'javascript:alert(1)';

    dialog
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(editor.getHTML()).toContain('src="https://cdn.example.test/cat.png"');
    expect(dialog.querySelector('.td-link-dialog__error')?.textContent).toMatch(/valid/i);

    editor.destroy();
  });

  it('combines captions and floating controls in the image dialog', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="alt"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const dialog = container.querySelector<HTMLElement>('.td-image-dialog');
    if (!dialog) throw new Error('Image dialog is missing.');

    const captionToggle = dialog.querySelector<HTMLInputElement>('input[name="captionEnabled"]');
    const caption = dialog.querySelector<HTMLInputElement>('input[name="caption"]');
    const float = dialog.querySelector<HTMLSelectElement>('select[name="float"]');
    if (!captionToggle || !caption || !float) throw new Error('Caption fields are missing.');

    captionToggle.checked = true;
    captionToggle.dispatchEvent(new Event('change', { bubbles: true }));

    expect(float.disabled).toBe(true);
    expect(caption.hidden).toBe(false);

    caption.value = 'A relaxed cat';
    dialog
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    const html = editor.getHTML();
    expect(html).toContain('<figure>');
    expect(html).toContain('<figcaption>A relaxed cat</figcaption>');
    expect(html).not.toContain('data-td-float');

    editor.destroy();
  });

  it('removes an image from the image dialog', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="alt"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    container
      .querySelector<HTMLButtonElement>('.td-image-dialog [data-action="remove"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).not.toContain('<img');
    expect(container.querySelector('.td-image-dialog')).toBeNull();

    editor.destroy();
  });

  it('removes the selected image from the toolbar', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    container
      .querySelector<HTMLButtonElement>('[data-image-action="delete"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).not.toContain('<img');
    expect(container.querySelector<HTMLElement>('.td-image-toolbar')?.hidden).toBe(true);

    editor.destroy();
  });

  it('floats the selected image from the toolbar', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    const toolbar = container.querySelector<HTMLElement>('.td-image-toolbar');
    if (!toolbar) throw new Error('Image toolbar is missing.');

    const left = toolbar.querySelector<HTMLButtonElement>('[data-image-float="left"]');
    if (!left) throw new Error('Float button is missing.');
    expect(left.getAttribute('aria-pressed')).toBe('false');

    left.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).toContain('data-td-float="left"');
    expect(left.getAttribute('aria-pressed')).toBe('true');

    left.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).not.toContain('data-td-float');

    editor.destroy();
  });

  it('exposes the image float API', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    expect(editor.setImageFloat('right')).toBe(true);
    expect(editor.getHTML()).toContain('data-td-float="right"');
    expect(editor.setImageFloat(null)).toBe(true);
    expect(editor.getHTML()).not.toContain('data-td-float');

    editor.destroy();
  });

  it('resizes the selected image from the keyboard while keeping the ratio', () => {
    const editor = mount({
      content:
        '<p><img src="https://cdn.example.test/cat.png" alt="Cat" width="200" height="100"></p>',
    });
    selectImage(editor);

    expect(editor.resizeImageBy(20)).toBe(true);
    expect(editor.getHTML()).toContain('width="220" height="110"');

    expect(editor.resizeImageBy(-40)).toBe(true);
    expect(editor.getHTML()).toContain('width="180" height="90"');

    editor.destroy();
  });

  it('handles Alt+Arrow keys when an image is selected', () => {
    const editor = mount({
      content:
        '<p><img src="https://cdn.example.test/cat.png" alt="Cat" width="200" height="100"></p>',
    });
    selectImage(editor);

    const dom = container.querySelector<HTMLElement>('.td-prosemirror');
    if (!dom) throw new Error('Editor DOM is missing.');

    const right = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    dom.dispatchEvent(right);

    expect(editor.getHTML()).toContain('width="210" height="105"');

    const leftSmall = new KeyboardEvent('keydown', {
      key: 'ArrowLeft',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    dom.dispatchEvent(leftSmall);

    expect(editor.getHTML()).toContain('width="209" height="105"');

    editor.destroy();
  });

  it('links and unlinks the selected image', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    expect(editor.setLink({ href: 'https://example.test/page' })).toBe(true);
    expect(editor.getHTML()).toContain(
      '<a href="https://example.test/page"><img src="https://cdn.example.test/cat.png" alt="Cat"></a>',
    );
    expect(editor.getLink()).toMatchObject({ href: 'https://example.test/page' });

    expect(editor.removeLink()).toBe(true);
    expect(editor.getHTML()).toBe(IMAGE);

    editor.destroy();
  });

  it('adds and removes a caption from the image toolbar', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    const caption = container.querySelector<HTMLButtonElement>('[data-image-action="caption"]');
    if (!caption) throw new Error('Caption button is missing.');
    expect(caption.getAttribute('aria-pressed')).toBe('false');

    caption.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).toContain('<figure>');
    expect(editor.getHTML()).toContain('<figcaption></figcaption>');
    expect(container.querySelector<HTMLElement>('.td-image-toolbar')?.hidden).toBe(true);

    selectImage(editor);
    const reselected = container.querySelector<HTMLButtonElement>('[data-image-action="caption"]');
    expect(reselected?.getAttribute('aria-pressed')).toBe('true');
    reselected?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).not.toContain('<figure>');

    editor.destroy();
  });

  it('exposes caption APIs', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    expect(editor.getImageCaption()).toBeNull();
    expect(editor.setImageCaption('A relaxed cat')).toBe(true);
    expect(editor.getHTML()).toContain('<figure>');
    expect(editor.getHTML()).toContain('<figcaption>A relaxed cat</figcaption>');
    expect(editor.getImageCaption()).toBe('A relaxed cat');

    expect(editor.toggleImageCaption()).toBe(true);
    expect(editor.getHTML()).not.toContain('<figure>');
    expect(editor.getHTML()).toContain('<p>A relaxed cat</p>');

    editor.destroy();
  });

  it('can hide the image toolbar', () => {
    const editor = mount({ content: IMAGE, imageToolbar: false });
    selectImage(editor);

    expect(container.querySelector('.td-image-toolbar')).toBeNull();

    editor.destroy();
  });

  it('exposes image alignment, alt and removal APIs', () => {
    const editor = mount({ content: IMAGE });
    selectImage(editor);

    expect(editor.setImageAlignment('right')).toBe(true);
    expect(editor.getHTML()).toContain('data-td-align="right"');
    expect(editor.setImageAlt('Cat on a mat')).toBe(true);
    expect(editor.getHTML()).toContain('alt="Cat on a mat"');
    expect(editor.removeImage()).toBe(true);
    expect(editor.getHTML()).not.toContain('<img');

    editor.destroy();
  });

  it('replaces an image while preserving size and alignment', async () => {
    const editor = mount({
      content:
        '<p><img src="https://cdn.example.test/cat.png" alt="Old cat" width="120" data-td-align="center"></p>',
    });
    const pos = selectImage(editor);

    const replaced = await editor.replaceImageFile(createPngFile('new.png'), pos);
    const html = editor.getHTML();

    expect(replaced).toBe(true);
    expect(html).toMatch(/src="data:image\/png;base64,/);
    expect(html).toContain('width="120"');
    expect(html).toContain('data-td-align="center"');
    expect(html).toContain('alt="Old cat"');

    editor.destroy();
  });
});

describe('media browser', () => {
  const ITEM = {
    id: 'cat',
    name: 'cat.png',
    url: 'https://cdn.example.test/cat.png',
    mime: 'image/png',
    alt: 'A cat',
    width: 320,
    height: 200,
  };

  it('uses the adapter browse() method before the native picker', async () => {
    const browse = vi.fn(async () => ITEM);
    const editor = mount({ fileManager: { browse } });

    await editor.pickImage();

    expect(browse).toHaveBeenCalledWith({
      kind: 'image',
      accept: 'image/*',
      multiple: true,
    });
    expect(editor.getHTML()).toContain('src="https://cdn.example.test/cat.png"');
    expect(editor.getHTML()).toContain('alt="A cat"');
    expect(editor.getHTML()).toContain('width="320"');

    editor.destroy();
  });

  it('opens the built-in browser when the adapter can list files', async () => {
    const editor = mount({
      fileManager: { list: vi.fn(async () => [ITEM]) },
    });
    const onBrowse = vi.fn();
    editor.root.addEventListener('tadditor:file-browse', onBrowse);

    const promise = editor.pickImage();

    await vi.waitFor(() => expect(container.querySelectorAll('.td-browse__card')).toHaveLength(1));
    expect(onBrowse).toHaveBeenCalledOnce();

    container.querySelector<HTMLButtonElement>('.td-browse__card')?.click();
    container
      .querySelector<HTMLButtonElement>('.td-browse [data-action="confirm"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await promise;

    expect(editor.getHTML()).toContain('src="https://cdn.example.test/cat.png"');
    expect(container.querySelector('.td-browse')).toBeNull();

    editor.destroy();
  });

  it('replaces an image with a browsed item and keeps its layout', async () => {
    const editor = mount({
      content:
        '<p><img src="https://cdn.example.test/old.png" alt="Old" width="120" data-td-align="right"></p>',
      fileManager: { list: vi.fn(async () => [ITEM]) },
    });
    selectImage(editor);

    const promise = editor.replaceImage();
    await vi.waitFor(() => expect(container.querySelectorAll('.td-browse__card')).toHaveLength(1));

    container.querySelector<HTMLButtonElement>('.td-browse__card')?.click();
    container
      .querySelector<HTMLButtonElement>('.td-browse [data-action="confirm"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    await expect(promise).resolves.toBe(true);

    const html = editor.getHTML();
    expect(html).toContain('src="https://cdn.example.test/cat.png"');
    expect(html).toContain('alt="Old"');
    expect(html).toContain('width="120"');
    expect(html).toContain('data-td-align="right"');

    editor.destroy();
  });

  it('reports whether the adapter can browse', () => {
    const editor = mount();
    expect(editor.canBrowseFiles()).toBe(false);

    editor.setFileManager({ upload: async (file) => ({ ...ITEM, name: file.name }) });
    expect(editor.canBrowseFiles()).toBe(false);

    editor.setFileManager({ list: async () => [] });
    expect(editor.canBrowseFiles()).toBe(true);

    editor.setFileManager({ browse: async () => null });
    expect(editor.canBrowseFiles()).toBe(true);

    editor.destroy();
  });
});

describe('upload lifecycle', () => {
  it('cancels an in-flight upload and removes the preview', async () => {
    const upload = vi.fn(
      (_file: File, context: { signal?: AbortSignal } = {}) =>
        new Promise<never>((_, reject) => {
          context.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    const editor = mount({ fileManager: { upload } });
    const cancelled = vi.fn();
    editor.root.addEventListener('tadditor:upload-cancel', cancelled);

    const promise = editor.insertImageFile(createPngFile());
    await vi.waitFor(() => expect(editor.getActiveUploads()).toHaveLength(1));

    const [{ uploadId }] = editor.getActiveUploads();
    expect(editor.cancelUpload(uploadId)).toBe(true);

    await expect(promise).resolves.toBe(false);
    expect(cancelled).toHaveBeenCalledOnce();
    expect(editor.getActiveUploads()).toHaveLength(0);
    expect(editor.getHTML()).not.toContain('<img');

    editor.destroy();
  });

  it('retries a failed upload', async () => {
    let attempt = 0;
    const upload = vi.fn(async (file: File) => {
      attempt += 1;

      if (attempt === 1) throw new Error('offline');

      return {
        id: 'retried',
        name: file.name,
        url: 'https://cdn.example.test/retried.png',
        mime: file.type,
      };
    });
    const editor = mount({ fileManager: { upload } });
    const uploadIds: string[] = [];
    editor.root.addEventListener('tadditor:upload-error', (event) => {
      uploadIds.push((event as CustomEvent<{ uploadId: string }>).detail.uploadId);
    });

    await expect(editor.insertImageFile(createPngFile())).resolves.toBe(false);
    expect(uploadIds).toHaveLength(1);
    expect(editor.getHTML()).not.toContain('<img');

    await expect(editor.retryUpload(uploadIds[0] as string)).resolves.toBe(true);
    expect(editor.getHTML()).toContain('src="https://cdn.example.test/retried.png"');

    editor.destroy();
  });

  it('shows upload progress and cancels from the image overlay', async () => {
    const createObjectURL = vi.fn(() => 'blob:https://example.test/preview');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });

    const upload = vi.fn(
      (_file: File, context: { signal?: AbortSignal } = {}) =>
        new Promise<never>((_, reject) => {
          context.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    const editor = mount({ fileManager: { upload } });

    const promise = editor.insertImageFile(createPngFile());
    await vi.waitFor(() => expect(editor.getActiveUploads()).toHaveLength(1));

    const overlay = container.querySelector<HTMLElement>('.td-image__overlay');
    if (!overlay) throw new Error('Upload overlay is missing.');
    expect(overlay.hidden).toBe(false);
    expect(container.querySelector('.td-image__status')?.textContent).toBe('Uploading…');

    const [{ uploadId }] = editor.getActiveUploads();
    editor.root.dispatchEvent(
      new CustomEvent('tadditor:upload-progress', {
        detail: { uploadId, loaded: 40, total: 100, percent: 40 },
      }),
    );

    expect(container.querySelector('.td-image__status')?.textContent).toBe('Uploading 40%');
    expect(container.querySelector<HTMLElement>('.td-image__progress')?.hidden).toBe(false);

    container
      .querySelector<HTMLButtonElement>('.td-image__cancel')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    await expect(promise).resolves.toBe(false);
    expect(editor.getHTML()).not.toContain('<img');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:https://example.test/preview');

    editor.destroy();
  });

  it('hides the upload overlay after the upload finishes', async () => {
    const editor = mount({
      fileManager: {
        upload: async (file) => ({
          id: 'done',
          name: file.name,
          url: 'https://cdn.example.test/done.png',
          mime: file.type,
        }),
      },
    });

    await expect(editor.insertImageFile(createPngFile())).resolves.toBe(true);

    const overlay = container.querySelector<HTMLElement>('.td-image__overlay');
    expect(overlay?.hidden).toBe(true);
    expect(
      container.querySelector<HTMLElement>('.td-image')?.classList.contains('td-image--uploading'),
    ).toBe(false);

    editor.destroy();
  });

  it('undoes and redoes a finished upload as one step', async () => {
    const createObjectURL = vi.fn(() => 'blob:https://example.test/preview');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });

    type UploadedItem = { id: string; name: string; url: string; mime: string };
    let resolveUpload!: (item: UploadedItem) => void;
    const uploadDone = new Promise<UploadedItem>((resolve) => {
      resolveUpload = resolve;
    });

    const editor = mount({
      fileManager: {
        upload: async (file) => ({
          ...(await uploadDone),
          name: file.name,
        }),
      },
    });

    const promise = editor.insertImageFile(createPngFile());
    await vi.waitFor(() =>
      expect(editor.getHTML()).toContain('src="blob:https://example.test/preview"'),
    );

    resolveUpload({
      id: 'final',
      name: 'pixel.png',
      url: 'https://cdn.example.test/final.png',
      mime: 'image/png',
    });
    await expect(promise).resolves.toBe(true);
    expect(editor.getHTML()).toContain('src="https://cdn.example.test/final.png"');

    expect(undoNoScroll(editor.state, editor.view.dispatch)).toBe(true);
    expect(editor.getHTML()).not.toContain('<img');
    expect(editor.getHTML()).not.toContain('blob:');

    expect(redoNoScroll(editor.state, editor.view.dispatch)).toBe(true);
    expect(editor.getHTML()).toContain('src="https://cdn.example.test/final.png"');
    expect(editor.getHTML()).not.toContain('blob:');

    editor.destroy();
  });

  it('does not restore a cancelled preview on undo', async () => {
    const createObjectURL = vi.fn(() => 'blob:https://example.test/preview');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });

    const editor = mount({
      fileManager: {
        upload: (_file, context) =>
          new Promise<never>((_, reject) => {
            context.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            });
          }),
      },
    });

    const promise = editor.insertImageFile(createPngFile());
    await vi.waitFor(() => expect(editor.getActiveUploads()).toHaveLength(1));

    const [{ uploadId }] = editor.getActiveUploads();
    editor.cancelUpload(uploadId);
    await expect(promise).resolves.toBe(false);
    expect(editor.getHTML()).not.toContain('<img');

    undoNoScroll(editor.state, editor.view.dispatch);
    expect(editor.getHTML()).not.toContain('<img');
    expect(editor.getHTML()).not.toContain('blob:');

    editor.destroy();
  });

  it('restores the old image when a replacement upload is cancelled', async () => {
    const editor = mount({
      content: '<p><img src="https://cdn.example.test/old.png" alt="Old"></p>',
      fileManager: {
        upload: (_file, context) =>
          new Promise<never>((_, reject) => {
            context.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            });
          }),
      },
    });
    const pos = selectImage(editor);

    const promise = editor.replaceImageFile(createPngFile(), pos);
    await vi.waitFor(() => expect(editor.getActiveUploads()).toHaveLength(1));

    const [{ uploadId }] = editor.getActiveUploads();
    editor.cancelUpload(uploadId);

    await expect(promise).resolves.toBe(false);
    expect(editor.getHTML()).toContain('src="https://cdn.example.test/old.png"');

    editor.destroy();
  });
});
