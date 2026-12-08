# @tedditor/file-manager

File-manager adapter contract, media browser, file picker and default XHR upload adapter for
[Tedditor](https://github.com/lukavache/tedditor).

## Install

```sh
npm install @tedditor/file-manager@beta
```

## Usage

```ts
import { createEditor } from '@tedditor/dom';
import { createUploadAdapter } from '@tedditor/file-manager';

const editor = createEditor({
  target: '#editor',
  fileManager: createUploadAdapter({
    endpoint: '/api/uploads',
    headers: { 'x-csrf-token': getToken() },
    mapResponse: (body, file) => {
      const data = body as { id: string; url: string };
      return { id: data.id, name: file.name, url: data.url, mime: file.type };
    },
  }),
});
```

Implement `list()` for the built-in media browser, `browse()` to delegate to your own modal, or
provide a custom `upload()` to talk to any storage backend.

## Links

- [File-manager recipes](https://github.com/lukavache/tedditor/blob/main/docs/file-manager-recipes.md)
- [Images and file managers](https://github.com/lukavache/tedditor/blob/main/README.md#images-and-file-managers)

MIT licensed.
