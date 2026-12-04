# Migrating from Jodit

Jodit and Tedditor are both dependency-light editors with a DOM-first configuration. The main
difference is that Tedditor stores a smaller, stricter HTML subset and exposes typed commands.

## Before

```ts
const editor = Jodit.make('#editor', {
  height: 500,
  toolbarAdaptive: true,
  buttons: ['bold', 'italic', 'ul', 'ol', 'link', 'image', 'table', 'source'],
  uploader: { url: '/api/uploads' },
  events: {
    change: () => console.log(editor.value),
  },
});
```

## After

```ts
import { createEditor, createUploadAdapter } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  toolbar: 'full',
  placeholder: 'Start writing…',
  fileManager: createUploadAdapter({ endpoint: '/api/uploads' }),
  onChange: ({ html }) => console.log(html),
});

editor.setHTML(storedHtml);
editor.getHTML();
editor.toggleSourceMode();
```

## Option mapping

| Jodit             | Tedditor                                      |
| ----------------- | --------------------------------------------- |
| `height`          | CSS on the host element or a wrapper          |
| `toolbarAdaptive` | Built in; trailing items collapse into More   |
| `buttons`         | `toolbar: 'full' \| 'minimal' \| [...]`       |
| `readonly`        | `readOnly: true` / `editor.setReadOnly(true)` |
| `uploader.url`    | `fileManager: createUploadAdapter()`          |
| `events.change`   | `onChange` or `editor.on('change', …)`        |
| `editor.value`    | `editor.getHTML()` / `editor.setHTML()`       |

## Content differences

Jodit commonly emits inline `style`, `class` and vendor attributes. Tedditor removes inline styles
and unknown attributes. Run stored content through `parseHtml()` and `serializeHtml()` once, then
store the clean result. Use `data-td-*` attributes for alignment, color, spacing, tables and task
lists if you need to preserve those semantics.

## Plugins and extras

- Image browser: implement `list()`/`browse()` on a file manager adapter.
- Source mode: built in and lazy-loaded.
- Find/replace, word count, emoji, mentions, autosave and code highlighting: import the reference
  plugins from `tedditor`.
- Custom buttons: use the plugin toolbar slots instead of patching the toolbar DOM.
