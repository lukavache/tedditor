import { describe, expect, it } from 'vitest';
import { createFilePicker, readFileAsDataUrl, stripFileExtension } from '../src';

describe('createFilePicker', () => {
  it('resolves the selected files', async () => {
    const picker = createFilePicker({ accept: 'image/*' });
    const promise = picker.open();

    expect(picker.element.accept).toBe('image/*');
    expect(picker.element.hidden).toBe(true);

    const file = new File(['x'], 'pixel.png', { type: 'image/png' });
    Object.defineProperty(picker.element, 'files', { value: [file], configurable: true });
    picker.element.dispatchEvent(new Event('change'));

    await expect(promise).resolves.toEqual([file]);
  });

  it('resolves an empty list on cancel', async () => {
    const picker = createFilePicker();
    const promise = picker.open();

    picker.element.dispatchEvent(new Event('cancel'));

    await expect(promise).resolves.toEqual([]);
  });

  it('resolves the previous call when reopened', async () => {
    const picker = createFilePicker();
    const first = picker.open();
    const second = picker.open();

    await expect(first).resolves.toEqual([]);

    picker.element.dispatchEvent(new Event('cancel'));
    await expect(second).resolves.toEqual([]);
  });
});

describe('file helpers', () => {
  it('reads data URLs', async () => {
    const url = await readFileAsDataUrl(new File(['hello'], 'hello.txt', { type: 'text/plain' }));

    expect(url.startsWith('data:text/plain;base64,')).toBe(true);
  });

  it('strips file extensions', () => {
    expect(stripFileExtension('photo.final.jpg')).toBe('photo.final');
    expect(stripFileExtension('photo')).toBe('photo');
  });
});
