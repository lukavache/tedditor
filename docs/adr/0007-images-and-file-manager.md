# ADR-0007: Images and a file-manager adapter contract

- **Status:** Accepted (Phase 0 spike)
- **Date:** 2026-11-25

## Context

Images are one of the main reasons people leave a rich-text editor. CMS teams already have
storage (S3, Cloudinary, Supabase, Laravel, Django, a local endpoint), and they do not want a second
media library or a required cloud service. The editor must insert images, show progress, recover
from failures, and keep clean HTML.

## Decision

### Image node

The base schema gets an `image` node:

- Inline atom with `src`, `alt`, `title`, `width`, `height` and an internal `uploadId`.
- Parsed from `<img src>` and serialized back as `<img src alt>`; `alt=""` is always written so
  missing alt text is visible in the output rather than silently absent.
- Sources may be `http(s)`, relative paths, `blob:` previews and image data URLs. Links stay on the
  stricter `isSafeUrl()` allowlist, so `data:text/html` cannot become an `href`.
- `uploadId` is never serialized. It lets the upload pipeline find the node after the document has
  changed instead of relying on a numeric position.

A block `figure`/`figcaption` node, resize handles, alignment and link-wrapping belong to the future
`@edit2/image` package. The plugin API does not exist yet, so the inline node lives in
`@edit2/core` for this spike.

### File manager

`@edit2/file-manager` defines the host-facing contract:

```ts
interface FileManagerAdapter {
  browse?(context): Promise<FileItem | FileItem[] | null>;
  upload?(file, context): Promise<FileItem>;
  list?(query): Promise<FileItem[]>;
  remove?(item): Promise<void>;
  resolveUrl?(item, variant?): string;
  getMetadata?(item): Promise<FileMetadata>;
}
```

- `upload` and `browse` are the important capabilities. `browse` lets a host open its own media
  modal and resolve with a selection, so a custom browse UI is a supported path rather than a
  workaround.
- `resolveUrl(item, variant)` handles thumbnails and transforms. The editor asks for `original`
  when inserting.
- `assertFileManagerAdapter()` validates the object at the editor boundary.
- `createUploadAdapter({ endpoint, field, headers, extraFields, mapResponse })` is a default
  multipart adapter. It uses `XMLHttpRequest` because `fetch` still cannot report upload progress,
  supports `AbortSignal`, and maps `{ data: { url, ... } }` responses by default.
- `createFilePicker()` wraps a reusable hidden `<input type="file">`.

### Editor pipeline

1. The toolbar image button (or a drop/paste) produces `File` objects.
2. `insertImageFile()` inserts a local `blob:` preview immediately when the browser supports object
   URLs, so the image appears before the upload finishes.
3. The adapter uploads with progress callbacks. The editor emits `edit2:upload-start`,
   `edit2:upload-progress`, `edit2:upload-success` and `edit2:upload-error` on its root.
4. `commands.updateImage(attrs, uploadId)` swaps the preview for the stored URL and applies
   `alt`, `width` and `height` from the adapter.
5. On failure the preview is removed, `onError` runs and `edit2:upload-error` fires. The document is
   never left with a broken image node.
6. Without an adapter, the file is read as a data URL. This keeps the playground and offline
   prototypes working, at the cost of large HTML.

The image picker input is persistent and hidden inside the editor root, which also makes the flow
testable with Playwright's file chooser.

## Consequences

- Hosts can ship images in minutes with an endpoint, or plug in an existing media library.
- The editor never assumes a storage service and sends no telemetry.
- Content remains portable: the stored URL ends up in `src`, not a private ID or class.
- Data URLs are a convenience fallback, not a publishing strategy; hosts should configure an
  adapter for production.
- Adapters are not serializable, so the custom element exposes `setFileManager()` and React takes a
  `fileManager` prop instead of an HTML attribute.

## Open work

- `@edit2/image`: figure/caption, resize handles, alignment, alt-text prompt, replace, image toolbar.
- Browse modal, attachment/link picker and `browse()` handoff demo.
- Example adapters for local Express, S3 presigned URLs and Cloudinary.
- Upload/paste/drop tests with a mock server (MSW) and SVG/URL XSS fixtures.
- Typed upload event map and retry/cancel UI.
