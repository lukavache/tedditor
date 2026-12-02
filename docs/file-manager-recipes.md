# File manager recipes

`@tedditor/file-manager` deliberately keeps the storage contract small so your existing media library
stays the source of truth. Pick the recipe closest to your backend, then add `browse()` when the
library already has its own picker UI.

The editor calls `browse()` before the built-in browser, and falls back to `list()` + `upload()` when
only those exist. Without a `browse()` or `list()` method, the image button opens the native file
picker and uploads through `upload()`.

## Express upload endpoint

A minimal Express route that accepts one file and returns the shape Tedditor expects:

```ts
// server.ts
import express from 'express';
import multer from 'multer';

const upload = multer({
  storage: multer.diskStorage({
    destination: 'public/uploads',
    filename: (_request, file, done) => {
      done(null, `${crypto.randomUUID()}${path.extname(file.originalname)}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_request, file, done) => {
    done(null, /^image\/(png|jpe?g|gif|webp|avif)$/.test(file.mimetype));
  },
});

app.post('/api/uploads', upload.single('file'), (request, response) => {
  if (!request.file) return response.status(400).json({ error: 'No image uploaded.' });

  response.status(201).json({
    id: request.file.filename,
    name: request.file.originalname,
    url: `/uploads/${request.file.filename}`,
    mime: request.file.mimetype,
    size: request.file.size,
  });
});
```

```ts
// client.ts
import { createEditor, createUploadAdapter } from 'tedditor';

const editor = createEditor({
  target: '#editor',
  fileManager: createUploadAdapter({
    endpoint: '/api/uploads',
    headers: () => ({ 'x-csrf-token': readCsrfToken() }),
  }),
});
```

Relative URLs are allowed, so `/uploads/...` works in local development. Upload errors keep their
original image or remove the optimistic preview, and the host can retry with
`editor.retryUpload(uploadId)`.

## S3 presigned PUT

Ask your server for a presigned URL, PUT the file directly to S3, then return the public URL. The
`endpoint` function runs for every file and may be async:

```ts
const fileManager = createUploadAdapter({
  endpoint: async (file) => {
    const response = await fetch('/api/uploads/presign', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
    });
    if (!response.ok) throw new Error('Could not create a presigned URL.');

    const { uploadUrl } = await response.json();
    return uploadUrl;
  },
  method: 'PUT',
  // Do not send multipart headers: the body must be the raw file.
  headers: (file) => ({ 'content-type': file.type }),
  // The PUT response is usually empty, so map it back to the file we already know.
  mapResponse: (_body, file) => ({
    id: file.name,
    name: file.name,
    url: publicUrlFor(file.name),
    mime: file.type,
  }),
});
```

Server-side, keep AWS credentials off the client and restrict the presigned URL to one key, one
content type and a short expiry.

## Signed Cloudinary uploads

Cloudinary's unsigned upload preset works directly from the browser. Extra multipart fields let you
send the preset and folder:

```ts
const fileManager = createUploadAdapter({
  endpoint: 'https://api.cloudinary.com/v1_1/<cloud-name>/image/upload',
  field: 'file',
  extraFields: {
    upload_preset: '<unsigned-preset>',
    folder: 'articles/2026',
  },
  mapResponse: (body, file) => {
    const result = body as {
      public_id: string;
      secure_url: string;
      format: string;
      width?: number;
      height?: number;
    };

    return {
      id: result.public_id,
      name: file.name,
      url: result.secure_url,
      mime: file.type,
      width: result.width,
      height: result.height,
    };
  },
  resolveUrl: (item, variant) => {
    if (variant !== 'thumbnail') return item.url;

    // Ask Cloudinary for a small derivative instead of the original.
    return item.url.replace('/upload/', '/upload/c_fill,w_320,h_240,q_auto/');
  },
});
```

For signed uploads, have your server generate the signature and use a custom `upload()` function
instead of the XHR adapter.

## Browse a custom media library

If your CMS already has an asset browser, implement `browse()` and Tedditor skips the built-in modal:

```ts
const fileManager: FileManagerAdapter = {
  async browse({ kind = 'image', accept, multiple = false }) {
    const files = await openMyMediaLibrary({ kind, accept, multiple });
    return multiple ? files : (files[0] ?? null);
  },
  upload: createUploadAdapter({ endpoint: '/api/uploads' }).upload,
};
```

Return a `FileItem`, an array of them, or `null` when the author cancels. The same `browse()` powers
the image toolbar's Replace action and the Browse button in the link dialog.

## Built-in browser with cursor pagination

Without `browse()`, `list()` enables the built-in browser. Return an array, or a page with a cursor
for the "Load more" button:

```ts
const fileManager: FileManagerAdapter = {
  async list({ query, kind, cursor, limit = 24 }) {
    const parameters = new URLSearchParams({
      q: query ?? '',
      kind: kind ?? 'image',
      limit: String(limit),
    });
    if (cursor) parameters.set('cursor', cursor);

    const response = await fetch(`/api/media?${parameters}`);
    const page = await response.json();
    return { items: page.items, nextCursor: page.nextCursor };
  },
  upload: createUploadAdapter({ endpoint: '/api/uploads' }).upload,
};
```

`kind: 'image'` is used by the image button and Replace; `kind: 'file'` is used by the link dialog.
Serve thumbnails through `resolveUrl(item, 'thumbnail')` so the grid stays cheap.

## Security checklist

- Validate the content type and size on the server, not only in the browser.
- Keep storage credentials on the server; presign per request.
- Reject `javascript:` and non-image `data:` URLs. Tedditor checks `src` and `href` values on the
  client, but the server remains the trust boundary.
- Set a content security policy that allows images only from your own media host.
- Delete or quarantine orphaned uploads through your storage workflow, not from the editor.
