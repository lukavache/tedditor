import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createBrowseModal,
  type FileItem,
  type FileListResult,
  type FileManagerAdapter,
  type ListQuery,
} from '../src';

const CAT: FileItem = {
  id: 'cat',
  name: 'cat.png',
  url: 'https://cdn.example.test/cat.png',
  mime: 'image/png',
  size: 2048,
};

const DOG: FileItem = {
  id: 'dog',
  name: 'dog.jpg',
  url: 'https://cdn.example.test/dog.jpg',
  mime: 'image/jpeg',
  size: 4096,
};

function createAdapter(overrides: Partial<FileManagerAdapter> = {}): FileManagerAdapter {
  return {
    list: vi.fn(async () => [CAT, DOG]),
    ...overrides,
  };
}

function cards(modal: ReturnType<typeof createBrowseModal>): HTMLButtonElement[] {
  return [...modal.element.querySelectorAll<HTMLButtonElement>('.td-browse__card')];
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.classList.remove('td-browse-open');
});

describe('createBrowseModal', () => {
  it('lists files and resolves the chosen item', async () => {
    const adapter = createAdapter();
    const modal = createBrowseModal({ adapter, kind: 'image' });
    const promise = modal.open();

    await vi.waitFor(() => expect(cards(modal)).toHaveLength(2));

    cards(modal)[0]?.click();
    expect(cards(modal)[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(
      modal.element.querySelector<HTMLButtonElement>('[data-action="confirm"]')?.disabled,
    ).toBe(false);

    modal.element
      .querySelector<HTMLButtonElement>('[data-action="confirm"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    await expect(promise).resolves.toEqual([CAT]);
    expect(modal.element.hidden).toBe(true);
    expect(document.documentElement.classList.contains('td-browse-open')).toBe(false);
    expect(adapter.list).toHaveBeenCalledWith({ kind: 'image', limit: 24, query: '' });

    modal.destroy();
  });

  it('supports multiple selection', async () => {
    const modal = createBrowseModal({ adapter: createAdapter(), multiple: true });
    const promise = modal.open();

    await vi.waitFor(() => expect(cards(modal)).toHaveLength(2));

    cards(modal)[0]?.click();
    cards(modal)[1]?.click();
    expect(modal.element.querySelector<HTMLElement>('.td-browse__count')?.textContent).toBe(
      '2 selected',
    );

    modal.element
      .querySelector<HTMLButtonElement>('[data-action="confirm"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    await expect(promise).resolves.toEqual([CAT, DOG]);

    modal.destroy();
  });

  it('resolves an empty list when cancelled with Escape', async () => {
    const modal = createBrowseModal({ adapter: createAdapter() });
    const promise = modal.open();
    await vi.waitFor(() => expect(cards(modal)).toHaveLength(2));

    modal.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    await expect(promise).resolves.toEqual([]);
    expect(modal.element.hidden).toBe(true);

    modal.destroy();
  });

  it('shows an empty state when the storage has no files', async () => {
    const modal = createBrowseModal({ adapter: createAdapter({ list: async () => [] }) });
    const promise = modal.open();

    await vi.waitFor(() =>
      expect(modal.element.querySelector<HTMLElement>('.td-browse__empty')?.hidden).toBe(false),
    );
    expect(
      modal.element.querySelector<HTMLElement>('.td-browse__empty-text')?.textContent,
    ).toContain('No images yet');

    modal.close();
    await expect(promise).resolves.toEqual([]);

    modal.destroy();
  });

  it('searches with the adapter after a short debounce', async () => {
    const list = vi.fn(async () => [CAT]);
    const modal = createBrowseModal({ adapter: createAdapter({ list }) });
    const promise = modal.open();
    await vi.waitFor(() => expect(cards(modal)).toHaveLength(1));

    const search = modal.element.querySelector<HTMLInputElement>('input[name="query"]');
    if (!search) throw new Error('Search input is missing.');

    search.value = 'cat';
    search.dispatchEvent(new Event('input', { bubbles: true }));

    await vi.waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({ kind: 'image', limit: 24, query: 'cat' }),
    );

    modal.close();
    await expect(promise).resolves.toEqual([]);
    modal.destroy();
  });

  it('loads the next page with the cursor returned by list()', async () => {
    const list = vi
      .fn<(query: ListQuery) => Promise<FileListResult>>()
      .mockResolvedValueOnce({ items: [CAT], nextCursor: 'cursor-1' })
      .mockResolvedValueOnce({ items: [DOG], nextCursor: null });

    const modal = createBrowseModal({ adapter: createAdapter({ list }) });
    const promise = modal.open();

    await vi.waitFor(() => expect(cards(modal)).toHaveLength(1));

    const more = modal.element.querySelector<HTMLButtonElement>('.td-browse__more');
    expect(more?.hidden).toBe(false);
    more?.click();

    await vi.waitFor(() => expect(cards(modal)).toHaveLength(2));
    expect(list).toHaveBeenLastCalledWith({
      kind: 'image',
      limit: 24,
      query: '',
      cursor: 'cursor-1',
    });
    expect(more?.hidden).toBe(true);

    modal.close();
    await expect(promise).resolves.toEqual([]);
    modal.destroy();
  });

  it('uploads a file and selects the returned item', async () => {
    const uploaded: FileItem = {
      id: 'new',
      name: 'new.png',
      url: 'https://cdn.example.test/new.png',
      mime: 'image/png',
    };
    const upload = vi.fn(async () => uploaded);
    const modal = createBrowseModal({
      adapter: createAdapter({ list: async () => [], upload }),
    });
    const promise = modal.open();

    await vi.waitFor(() =>
      expect(modal.element.querySelector<HTMLElement>('.td-browse__empty')?.hidden).toBe(false),
    );

    const input = modal.element.querySelector<HTMLInputElement>('.td-file-input');
    if (!input) throw new Error('File input is missing.');

    const file = new File(['x'], 'new.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));

    await vi.waitFor(() => expect(cards(modal)).toHaveLength(1));
    expect(cards(modal)[0]?.getAttribute('aria-pressed')).toBe('true');

    modal.element
      .querySelector<HTMLButtonElement>('[data-action="confirm"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    await expect(promise).resolves.toEqual([uploaded]);
    expect(upload).toHaveBeenCalledWith(
      file,
      expect.objectContaining({ onProgress: expect.any(Function) }),
    );

    modal.destroy();
  });

  it('reports load failures and retries', async () => {
    const list = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([CAT]);
    const onError = vi.fn();
    const modal = createBrowseModal({ adapter: createAdapter({ list }), onError });
    const promise = modal.open();

    await vi.waitFor(() =>
      expect(modal.element.querySelector<HTMLButtonElement>('.td-browse__retry')?.hidden).toBe(
        false,
      ),
    );
    expect(onError).toHaveBeenCalledOnce();
    expect(modal.element.querySelector<HTMLElement>('.td-browse__status')?.textContent).toBe(
      'Could not load files.',
    );

    modal.element.querySelector<HTMLButtonElement>('.td-browse__retry')?.click();
    await vi.waitFor(() => expect(cards(modal)).toHaveLength(1));

    modal.close();
    await expect(promise).resolves.toEqual([]);
    modal.destroy();
  });
});
