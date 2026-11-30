import { isSafeUrl } from '@tadditor/core';
import { FileManagerError } from './errors';
import type { FileItem, FileManagerAdapter, UploadContext, UrlVariant } from './types';

export interface UploadAdapterOptions {
  /** Upload endpoint, or a function that returns one (for example a presigned URL). */
  endpoint: string | ((file: File) => string | Promise<string>);
  /** Multipart field name for the file. Defaults to `file`. */
  field?: string;
  method?: 'POST' | 'PUT';
  headers?: Record<string, string> | (() => Record<string, string>);
  withCredentials?: boolean;
  /** Extra multipart fields sent alongside the file. */
  extraFields?: Record<string, string> | ((file: File) => Record<string, string>);
  /** Maps the parsed response body to a `FileItem`. */
  mapResponse?: (body: unknown, file: File) => FileItem | Promise<FileItem>;
  resolveUrl?: (item: FileItem, variant?: UrlVariant) => string;
}

export function assertFileItem(value: unknown): asserts value is FileItem {
  if (!value || typeof value !== 'object') {
    throw new FileManagerError('invalid-response', 'Upload response did not contain a file.');
  }

  const item = value as Record<string, unknown>;

  if (typeof item.url !== 'string' || !isSafeUrl(item.url)) {
    throw new FileManagerError(
      'invalid-response',
      'Upload response must include a safe `url` (http, https or a relative path).',
    );
  }

  if (typeof item.id !== 'string' || typeof item.name !== 'string') {
    throw new FileManagerError('invalid-response', 'Upload response must include `id` and `name`.');
  }

  if (typeof item.mime !== 'string') {
    throw new FileManagerError('invalid-response', 'Upload response must include `mime`.');
  }
}

function readOptionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function createFileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Default response mapping: `{ id, name, url, mime, size?, width?, height?, alt? }`. */
export function mapUploadResponse(body: unknown, file: File): FileItem {
  let value = body;

  if (value && typeof value === 'object' && 'data' in value) {
    value = (value as { data: unknown }).data;
  }

  if (!value || typeof value !== 'object') {
    throw new FileManagerError('invalid-response', 'Upload response was not a JSON object.');
  }

  const record = value as Record<string, unknown>;

  const item: FileItem = {
    id: typeof record.id === 'string' ? record.id : createFileId(),
    name: typeof record.name === 'string' ? record.name : file.name,
    url: typeof record.url === 'string' ? record.url : '',
    mime: typeof record.mime === 'string' ? record.mime : file.type,
  };

  const size = readOptionalNumber(record.size);
  const width = readOptionalNumber(record.width);
  const height = readOptionalNumber(record.height);

  if (size !== undefined) item.size = size;
  if (width !== undefined) item.width = width;
  if (height !== undefined) item.height = height;
  if (typeof record.alt === 'string') item.alt = record.alt;

  assertFileItem(item);
  return item;
}

function parseResponseBody(xhr: XMLHttpRequest): unknown {
  const text = xhr.responseText;
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function requestBody(
  body: FormData,
  context: UploadContext,
  endpoint: string,
  method: 'POST' | 'PUT',
  headers: Record<string, string>,
  withCredentials: boolean,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (context.signal?.aborted) {
      reject(new FileManagerError('upload-aborted', 'Upload was aborted before it started.'));
      return;
    }

    const xhr = new XMLHttpRequest();

    const cleanup = () => {
      context.signal?.removeEventListener('abort', handleAbort);
    };

    const handleAbort = () => xhr.abort();

    xhr.open(method, endpoint, true);
    xhr.withCredentials = withCredentials;

    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.upload.onprogress = (event) => {
      const total = event.lengthComputable ? event.total : null;
      context.onProgress?.({
        loaded: event.loaded,
        total,
        percent: total ? Math.round((event.loaded / total) * 100) : null,
      });
    };

    xhr.onload = () => {
      cleanup();

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parseResponseBody(xhr));
        return;
      }

      reject(
        new FileManagerError(
          'upload-failed',
          `Upload failed with HTTP ${xhr.status}${xhr.statusText ? ` ${xhr.statusText}` : ''}.`,
        ),
      );
    };

    xhr.onerror = () => {
      cleanup();
      reject(new FileManagerError('upload-failed', 'Upload failed because of a network error.'));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new FileManagerError('upload-timeout', 'Upload timed out.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new FileManagerError('upload-aborted', 'Upload was aborted.'));
    };

    context.signal?.addEventListener('abort', handleAbort, { once: true });
    xhr.send(body);
  });
}

/**
 * Builds a `FileManagerAdapter` for a plain multipart upload endpoint. Progress and cancellation
 * come from `XMLHttpRequest`, which still exposes upload progress that `fetch` does not.
 */
export function createUploadAdapter(options: UploadAdapterOptions): FileManagerAdapter {
  if (
    !options ||
    (typeof options.endpoint !== 'string' && typeof options.endpoint !== 'function')
  ) {
    throw new FileManagerError(
      'invalid-adapter',
      'Tadditor: createUploadAdapter() needs an endpoint string or function.',
    );
  }

  const field = options.field ?? 'file';
  const method = options.method ?? 'POST';
  const withCredentials = options.withCredentials ?? false;
  const mapResponse = options.mapResponse ?? mapUploadResponse;

  return {
    async upload(file, context = {}) {
      const endpoint =
        typeof options.endpoint === 'function' ? await options.endpoint(file) : options.endpoint;

      if (!isSafeUrl(endpoint)) {
        throw new FileManagerError(
          'unsafe-url',
          'Tadditor: upload endpoint must be an http(s) URL or a relative path.',
        );
      }

      const body = new FormData();
      const extraFields =
        typeof options.extraFields === 'function' ? options.extraFields(file) : options.extraFields;

      for (const [name, value] of Object.entries(extraFields ?? {})) {
        body.append(name, value);
      }

      body.append(field, file, file.name);

      const headers =
        typeof options.headers === 'function' ? options.headers() : (options.headers ?? {});

      const response = await requestBody(body, context, endpoint, method, headers, withCredentials);
      const item = await mapResponse(response, file);

      assertFileItem(item);
      return item;
    },
    resolveUrl: options.resolveUrl,
  };
}
