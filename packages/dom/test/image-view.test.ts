import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, type TadditorEditor } from '../src';
import { resizedImageSize } from '../src/image-view';

let container: HTMLElement;

function mount(content: string): TadditorEditor {
  return createEditor({ target: container, content });
}

function pointerEvent(type: string, clientX: number, clientY: number): Event {
  if (typeof PointerEvent === 'function') {
    return new PointerEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
  }

  return new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
}

const IMAGE = '<p><img src="https://cdn.example.test/a.png" alt="A" width="200" height="100"></p>';

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('resizedImageSize', () => {
  it('keeps the aspect ratio when dragging a corner', () => {
    expect(
      resizedImageSize({
        startWidth: 200,
        startHeight: 100,
        deltaX: 50,
        deltaY: 25,
        corner: 'se',
      }),
    ).toEqual({ width: 250, height: 125 });
  });

  it('grows when dragging the top-left corner backwards', () => {
    expect(
      resizedImageSize({
        startWidth: 200,
        startHeight: 100,
        deltaX: -50,
        deltaY: -25,
        corner: 'nw',
      }),
    ).toEqual({ width: 250, height: 125 });
  });

  it('clamps to the minimum size', () => {
    expect(
      resizedImageSize({
        startWidth: 200,
        startHeight: 100,
        deltaX: -1000,
        deltaY: -500,
        corner: 'se',
      }),
    ).toEqual({ width: 48, height: 24 });
  });

  it('clamps to the available width', () => {
    expect(
      resizedImageSize({
        startWidth: 200,
        startHeight: 100,
        deltaX: 5000,
        deltaY: 2500,
        corner: 'se',
        maxWidth: 320,
      }),
    ).toEqual({ width: 320, height: 160 });
  });
});

describe('image node view', () => {
  it('renders four resize handles around the image', () => {
    const editor = mount(IMAGE);
    const wrapper = container.querySelector<HTMLElement>('.td-image');

    expect(wrapper).not.toBeNull();
    expect(wrapper?.querySelector('img.td-image__img')?.getAttribute('src')).toBe(
      'https://cdn.example.test/a.png',
    );
    expect(wrapper?.querySelectorAll('.td-image__handle')).toHaveLength(4);

    editor.destroy();
  });

  it('applies a pointer drag as width and height attributes', () => {
    const editor = mount(IMAGE);
    const img = container.querySelector<HTMLImageElement>('.td-image__img');
    const handle = container.querySelector<HTMLElement>('.td-image__handle--se');

    expect(img && handle).toBeTruthy();
    vi.spyOn(img as HTMLImageElement, 'getBoundingClientRect').mockReturnValue({
      width: 200,
      height: 100,
      top: 0,
      left: 0,
      right: 200,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);

    handle?.dispatchEvent(pointerEvent('pointerdown', 200, 100));
    window.dispatchEvent(pointerEvent('pointermove', 250, 125));
    window.dispatchEvent(pointerEvent('pointerup', 250, 125));

    expect(editor.getHTML()).toContain(
      '<img src="https://cdn.example.test/a.png" alt="A" width="250" height="125">',
    );
    expect(container.querySelector('.td-image__badge')?.textContent).toBe('250 × 125');

    editor.destroy();
  });

  it('restores the rendered size when the drag is cancelled', () => {
    const editor = mount(IMAGE);
    const img = container.querySelector<HTMLImageElement>('.td-image__img');
    const handle = container.querySelector<HTMLElement>('.td-image__handle--se');

    vi.spyOn(img as HTMLImageElement, 'getBoundingClientRect').mockReturnValue({
      width: 200,
      height: 100,
      top: 0,
      left: 0,
      right: 200,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);

    handle?.dispatchEvent(pointerEvent('pointerdown', 200, 100));
    window.dispatchEvent(pointerEvent('pointermove', 250, 125));
    window.dispatchEvent(pointerEvent('pointercancel', 250, 125));

    expect(editor.getHTML()).toContain('width="200" height="100"');
    expect(document.documentElement.classList.contains('td-image-resizing')).toBe(false);

    editor.destroy();
  });
});
