import { formatHtml } from './language/format';

const WORKER_TIMEOUT = 2000;

interface PendingFormat {
  text: string;
  resolve: (value: string) => void;
  timer: ReturnType<typeof setTimeout>;
}

let worker: Worker | null = null;
let sequence = 0;
const pending = new Map<number, PendingFormat>();

function workerScript(): string {
  return `
const formatHtml = ${formatHtml.toString()};

self.onmessage = (event) => {
  const { id, value } = event.data;
  try {
    self.postMessage({ id, value: formatHtml(value) });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
`;
}

function finish(id: number, value?: string, failed = false): void {
  const entry = pending.get(id);
  if (!entry) return;

  clearTimeout(entry.timer);
  pending.delete(id);
  entry.resolve(value ?? formatHtml(entry.text));
  if (failed) resetWorker();
}

function resetWorker(): void {
  worker?.terminate();
  worker = null;

  for (const [id, entry] of pending) {
    clearTimeout(entry.timer);
    pending.delete(id);
    entry.resolve(formatHtml(entry.text));
  }
}

function createWorker(): Worker | null {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') return null;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;

  const url = URL.createObjectURL(new Blob([workerScript()], { type: 'text/javascript' }));
  const instance = new Worker(url);
  URL.revokeObjectURL(url);

  instance.addEventListener(
    'message',
    (event: MessageEvent<{ id: number; value?: string; error?: string }>) => {
      const data = event.data;
      if (!data || typeof data.id !== 'number') return;
      finish(data.id, typeof data.value === 'string' ? data.value : undefined, Boolean(data.error));
    },
  );
  instance.addEventListener('error', () => resetWorker());

  return instance;
}

/**
 * Formats HTML off the main thread when Web Workers are available. Falls back to the synchronous
 * formatter in Node, during SSR, or when the worker fails to start.
 */
export function formatHtmlAsync(text: string): Promise<string> {
  if (typeof Worker === 'undefined') return Promise.resolve(formatHtml(text));

  try {
    worker ??= createWorker();
  } catch {
    worker = null;
  }

  if (!worker) return Promise.resolve(formatHtml(text));

  return new Promise((resolve) => {
    sequence += 1;
    const id = sequence;

    const timer = setTimeout(() => {
      resetWorker();
    }, WORKER_TIMEOUT);

    pending.set(id, { text, resolve, timer });
    worker?.postMessage({ id, value: text });
  });
}

/** Terminates the formatter worker; mainly useful for tests and teardown. */
export function disposeFormatWorker(): void {
  resetWorker();
}
