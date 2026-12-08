<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/playground/public/brand/logo-dark.png" />
    <img src="apps/playground/public/brand/logo.png" alt="Tedditor" width="320" />
  </picture>
</p>

<p align="center">
  <strong>Rich text that feels at home.</strong><br />
  Open-source, framework-agnostic rich text editor for CMS and admin panels.
</p>

> **Status:** Phase 7 — hardening and beta. The public API is a release candidate; see the
> [API stability policy](./docs/api-stability.md) before upgrading.

Tedditor is built on ProseMirror and aims to make the hard parts of a production editor
first-class:

- Clean, stable HTML output
- File-manager adapters for any storage backend
- Tables and responsive spacing
- IDE-grade source mode
- Typed plugins and framework wrappers
- MIT licensed, self-hosted, no paid features

See [PLAN.md](./PLAN.md) for the full product and engineering plan, or
[compare Tedditor with other editors](./docs/comparison.md) before choosing.

## Quick start

For the first public prerelease, use the `beta` tag rather than `latest`.

```bash
npm install tedditor@beta
```

```ts
import { createEditor } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello <strong>Tedditor</strong>.</p>',
  toolbar: 'full',
  onChange: ({ html }) => console.log(html),
});
```

Use `@tedditor/react`, `@tedditor/vue` or `@tedditor/angular` for framework wrappers, or the
`<tedditor-editor>` custom element from `@tedditor/dom`.

### Development

```bash
corepack enable
pnpm install
pnpm dev
```

Open the playground at http://localhost:5173. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the
full check suite.

The current skeleton supports:

- Paragraphs and headings
- Bold, italic, underline, strikethrough, inline code, superscript and subscript
- Bullet, ordered and task lists
- Text color and highlight with a named palette or custom hex values, alignment and clear formatting
- Links: insert, edit, remove and autolink, with URL validation and new-tab `rel` handling
- Selection bubble menu and a toolbar that collapses into a More menu on narrow screens
- Blockquotes
- Tables: insert, add/remove rows and columns, merge cells, toggle header row, resize columns
- Images: insert from a file picker, drag-drop or paste, with upload progress, a local preview,
  drag-to-move, corner-handle resizing, a selection toolbar (align, alt text, link, replace,
  delete) and a missing-alt warning
- File-manager adapters for any storage backend, plus a default XHR upload adapter
- Token-based block spacing (`none`-`xl`) via `data-td-spacing`, scaled with container queries
- Logical box margin/padding, per-breakpoint overrides and named block widths from a generated,
  CSP-nonceable stylesheet
- Source mode: lazy-loaded CodeMirror 6 with HTML/CSS completion, hover, diagnostics and formatting
- Undo/redo
- Clean HTML output ([contract](./docs/html-output-contract.md))
- Typed plugin API with lifecycle hooks, custom toolbar items, status-bar slots and conflict detection ([guide](./docs/plugins.md))
- Runtime configuration with `setOptions()` and imperative content helpers ([commands](./docs/commands.md))
- Locale catalogs, lazy loading and RTL support ([i18n](./docs/i18n.md))
- Light, dark, auto and high-contrast themes, token overrides, `classNames`, print styles ([theming](./docs/theming.md))
- Accessible toolbar, dialogs, live announcements and focus management, checked with axe ([accessibility](./docs/accessibility.md))
- Form-associated `<tedditor-editor>` custom element, React/Vue/Angular wrappers and a CDN bundle

```ts
import { createEditor } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello</p>',
  toolbar: 'full',
});

editor.insertTable({ rows: 3, cols: 3 });
editor.setSpacing('lg'); // none | xs | sm | md | lg | xl | null
editor.setBoxSpacing('margin', '8px 0'); // logical box margin
editor.setBoxSpacing('padding', '4px 12px'); // logical box padding
editor.setBoxSpacing('margin', '4px', 'md'); // override at the md breakpoint
editor.setBlockWidth('narrow'); // full | narrow | wide | a max-width length
editor.setAlignment('center'); // left | center | right | justify | null
editor.setColor('red'); // red | orange | yellow | green | blue | purple | gray | null
editor.openLinkDialog(); // insert, edit or remove a link
editor.can('bold'); // test a command without changing the document
editor.isActive('bold'); // pressed state for the current selection
editor.chain().focus().toggleBold().setAlignment('center').run(); // one batched update
editor.on('change', ({ html }) => console.log(html)); // typed events
await editor.toggleSourceMode(); // CodeMirror loads on demand
```

Plugins can add ProseMirror plugins, named commands, toolbar items and status-bar entries:

```ts
import { createEditor, definePlugin, wordCount } from 'tedditor';

const insertBang = definePlugin({
  name: 'insert-bang',
  options: { text: '!' },
  toolbarStart: [
    {
      type: 'button',
      name: 'bang',
      title: 'Insert !',
      run: (editor) => editor.runCommand('insertBang'),
    },
  ],
  commands: {
    insertBang: (state, dispatch) => {
      dispatch?.(state.tr.insertText('!', 1));
      return true;
    },
  },
});

const editor = createEditor({
  target: '#editor',
  plugins: [wordCount(), insertBang],
});
editor.runCommand('insertBang'); // commands contributed by plugins
```

See [the plugin guide](./docs/plugins.md) for lifecycle hooks, options and custom render slots.

### Images and file managers

```ts
import { createEditor, createUploadAdapter } from 'tedditor';

const editor = createEditor({
  target: '#editor',
  toolbar: 'full',
  fileManager: createUploadAdapter({
    endpoint: '/api/uploads',
    headers: { 'x-csrf-token': getToken() },
    mapResponse: (body, file) => {
      const data = body as { id: string; url: string };
      return { id: data.id, name: file.name, url: data.url, mime: file.type };
    },
  }),
  onError: (error) => console.error(error.code, error.message),
});
```

- The toolbar image button, drag-and-drop and clipboard images all go through the adapter.
- Hover an image to reveal corner handles: drag one to resize with the aspect ratio preserved, and
  the final size is stored as `width`/`height` attributes in the HTML.
- Drag the image body to move it. A plain drag moves the image; hold Ctrl (Alt on macOS) to copy it.
- With an image selected, Alt+ArrowLeft / Alt+ArrowRight shrinks or grows it by 10 px; hold Shift
  for 1 px steps. The aspect ratio is preserved and `editor.resizeImageBy(delta)` exposes the same
  behaviour to host UI.
- A `blob:` preview appears immediately. While the upload runs, the image shows an overlay with its
  progress and a Cancel button; `tedditor:upload-progress` also reports `{ loaded, total, percent }`.
- `editor.cancelUpload(uploadId)` aborts an in-flight upload and removes its preview (or restores the
  previous image when replacing). `editor.retryUpload(uploadId)` retries a failed upload, and
  `editor.getActiveUploads()` lists uploads that have not finished. Upload ids come from the upload
  events.
- New images get `loading="lazy"`. Set `imageLoading: "eager"` to load immediately, or
  `imageLoading: false` / `image-loading="false"` to omit the attribute.
- File items may return `srcset` and `sizes`, which are copied onto the inserted image; existing
  `srcset`/`sizes` attributes survive a round-trip.
- Bare image URLs are normalized before insertion: `example.com/cat.png` becomes
  `https://example.com/cat.png`. Relative paths, `data:` and `blob:` sources are kept as-is, and
  unsafe schemes are rejected.
- Click an image to open its floating toolbar: align left/center/right, float left/right so text
  wraps around it, edit the image, insert or edit a link, toggle a caption, replace the file, or
  delete the image. Replacing keeps the size, alignment and alt text. Floats are stored as
  `data-td-float` and cannot be combined with a caption.
- The Edit action opens a full image dialog with a live URL preview, alt text, title, caption,
  alignment, text wrapping and width controls. Applying a URL swaps the rendered `<img src>`;
  clearing the width restores the natural size. The width field is in pixels and cannot go below
  24 px. Removing the image is available from the same dialog.
- Captions use real `<figure>`/`<figcaption>` markup. Clicking Caption wraps the image in a figure
  and moves the cursor into the caption; clicking it again moves the caption text into a paragraph
  below the image. `editor.setImageCaption()`, `editor.toggleImageCaption()` and
  `editor.getImageCaption()` drive the same flow from host code.
- Images without alt text show an "Add alt text" pill when hovered or selected. Selecting an image
  hides the text bubble menu so the two toolbars never overlap.
- `imageToolbar: false` (or `image-toolbar="false"` on the element) disables the floating toolbar.
- Without an adapter, images are inlined as data URLs. That is fine for a prototype, not for
  production HTML.
- If your media library has its own modal, implement `browse()`; Tedditor calls it and skips the
  built-in browser. Return one item or an array.
- Without `browse()`, implement `list()` and Tedditor opens its built-in media browser with search,
  thumbnails, upload, drag-drop and cursor pagination. `list()` may return `FileItem[]` or
  `{ items, nextCursor }`.
- `resolveUrl(item, 'thumbnail')` can serve transformed variants in the browser and
  `resolveUrl(item, 'original')` is used for inserted images.
- The link dialog gains a Browse button when the adapter can list files, so authors can point links
  at documents without pasting signed URLs by hand.

```ts
const fileManager = {
  async list({ query, kind, cursor, limit = 24 }) {
    const response = await fetch(
      `/api/media?q=${encodeURIComponent(query ?? '')}&kind=${kind}&cursor=${cursor ?? ''}&limit=${limit}`,
    );
    const body = await response.json();
    return { items: body.items, nextCursor: body.nextCursor };
  },
  upload: createUploadAdapter({ endpoint: '/api/uploads' }).upload,
};
```

Media-browser events are dispatched on `editor.root` and bubble through `<tedditor-editor>`:
`tedditor:file-browse`, `tedditor:upload-start`, `tedditor:upload-progress`, `tedditor:upload-success` and
`tedditor:upload-error`.

Copy-paste recipes for Express, S3 presigned PUT, Cloudinary, a custom `browse()` modal and cursor
pagination live in [`docs/file-manager-recipes.md`](docs/file-manager-recipes.md).

### Custom element

```ts
import { defineTedditorElement } from '@tedditor/dom';
import '@tedditor/dom/style.css';

defineTedditorElement();
```

```html
<form>
  <tedditor-editor name="content" toolbar="full" aria-label="Article body">
    <h1>Hello</h1>
    <p>Initial content comes from the light DOM or the <code>value</code> attribute.</p>
  </tedditor-editor>
  <button type="submit">Save</button>
</form>

<script type="module">
  const element = document.querySelector('tedditor-editor');

  element.addEventListener('tedditor:change', (event) => {
    console.log(event.detail.html, event.detail.json);
  });

  element.value = '<p>Set from JavaScript</p>';
  element.getEditor()?.focus();
</script>
```

The element submits its HTML through native form data, restores initial content on reset and turns
read-only when the field is disabled. Add `required` to integrate with native constraint validation.
The `toolbar` attribute accepts `full`, `minimal`, `none` or a comma-separated list of commands and
select tokens (`bold,italic,|,link,align,color,highlight`).

### React

```tsx
import { useRef } from 'react';
import { TedditorEditor, type TedditorEditorHandle } from '@tedditor/react';
import '@tedditor/dom/style.css';

export function ArticleBody() {
  const ref = useRef<TedditorEditorHandle>(null);

  return (
    <TedditorEditor
      ref={ref}
      name="content"
      defaultValue="<p>Hello</p>"
      toolbar="full"
      ariaLabel="Article body"
      onChange={(html) => console.log(html)}
    />
  );
}
```

### Vue

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { TedditorEditor } from '@tedditor/vue';
import '@tedditor/dom/style.css';

const html = ref('<p>Hello</p>');
</script>

<template>
  <TedditorEditor v-model="html" toolbar="full" aria-label="Article body" />
</template>
```

### Angular

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TedditorAngularEditor } from '@tedditor/angular';
import '@tedditor/dom/style.css';

@Component({
  selector: 'app-article-body',
  standalone: true,
  imports: [FormsModule, TedditorAngularEditor],
  template: `
    <tedditor-angular-editor
      name="content"
      [(ngModel)]="html"
      toolbar="full"
      ariaLabel="Article body"
    />
  `,
})
export class ArticleBodyComponent {
  html = '<p>Hello</p>';
}
```

`@tedditor/angular` is a standalone component that wraps `<tedditor-editor>` and implements
`ControlValueAccessor` and `Validator`, so `ngModel` and reactive forms work without adapters.
`provideTedditor({ config, fileManager })` supplies app-wide defaults.

### CDN

```html
<link rel="stylesheet" href="https://unpkg.com/tedditor@0.1.0-beta.0/dist/style.css" />
<script src="https://unpkg.com/tedditor@0.1.0-beta.0/dist/tedditor.global.js"></script>

<tedditor-editor name="content" toolbar="full">
  <p>Initial content</p>
</tedditor-editor>
```

The IIFE bundle exposes the same API on `window.Tedditor` and registers the custom element on load. It
cannot code-split, so it bundles source mode too; use the ESM package if the lazy source chunk matters.

## Packages

| Package                 | Purpose                                                     |
| ----------------------- | ----------------------------------------------------------- |
| `packages/tedditor`     | Public meta package with ESM/CJS and the CDN IIFE bundle    |
| `packages/core`         | Headless schema, state, commands, parsing and serialization |
| `packages/dom`          | DOM mount, toolbar, images and editor lifecycle             |
| `packages/file-manager` | Adapter contract, file picker and default upload adapter    |
| `packages/i18n`         | Locale catalogs, lazy loading and translation helpers       |
| `packages/source-code`  | CodeMirror source mode with HTML/CSS intelligence           |
| `packages/react`        | React wrapper over `<tedditor-editor>`                      |
| `packages/vue`          | Vue 3 wrapper over `<tedditor-editor>`                      |
| `packages/angular`      | Angular standalone component with forms integration         |

## Quality and release docs

- [API stability](./docs/api-stability.md)
- [Generated API reference](./docs/api.md)
- [Browser support](./docs/browser-support.md)
- [Performance](./docs/performance.md)
- [Security, CSP and Trusted Types](./docs/security.md)
- [Releasing](./docs/releasing.md)
- [Migration guides](./docs/migrations/)
- [Accessibility](./docs/accessibility.md)

## Scripts

| Command                 | Description                                  |
| ----------------------- | -------------------------------------------- |
| `pnpm dev`              | Start the playground                         |
| `pnpm check`            | Run every check below, in order              |
| `pnpm build`            | Build all packages                           |
| `pnpm test`             | Run unit tests                               |
| `pnpm test:e2e`         | Run Playwright tests                         |
| `pnpm test:visual`      | Compare layout screenshots                   |
| `pnpm visual:baselines` | Refresh Linux screenshot baselines in Docker |
| `pnpm typecheck`        | Type-check all packages                      |
| `pnpm check:packages`   | `publint` + `attw` for published packages    |
| `pnpm size`             | Check bundle budgets with `size-limit`       |
| `pnpm bench`            | Run the document pipeline benchmarks         |
| `pnpm bench:browser`    | Measure input latency and teardown memory    |
| `pnpm docs:check`       | Audit READMEs, required docs and links       |
| `pnpm audit:licenses`   | Audit licenses and write SBOM + notices      |
| `pnpm sbom`             | Alias for the SBOM/license audit             |
| `pnpm lint`             | Lint and format-check with Biome             |
| `pnpm format`           | Format with Biome                            |

## Repository layout

```text
packages/core        Headless engine
packages/dom         UI shell and editor lifecycle
packages/file-manager File-manager contract and upload adapter
packages/i18n        Locale catalogs and translation helpers
packages/source-code CodeMirror source mode (lazy-loaded)
packages/react       React wrapper over the custom element
packages/vue         Vue 3 wrapper over the custom element
packages/angular     Angular standalone component and forms integration
packages/tedditor    Public package and CDN bundle
apps/playground      Vite demo and manual test surface
examples/cdn         Script-tag example
examples/react       Vite + React CMS example
examples/vue         Vite + Vue CMS example
examples/angular     Angular CLI CMS example
docs/                Architecture notes and ADRs
e2e/                 Playwright tests
public/brand/        Logo, icons and the Warm Brown brand kit (playground)
```

## Brand

Tedditor's visual identity is the **Warm Brown** palette: a small bear with a pencil, espresso
linework and cream paper. The full kit (logo, symbol, favicons and app icons) lives in
[`apps/playground/public/brand/`](apps/playground/public/brand/), which the playground serves
directly.

| Token      | Hex       | Role                  |
| ---------- | --------- | --------------------- |
| Espresso   | `#4A2C1E` | Primary ink and CTA   |
| Cocoa      | `#6D3F2A` | Secondary ink         |
| Teddy      | `#A97852` | Accent and highlights |
| Cream      | `#EEDCC9` | Surfaces and chips    |
| Background | `#FAF6F1` | Page and paper        |

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). By contributing, you agree to the
Developer Certificate of Origin (DCO).

## License

MIT. See [LICENSE](./LICENSE).
