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

A block `figure`/`figcaption` node, alignment, an alt-text prompt and link-wrapping belong to the
future `@tadditor/image` package. Corner-handle resizing is part of this spike. The plugin API does not
exist yet, so the inline node lives in `@tadditor/core` and its interactive view in `@tadditor/dom`.

### File manager

`@tadditor/file-manager` defines the host-facing contract:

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
3. The adapter uploads with progress callbacks. The editor emits `tadditor:upload-start`,
   `tadditor:upload-progress`, `tadditor:upload-success` and `tadditor:upload-error` on its root.
4. `commands.updateImage(attrs, uploadId)` swaps the preview for the stored URL and applies
   `alt`, `width` and `height` from the adapter.
5. On failure the preview is removed, `onError` runs and `tadditor:upload-error` fires. The document is
   never left with a broken image node.
6. Without an adapter, the file is read as a data URL. This keeps the playground and offline
   prototypes working, at the cost of large HTML.

The image picker input is persistent and hidden inside the editor root, which also makes the flow
testable with Playwright's file chooser.

### Editing interactions

`@tadditor/dom` registers an `image` node view rather than relying on the raw `toDOM` output:

- Hovering or selecting the image reveals four 10 px corner handles. Handles use diagonal
  `nwse-resize` / `nesw-resize` cursors; the body uses `grab` and switches to `grabbing` while
  dragging.
- Resizing projects pointer movement onto the corner diagonal, so the aspect ratio is preserved and
  the image never collapses below 24 px or grows past the editable surface. A badge shows the live
  size. The final `width`/`height` are committed in one transaction on pointer release, so undo
  restores the previous size in a single step.
- Dragging the body moves the image instead of duplicating it. The node view records the node
  position at `dragstart`; on `drop`, the editor deletes that exact node and inserts it at
  `dropPoint()`, which stays correct even when the drop changes the selection. Ctrl (Alt on macOS)
  copies intentionally.
- File drops place the caret at the pointer before inserting, so the upload lands where it was
  dropped rather than at a stale selection.
- Unhandled drops still go through ProseMirror, so dragging an image from another page copies it as
  expected.

## Consequences

- Hosts can ship images in minutes with an endpoint, or plug in an existing media library.
- The editor never assumes a storage service and sends no telemetry.
- Content remains portable: the stored URL ends up in `src`, not a private ID or class.
- Data URLs are a convenience fallback, not a publishing strategy; hosts should configure an
  adapter for production.
- Adapters are not serializable, so the custom element exposes `setFileManager()` and React takes a
  `fileManager` prop instead of an HTML attribute.

## Open work

- `@tadditor/image`: figure/caption, alignment, alt-text prompt, replace, image toolbar and advanced
  resizing (edge handles, free aspect ratio, numeric input).
- Browse modal, attachment/link picker and `browse()` handoff demo.
- Example adapters for local Express, S3 presigned URLs and Cloudinary.
- Upload/paste/drop tests with a mock server (MSW) and SVG/URL XSS fixtures.
- Typed upload event map and retry/cancel UI.
