import { FileManagerError } from './errors';
import type { FileItem, FileKind, FileListResult, FileManagerAdapter, ListQuery } from './types';

export interface BrowseModalOptions {
  adapter: FileManagerAdapter;
  /** Defaults to `image`, which also filters uploads to image files. */
  kind?: FileKind;
  /** Native file-input filter, for example `image/*` or `.pdf,.docx`. */
  accept?: string;
  multiple?: boolean;
  /** Panel heading. Defaults to a kind-aware label. */
  title?: string;
  /** Page size passed to `list()`. Defaults to 24. */
  limit?: number;
  /**
   * Where the modal is appended. Defaults to `document.body`; pass the editor root to inherit its
   * theme variables.
   */
  root?: HTMLElement;
  /** Called whenever the modal loads a page, with the query that was used. */
  onBrowse?: (query: ListQuery) => void;
  /** Called for load and upload failures. The modal also shows an inline message. */
  onError?: (error: unknown) => void;
}

export interface BrowseModalHandle {
  readonly element: HTMLElement;
  /** Opens the modal and resolves with the chosen files, or `[]` when cancelled. */
  open(): Promise<FileItem[]>;
  /** Closes the modal and resolves the current `open()` with an empty selection. */
  close(): void;
  destroy(): void;
}

const DEFAULT_LIMIT = 24;

interface ListPage {
  items: FileItem[];
  nextCursor: string | null;
}

function normalizeList(result: FileListResult): ListPage {
  if (Array.isArray(result)) return { items: result, nextCursor: null };

  if (!result || typeof result !== 'object' || !Array.isArray(result.items)) {
    throw new FileManagerError(
      'invalid-response',
      'Tadditor: list() must resolve with an array or { items, nextCursor }.',
    );
  }

  return { items: result.items, nextCursor: result.nextCursor ?? null };
}

function formatSize(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';

  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extensionOf(item: FileItem): string {
  const name = item.name || item.url;
  const dot = name.lastIndexOf('.');

  return dot > 0
    ? name
        .slice(dot + 1)
        .toUpperCase()
        .slice(0, 4)
    : 'FILE';
}

function isImage(item: FileItem): boolean {
  return item.mime.startsWith('image/');
}

function focusableIn(element: HTMLElement): HTMLElement[] {
  return [...element.querySelectorAll<HTMLElement>('button, input, [tabindex]')].filter(
    (node) =>
      !node.hasAttribute('disabled') &&
      node.tabIndex !== -1 &&
      !node.hidden &&
      node.offsetParent !== null,
  );
}

const TEMPLATE = `
  <div class="td-browse__backdrop" data-action="backdrop"></div>
  <section class="td-browse__panel" role="dialog" aria-modal="true" aria-labelledby="td-browse-title">
    <header class="td-browse__header">
      <h2 class="td-browse__title" id="td-browse-title">Choose a file</h2>
      <button type="button" class="td-browse__close" data-action="cancel" aria-label="Close">
        <span aria-hidden="true">&times;</span>
      </button>
    </header>
    <div class="td-browse__toolbar">
      <label class="td-browse__search">
        <span class="td-browse__sr-only">Search files</span>
        <input type="search" name="query" autocomplete="off" placeholder="Search files" />
      </label>
      <button type="button" class="td-button td-browse__upload">Upload</button>
    </div>
    <p class="td-browse__status" role="status" aria-live="polite"></p>
    <div class="td-browse__scroll">
      <div class="td-browse__grid" role="group" aria-label="Files"></div>
      <div class="td-browse__empty" hidden>
        <p class="td-browse__empty-text">No files yet.</p>
        <button type="button" class="td-button td-browse__retry" hidden>Try again</button>
      </div>
      <button type="button" class="td-button td-browse__more" hidden>Load more</button>
    </div>
    <footer class="td-browse__footer">
      <span class="td-browse__count" aria-live="polite"></span>
      <span class="td-browse__spacer"></span>
      <button type="button" class="td-button" data-action="cancel">Cancel</button>
      <button type="button" class="td-button td-button--primary" data-action="confirm" disabled>
        Insert
      </button>
    </footer>
    <input class="td-file-input" type="file" hidden />
  </section>
`;

let openDialogs = 0;

function lockScroll(): void {
  openDialogs += 1;
  if (openDialogs === 1) document.documentElement.classList.add('td-browse-open');
}

function unlockScroll(): void {
  openDialogs = Math.max(0, openDialogs - 1);
  if (openDialogs === 0) document.documentElement.classList.remove('td-browse-open');
}

/**
 * An accessible media browser built on the `list()` and `upload()` adapter methods. Hosts with an
 * existing media library should implement `browse()` instead; Tadditor then skips this modal.
 */
export function createBrowseModal(options: BrowseModalOptions): BrowseModalHandle {
  const { adapter } = options;
  const kind = options.kind ?? 'image';
  const multiple = options.multiple ?? false;
  const limit = options.limit ?? DEFAULT_LIMIT;
  const root = options.root ?? document.body;

  const element = document.createElement('div');
  element.className = 'td-browse';
  element.hidden = true;
  element.innerHTML = TEMPLATE;

  const title = element.querySelector<HTMLElement>('.td-browse__title') as HTMLElement;
  const search = element.querySelector<HTMLInputElement>('input[name="query"]') as HTMLInputElement;
  const uploadButton = element.querySelector<HTMLButtonElement>('.td-browse__upload')!;
  const fileInput = element.querySelector<HTMLInputElement>('.td-file-input') as HTMLInputElement;
  const status = element.querySelector<HTMLElement>('.td-browse__status') as HTMLElement;
  const grid = element.querySelector<HTMLElement>('.td-browse__grid') as HTMLElement;
  const empty = element.querySelector<HTMLElement>('.td-browse__empty') as HTMLElement;
  const emptyText = element.querySelector<HTMLElement>('.td-browse__empty-text') as HTMLElement;
  const retry = element.querySelector<HTMLButtonElement>('.td-browse__retry') as HTMLButtonElement;
  const more = element.querySelector<HTMLButtonElement>('.td-browse__more') as HTMLButtonElement;
  const count = element.querySelector<HTMLElement>('.td-browse__count') as HTMLElement;
  const confirm = element.querySelector<HTMLButtonElement>('[data-action="confirm"]')!;
  const panel = element.querySelector<HTMLElement>('.td-browse__panel') as HTMLElement;

  title.textContent = options.title ?? (kind === 'image' ? 'Choose an image' : 'Choose a file');

  // Unique label per dialog so multiple editors on one page remain valid.
  const titleId = `td-browse-title-${Math.random().toString(36).slice(2, 9)}`;
  title.id = titleId;
  panel.setAttribute('aria-labelledby', titleId);

  let items: FileItem[] = [];
  let selected = new Map<string, FileItem>();
  let nextCursor: string | null = null;
  let query = '';
  let requestId = 0;
  let loadFailed = false;
  let resolveOpen: ((files: FileItem[]) => void) | null = null;
  let openPromise: Promise<FileItem[]> | null = null;
  let restoreFocus: HTMLElement | null = null;
  let searchTimer: number | null = null;

  if (adapter.upload) {
    uploadButton.hidden = false;
    fileInput.accept = options.accept ?? (kind === 'image' ? 'image/*' : '');
  } else {
    uploadButton.hidden = true;
  }

  function setStatus(message: string): void {
    status.textContent = message;
  }

  function setBusy(busy: boolean): void {
    grid.setAttribute('aria-busy', String(busy));

    if (busy) {
      setStatus('Loading files…');
      empty.hidden = true;
      retry.hidden = true;
    }
  }

  function updateFooter(): void {
    const total = selected.size;
    count.textContent = total === 0 ? 'Nothing selected' : `${total} selected`;
    confirm.disabled = total === 0;
    more.hidden = !nextCursor;
  }

  function select(item: FileItem): void {
    if (multiple) {
      if (selected.has(item.id)) selected.delete(item.id);
      else selected.set(item.id, item);
    } else {
      selected.clear();
      selected.set(item.id, item);
    }

    updateSelection();
    updateFooter();
  }

  function updateSelection(): void {
    for (const card of grid.querySelectorAll<HTMLButtonElement>('.td-browse__card')) {
      const active = selected.has(card.dataset.fileId ?? '');
      card.setAttribute('aria-pressed', String(active));
      card.classList.toggle('td-browse__card--selected', active);
    }
  }

  function createCard(item: FileItem): HTMLButtonElement {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'td-browse__card';
    card.dataset.fileId = item.id;
    card.setAttribute('aria-pressed', 'false');
    card.title = item.name;

    const thumb = document.createElement('span');
    thumb.className = 'td-browse__thumb';

    if (isImage(item)) {
      const img = document.createElement('img');
      img.src = adapter.resolveUrl?.(item, 'thumbnail') ?? item.url;
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        img.remove();
        thumb.dataset.fallback = extensionOf(item);
      });
      thumb.append(img);
    } else {
      thumb.dataset.fallback = extensionOf(item);
    }

    const name = document.createElement('span');
    name.className = 'td-browse__name';
    name.textContent = item.name;

    const meta = document.createElement('span');
    meta.className = 'td-browse__meta';
    const size = formatSize(item.size);
    meta.textContent = size || item.mime;

    card.append(thumb, name, meta);

    card.addEventListener('click', () => select(item));
    card.addEventListener('dblclick', () => {
      selected.clear();
      selected.set(item.id, item);
      updateSelection();
      updateFooter();
      finish();
    });

    return card;
  }

  function render(): void {
    grid.replaceChildren(...items.map(createCard));
    updateSelection();
    updateFooter();

    const isEmpty = items.length === 0;

    empty.hidden = !isEmpty || grid.getAttribute('aria-busy') === 'true' || loadFailed;
    if (isEmpty && !loadFailed) {
      emptyText.textContent =
        query.trim() === ''
          ? kind === 'image'
            ? 'No images yet. Upload one to get started.'
            : 'No files yet. Upload one to get started.'
          : `No files match “${query.trim()}”.`;
    }
  }

  async function load({ append = false } = {}): Promise<void> {
    if (!adapter.list) {
      loadFailed = false;
      items = [];
      nextCursor = null;
      emptyText.textContent = 'This storage does not support browsing. Upload a file instead.';
      retry.hidden = true;
      render();
      setStatus('');
      return;
    }

    const id = ++requestId;
    setBusy(true);
    loadFailed = false;
    retry.hidden = true;

    const listQuery: ListQuery = { kind, limit, query };
    if (append && nextCursor) listQuery.cursor = nextCursor;
    options.onBrowse?.(listQuery);

    try {
      const page = normalizeList(await adapter.list(listQuery));
      if (id !== requestId) return;

      items = append ? [...items, ...page.items] : page.items;
      nextCursor = page.nextCursor;
      setStatus(
        items.length === 0 ? '' : `Showing ${items.length} file${items.length === 1 ? '' : 's'}`,
      );
      grid.setAttribute('aria-busy', 'false');
      render();
    } catch (error) {
      if (id !== requestId) return;

      loadFailed = true;
      nextCursor = null;
      setStatus('Could not load files.');
      emptyText.textContent = 'Could not load files. Check your connection and try again.';
      empty.hidden = false;
      retry.hidden = false;
      options.onError?.(error);
    } finally {
      if (id === requestId) grid.setAttribute('aria-busy', 'false');
    }
  }

  async function uploadFiles(files: File[]): Promise<void> {
    const upload = adapter.upload;
    if (!upload || files.length === 0) return;

    for (const file of files) {
      if (kind === 'image' && !file.type.startsWith('image/')) {
        setStatus(`Skipped ${file.name}: not an image.`);
        continue;
      }

      try {
        const item = await upload(file, {
          onProgress: ({ percent }) => {
            setStatus(`Uploading ${file.name}… ${percent == null ? '' : `${percent}%`}`);
          },
        });

        items = [item, ...items.filter((entry) => entry.id !== item.id)];
        selected.clear();
        selected.set(item.id, item);
        loadFailed = false;
        setStatus(`Uploaded ${item.name}.`);
        render();
      } catch (error) {
        setStatus(`Could not upload ${file.name}.`);
        options.onError?.(
          error instanceof FileManagerError
            ? error
            : new FileManagerError(
                'upload-failed',
                `Tadditor: could not upload "${file.name}".`,
                error,
              ),
        );
      }
    }
  }

  function finish(): void {
    if (!resolveOpen) return;

    const resolve = resolveOpen;
    const chosen = items.filter((item) => selected.has(item.id));
    resolveOpen = null;
    openPromise = null;
    element.hidden = true;
    unlockScroll();
    if (restoreFocus?.isConnected) restoreFocus.focus();
    restoreFocus = null;
    resolve(multiple ? chosen : chosen.slice(0, 1));
  }

  function cancel(): void {
    if (!resolveOpen) return;

    const resolve = resolveOpen;
    resolveOpen = null;
    openPromise = null;
    selected.clear();
    element.hidden = true;
    unlockScroll();
    if (restoreFocus?.isConnected) restoreFocus.focus();
    restoreFocus = null;
    resolve([]);
  }

  function open(): Promise<FileItem[]> {
    if (openPromise) return openPromise;

    restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.hidden = false;
    lockScroll();

    search.value = '';
    query = '';
    items = [];
    selected = new Map();
    nextCursor = null;
    loadFailed = false;
    setStatus('');
    render();

    openPromise = new Promise<FileItem[]>((resolve) => {
      resolveOpen = resolve;
    });

    void load();
    search.focus();

    return openPromise;
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = focusableIn(panel);
    if (focusable.length === 0) return;

    const first = focusable[0] as HTMLElement;
    const last = focusable[focusable.length - 1] as HTMLElement;
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleClick(event: MouseEvent): void {
    const action = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]')
      ?.dataset.action;

    if (action === 'cancel' || action === 'backdrop') cancel();
    else if (action === 'confirm') finish();
  }

  element.addEventListener('click', handleClick);
  element.addEventListener('keydown', handleKeydown);

  search.addEventListener('input', () => {
    query = search.value;

    if (searchTimer !== null) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      searchTimer = null;
      void load();
    }, 200);
  });

  more.addEventListener('click', () => {
    void load({ append: true });
  });

  retry.addEventListener('click', () => {
    void load();
  });

  uploadButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const files = [...(fileInput.files ?? [])];
    fileInput.value = '';
    void uploadFiles(files);
  });

  panel.addEventListener('dragover', (event) => {
    if (!adapter.upload) return;
    event.preventDefault();
    panel.classList.add('td-browse__panel--dragging');
  });
  panel.addEventListener('dragleave', (event) => {
    if (event.target !== panel) return;
    panel.classList.remove('td-browse__panel--dragging');
  });
  panel.addEventListener('drop', (event) => {
    if (!adapter.upload) return;
    event.preventDefault();
    panel.classList.remove('td-browse__panel--dragging');
    void uploadFiles([...(event.dataTransfer?.files ?? [])]);
  });

  root.append(element);

  return {
    element,
    open,
    close: cancel,
    destroy() {
      if (searchTimer !== null) window.clearTimeout(searchTimer);
      cancel();
      element.removeEventListener('click', handleClick);
      element.removeEventListener('keydown', handleKeydown);
      element.remove();
    },
  };
}
