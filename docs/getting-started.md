# Getting started (development)

## Requirements

- Node.js 22.12+ (24 recommended)
- pnpm 12 via Corepack

```bash
corepack enable
pnpm install
pnpm dev
```

Open http://localhost:5173.

## Current usage

```ts
import { createEditor } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello <strong>Tedditor</strong>.</p>',
  toolbar: 'full',
  placeholder: 'Start writing…',
  onChange: ({ html }) => {
    console.log(html);
  },
});

editor.getHTML();
editor.setHTML('<p>Replaced content</p>');
editor.setReadOnly(true);
editor.setAlignment('center'); // left | center | right | justify | null
editor.setColor('red'); // named palette or any hex such as '#ff5500', null removes
editor.setHighlight('yellow'); // highlight accepts the same values
editor.toggleTaskList();
editor.openLinkDialog();
editor.can('bold'); // dry-run a command
editor.isActive('bold'); // current mark/block state
editor.chain().focus().toggleBold().setAlignment('center').run();
editor.on('change', ({ html }) => console.log(html)); // typed events
editor.destroy();
```

## Custom element

```ts
import { defineTedditorElement } from '@tedditor/dom';
import '@tedditor/dom/style.css';

defineTedditorElement();
```

```html
<form>
  <tedditor-editor name="content" toolbar="full" aria-label="Article body">
    <p>Initial content</p>
  </tedditor-editor>
  <button type="submit">Save</button>
</form>
```

```ts
const element = document.querySelector('tedditor-editor');

element.addEventListener('tedditor:change', (event) => {
  console.log(event.detail.html);
});

element.addEventListener('tedditor:selection', (event) => {
  console.log(event.detail.from, event.detail.to);
});

element.value = '<p>Updated</p>';
element.readOnly = true;
```

Supported attributes: `value`, `config` (JSON object), `name`, `placeholder`, `toolbar` (`full`,
`minimal`, `none` or a comma-separated list), `theme` (`light`, `dark`, `auto`), `readonly`,
`disabled`, `required`, `source-mode` (`false` disables it), `source-preview`, `bubble-menu`,
`image-toolbar`, `table-toolbar`, `table-context-menu`, `image-loading`, `breakpoints`, `csp-nonce`
and `aria-label`. The element also exposes `value`, `config`, `readOnly`, `disabled`, `required`,
`getEditor()` and `setFileManager(adapter)` as properties.

The toolbar uses one roving tab stop: focus a control and use Left/Right or Home/End to move between
controls. Below 560px it collapses trailing controls into a More menu.

### CDN / script tag

The `tedditor` package ships an IIFE bundle that registers `<tedditor-editor>` immediately:

```html
<link rel="stylesheet" href="https://unpkg.com/tedditor@0.1.0-beta.0/dist/style.css" />
<script src="https://unpkg.com/tedditor@0.1.0-beta.0/dist/tedditor.global.js"></script>

<tedditor-editor name="content" toolbar="full" aria-label="Article body">
  <p>Initial content</p>
</tedditor-editor>
```

The bundle exposes the same API as the ESM build on `window.Tedditor`, including `createEditor()` and
`defineTedditorElement()`. A local example lives in `examples/cdn/index.html`. The IIFE build cannot
code-split, so it includes source mode (CodeMirror) in the single ~510 kB brotli file; ESM/bundler
users still get source mode as a lazy chunk.

## Vue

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

`@tedditor/vue` registers `<tedditor-editor>` on import. `v-model` maps to `modelValue`/`update:modelValue`,
`default-value` sets uncontrolled content, and `change`/`ready` events are re-emitted. The component
exposes `getEditor()`, `focus()` and `element`. It is SSR-safe: the custom element class is defined
only when `customElements` exists, and listeners attach in `onMounted`.

## React

```tsx
import { TedditorEditor } from '@tedditor/react';
import '@tedditor/dom/style.css';

export function ArticleBody() {
  return (
    <TedditorEditor
      name="content"
      defaultValue="<p>Hello</p>"
      toolbar="full"
      ariaLabel="Article body"
      onChange={(html) => console.log(html)}
    />
  );
}
```

`@tedditor/react` registers `<tedditor-editor>` on import and forwards `getEditor()`/`focus()` through a
`ref`. `value` makes the editor controlled; `defaultValue` sets initial content. A `fileManager` prop
is applied through the element property.

## Angular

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

`@tedditor/angular` is a standalone component over the same custom element. It implements
`ControlValueAccessor` and `Validator`, runs editor updates outside `NgZone`, and exposes
`getEditor()`, `focus()` and `elementRef`. Use `provideTedditor({ config, fileManager })` for app-wide
defaults and `required` for native-style validation.

### Examples

Complete example apps live in `examples/react`, `examples/vue` and `examples/angular`; the vanilla
and CDN paths are covered by `examples/cdn` and `apps/playground`.

## Images

```ts
import { createEditor, createUploadAdapter } from 'tedditor';

const editor = createEditor({
  target: '#editor',
  toolbar: 'full',
  fileManager: createUploadAdapter({
    endpoint: '/api/uploads',
    field: 'file',
    headers: { authorization: `Bearer ${token}` },
    mapResponse: (body, file) => {
      const data = body as { id: string; url: string; width: number; height: number };
      return {
        id: data.id,
        name: file.name,
        url: data.url,
        mime: file.type,
        width: data.width,
        height: data.height,
      };
    },
  }),
});
```

The image button, drag-and-drop and pasted images all use the adapter. Progress is available through
`editor.root` events:

```ts
editor.root.addEventListener('tedditor:upload-progress', (event) => {
  const { percent } = event.detail;
  console.log(`Uploaded ${percent ?? '?'}%`);
});
```

While an upload is in flight the image shows a progress overlay with a Cancel button. The same flow
is available from code with `editor.cancelUpload(uploadId)`, `editor.retryUpload(uploadId)` and
`editor.getActiveUploads()`.

Insert images from an external URL with `editor.insertImage({ src: 'example.com/cat.png' })`. Bare
hosts are normalized to `https://`, while relative paths, `data:` and `blob:` URLs are kept as-is.
Selecting an image and choosing Edit opens a dialog with a live URL preview plus alt text, title,
caption, alignment, text wrapping and width controls.

Use your own media library instead by implementing `browse()` (or both `browse()` and `upload()`).
Without an adapter, images are inlined as data URLs, which is useful for demos but should not be
used for production content.

```ts
const fileManager = {
  async browse({ kind }) {
    const item = await myMediaModal.open({ kind });
    return item ?? null;
  },
  resolveUrl: (item, variant) => (variant === 'thumbnail' ? item.thumbnailUrl : item.url),
};

editor.setFileManager(fileManager);
```

For `<tedditor-editor>`, call `element.setFileManager(fileManager)` after mount.

If you do not have a media modal, implement `list()` instead of `browse()` and Tedditor shows its
built-in browser: search, thumbnails, upload, drag-drop and cursor pagination. Return a
`FileItem[]`, or `{ items, nextCursor }` to enable the "Load more" button. The image button and the
image toolbar's replace action use the same browser, and `editor.browseFiles()` opens it directly
for host UI.

```ts
import { createBrowseModal, type FileManagerAdapter } from '@tedditor/file-manager';
import '@tedditor/file-manager/style.css';

const fileManager: FileManagerAdapter = {
  async list({ query, kind, cursor }) {
    const response = await fetch(`/api/media?q=${query ?? ''}&kind=${kind}&cursor=${cursor ?? ''}`);
    const page = await response.json();
    return { items: page.items, nextCursor: page.nextCursor };
  },
};

// Optional: open the same browser from a custom media button.
const browser = createBrowseModal({ adapter: fileManager, kind: 'file', multiple: true });
const files = await browser.open();
```

The link dialog also shows a Browse button when the adapter can browse or list files, so links can
point at documents picked from the same media library. Runnable recipes for Express, S3 presigned
PUT and Cloudinary are in [file-manager-recipes.md](file-manager-recipes.md).

Images render through a node view while editing. Hovering shows four corner handles; dragging one
resizes while keeping the aspect ratio, and the size is committed as `width`/`height` attributes
when the pointer is released. A badge shows the current dimensions. Dragging the image body moves
it (hold Ctrl, or Alt on macOS, to copy) and drops land at the pointer. Images without a stored size
keep their intrinsic dimensions.

Clicking an image selects it and opens a floating toolbar with alignment, float, alt text, caption,
link, replace and delete actions. Alignment is stored as `data-td-align` and floats as
`data-td-float`; replacing a file keeps the previous width, alignment and alt text. Images that have
no alt text show an "Add alt text" pill on hover or selection. The toolbar can be turned off with
`imageToolbar: false` or `image-toolbar="false"`; the matching editor APIs are
`setImageAlignment()`, `setImageFloat()`, `setImageAlt()`, `openImageDialog()`, `openImageLink()`,
`replaceImage()` and `removeImage()`.

With an image selected, Alt+ArrowLeft / Alt+ArrowRight resizes it in 10 px steps while keeping the
aspect ratio (hold Shift for 1 px). `editor.resizeImageBy(delta)` exposes the same operation.

Captions wrap the image in `<figure>` with an editable `<figcaption>`. Use the toolbar toggle or
`editor.setImageCaption()`, `editor.toggleImageCaption()` and `editor.getImageCaption()`. Removing a
caption keeps its text as a paragraph after the image.

## Tables

The toolbar's table button opens a grid picker: hover to choose the size and click to insert. Tables
are regular ProseMirror tables built with `prosemirror-tables`, so Tab/Shift+Tab move between cells
and column borders can be dragged.

While the cursor is inside a table, a floating table toolbar appears above it with row and column
insertion/deletion, merge and split, header-row toggling, even column widths, cell alignment,
vertical alignment, named cell backgrounds, per-cell border emphasis and table deletion. Turn it off
with `tableToolbar: false` or `table-toolbar="false"`.

Right-clicking a cell also opens a compact table actions menu (`tableContextMenu: false`, or
`table-context-menu="false"` on the element, disables it). It mirrors the toolbar's structural
actions and includes caption editing, so it stays useful on narrow screens where the floating
toolbar wraps.

```ts
editor.insertTable({ rows: 3, cols: 3, withHeaderRow: true });

editor.setTableCellAlignment('center');
editor.setTableCellVerticalAlignment('middle');
editor.setTableCellBackground('blue');
editor.setTableCellBorder('strong');
editor.setTableStyle({ striped: true });
editor.toggleTableStyle('bordered');
editor.distributeTableColumns();
editor.openTableCaptionDialog();
```

Captions are plain text stored as a `<caption>` before the table body. Use
`editor.setTableCaption()`, `editor.getTableCaption()` or the caption button in the floating table
toolbar; an empty caption removes the element.

## Slash commands

Type `/` at the start of a block to open the command palette. It lists headings, lists, quotes,
tables, images, links and source mode; keep typing to filter, use the arrow keys to move, and press
Enter or click to run. Escape dismisses it. Plugins can append commands through `slashMenu`, and
`slashMenu: false` (or `slash-menu="false"` on the element) disables the palette.

## Find and replace

Press `Mod-f` or click Find in the toolbar to open the find bar. Matches are highlighted as you type;
Enter and the arrow buttons move between them, and Replace/Replace all update the document. The same
actions are available from the `findReplace()` API and the `findNext`, `findPrevious` and `replaceAll`
commands. See [plugins.md](plugins.md#reference-plugins) for the full API.

The grid picker also has an **Import CSV** action. It reads comma-, semicolon- or tab-separated
text, treats the first record as a header row and pads short records. The same operation is
available programmatically:

```ts
editor.insertTableFromCsv('Name,Score\nAda,10\nGrace,12');
editor.insertTableFromCsv(tsv, { delimiter: '\t', withHeaderRow: false });
```

Quoted fields, escaped quotes and newlines inside quotes follow RFC 4180.

The same operations exist as `commands.*` functions in `@tedditor/core`. Cell alignment, vertical
alignment and background are stored as `data-td-cell-align`, `data-td-cell-valign` and
`data-td-cell-bg`; table presets use `data-td-bordered`, `data-td-striped` and `data-td-compact`.
Excel and Google Sheets tables paste as native tables, including Sheets' HTML origin wrapper and
multi-line cells.

## Block spacing

Every paragraph and heading accepts a logical box margin and padding. Values use CSS shorthand
order, but the sides are logical: block-start, inline-end, block-end, inline-start, so the same
document mirrors correctly in RTL layouts.

```ts
editor.setBoxSpacing('margin', '8px 0'); // 8px block-start, 0, 8px block-end, 0
editor.setBoxSpacing('padding', '4px 12px');
editor.getBoxSpacing(); // { margin: '8px 0 8px 0', padding: '4px 12px 4px 12px' }
editor.setBoxSpacing('margin', null); // reset
```

Only `px`, `rem`, `em`, `%` and unitless zero are accepted; padding cannot be negative. The toolbar's
**Spacing** button opens a box-model editor with linked sides, size presets, breakpoint tabs and a
width control.

Spacing is stored as `data-td-margin` / `data-td-padding` attributes, never as inline CSS. Each editor
generates a scoped `<style>` element containing only the values its document uses. Pass `cspNonce`
(or `csp-nonce` on `<tedditor-editor>`) to satisfy a nonce-based Content Security Policy.

### Breakpoints

Responsive overrides are authored per editor-width breakpoint. The defaults are `sm: 640`,
`md: 768`, `lg: 1024` and `xl: 1280` pixels and can be replaced globally:

```ts
const editor = createEditor({
  target: '#editor',
  breakpoints: { sm: 480, xl: 1440 },
});
```

Overrides are written with the same API by passing a breakpoint key. They serialize as
`data-td-margin-md`, `data-td-padding-lg`, and so on, and apply only while the editor is at least that
wide. A container query drives the rule, with a viewport media-query fallback for older browsers:

```ts
editor.setBoxSpacing('margin', '4px', 'md');
editor.getBoxSpacing('md');
editor.setBoxSpacing('margin', null, 'md'); // clear the override
```

On the custom element, pass JSON: `breakpoints='{"sm":480,"xl":1440}'`.

### Block width

Named widths cap and center a block instead of letting it span the full editor:

```ts
editor.setBlockWidth('narrow'); // 48rem
editor.setBlockWidth('wide'); // 72rem
editor.setBlockWidth('full'); // 100%
editor.setBlockWidth('40rem'); // custom max-width
editor.setBlockWidth(null); // reset
editor.getBlockWidth();
```

The value is stored as `data-td-width`; the generated stylesheet converts it to `width`, `max-width`
and logical `margin-inline: auto`, so RTL layouts center the same way.

## Source mode

The `source` toolbar item opens a lazy-loaded CodeMirror editor over the current HTML. It formats on
entry, highlights HTML and embedded CSS, completes tags/attributes/CSS properties, reports tag
balance, CSS errors, unsafe `javascript:` URLs, inline event handlers, unknown attributes, duplicate
IDs and images without `alt`, and formats on demand.

- **Mod-Enter** or **Apply** sanitizes the markup and loads it into the rich text editor.
- **Escape** or **Cancel** closes source mode without changing the document. Escape first closes an
  open completion popup.
- **Shift-Alt-f**, the **Format** button, or the initial load formats HTML in a Web Worker so typing
  never blocks. Browsers without workers fall back to the inline formatter.
- **Shift-Alt-b** or **Breakpoint** inserts a `@media (min-width: …)` block for the `md` breakpoint.
- **Emmet** abbreviations expand with Tab (`div.card>p`), including CSS abbreviations inside
  `<style>`.
- CSS completion includes the `--td-*` theme tokens and custom properties declared in the document.
  Hovering a theme token shows its description. `class` attributes complete from class names already
  used in the document.
- `@media` completion lists the editor's configured breakpoints.
- If the markup contains elements or attributes the schema cannot keep (for example `<script>`,
  `<div>`, inline `style` or `class`), a warning appears before applying. Nothing in the source view
  is executed.
- Set `sourcePreview: true` (or the `source-preview` attribute) to show a live, sandboxed preview
  next to the editor. The preview iframe has no script access; toggle it with **Preview**.

```ts
await editor.toggleSourceMode(true);
await editor.toggleSourceMode(false); // applies the current source
```

Disable the feature entirely with `sourceMode: false` or `source-mode="false"`.

## Scripts

```bash
pnpm test        # unit tests
pnpm test:e2e    # Playwright
pnpm typecheck   # TypeScript
pnpm build       # package builds
pnpm lint        # Biome
```
