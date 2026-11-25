import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assertFileManagerAdapter,
  createUploadAdapter,
  FileManagerError,
  mapUploadResponse,
} from '../src';

class FakeXHR {
  static instances: FakeXHR[] = [];

  upload = {
    onprogress: null as ((event: ProgressEvent) => void) | null,
  };

  status = 0;
  statusText = '';
  responseText = '';
  withCredentials = false;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: Document | XMLHttpRequestBodyInit | null = null;

  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  static reset() {
    FakeXHR.instances = [];
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: Document | XMLHttpRequestBodyInit | null) {
    this.body = body;
    FakeXHR.instances.push(this);
  }

  abort() {
    this.onabort?.();
  }

  respond(status: number, body: unknown) {
    this.status = status;
    this.statusText = status === 200 || status === 201 ? 'OK' : 'Error';
    this.responseText = typeof body === 'string' ? body : JSON.stringify(body);
    this.onload?.();
  }
}

function createFile(name = 'cat.png'): File {
  return new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });
}

beforeEach(() => {
  FakeXHR.reset();
  vi.stubGlobal('XMLHttpRequest', FakeXHR);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('assertFileManagerAdapter', () => {
  it('accepts an adapter with at least one method', () => {
    expect(() => assertFileManagerAdapter({ upload: async () => createItem() })).not.toThrow();
  });

  it('rejects empty objects and non-function methods', () => {
    expect(() => assertFileManagerAdapter({})).toThrow(FileManagerError);
    expect(() => assertFileManagerAdapter({ upload: 'nope' })).toThrow(FileManagerError);
    expect(() => assertFileManagerAdapter(null)).toThrow(FileManagerError);
  });
});

function createItem() {
  return {
    id: 'file-1',
    name: 'cat.png',
    url: 'https://cdn.example.test/cat.png',
    mime: 'image/png',
  };
}

describe('createUploadAdapter', () => {
  it('posts multipart data and maps the response', async () => {
    const progress = vi.fn();
    const adapter = createUploadAdapter({
      endpoint: 'https://api.example.test/upload',
      headers: { 'x-token': 'secret' },
      extraFields: { album: 'cats' },
    });
    const file = createFile();

    const promise = adapter.upload?.(file, { onProgress: progress });
    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(1));

    const xhr = FakeXHR.instances[0]!;
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('https://api.example.test/upload');
    expect(xhr.headers['x-token']).toBe('secret');

    const body = xhr.body as FormData;
    expect(body.get('album')).toBe('cats');
    expect(body.get('file')).toBeInstanceOf(File);

    xhr.upload.onprogress?.({
      lengthComputable: true,
      loaded: 40,
      total: 100,
    } as ProgressEvent);
    expect(progress).toHaveBeenCalledWith({ loaded: 40, total: 100, percent: 40 });

    xhr.respond(201, {
      data: {
        id: 'file-1',
        name: 'cat.png',
        url: 'https://cdn.example.test/cat.png',
        mime: 'image/png',
        size: 4,
      },
    });

    await expect(promise).resolves.toMatchObject({
      id: 'file-1',
      url: 'https://cdn.example.test/cat.png',
      mime: 'image/png',
      size: 4,
    });
  });

  it('resolves endpoints from a function', async () => {
    const endpoint = vi.fn(async () => 'https://api.example.test/presigned');
    const adapter = createUploadAdapter({ endpoint, method: 'PUT' });

    const promise = adapter.upload?.(createFile());
    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(1));

    const xhr = FakeXHR.instances[0]!;
    expect(endpoint).toHaveBeenCalled();
    expect(xhr.method).toBe('PUT');
    expect(xhr.url).toBe('https://api.example.test/presigned');

    xhr.respond(200, { url: 'https://cdn.example.test/cat.png' });
    await expect(promise).resolves.toMatchObject({ url: 'https://cdn.example.test/cat.png' });
  });

  it('rejects failed responses with a stable code', async () => {
    const adapter = createUploadAdapter({ endpoint: '/upload' });
    const promise = adapter.upload?.(createFile());

    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(1));
    FakeXHR.instances[0]!.respond(500, 'nope');

    await expect(promise).rejects.toMatchObject({ code: 'upload-failed' });
  });

  it('rejects unsafe response URLs', async () => {
    const adapter = createUploadAdapter({ endpoint: '/upload' });
    const promise = adapter.upload?.(createFile());

    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(1));
    FakeXHR.instances[0]!.respond(200, { url: 'javascript:alert(1)' });

    await expect(promise).rejects.toMatchObject({ code: 'invalid-response' });
  });

  it('aborts through an AbortSignal', async () => {
    const adapter = createUploadAdapter({ endpoint: '/upload' });
    const controller = new AbortController();
    const promise = adapter.upload?.(createFile(), { signal: controller.signal });

    await vi.waitFor(() => expect(FakeXHR.instances).toHaveLength(1));
    const expectation = expect(promise).rejects.toMatchObject({ code: 'upload-aborted' });

    controller.abort();
    await expectation;
  });
});

describe('mapUploadResponse', () => {
  it('rejects responses without a safe url', () => {
    expect(() => mapUploadResponse({}, createFile())).toThrow(FileManagerError);
    expect(() => mapUploadResponse({ url: 'data:text/html,x' }, createFile())).toThrow(
      FileManagerError,
    );
  });
});
