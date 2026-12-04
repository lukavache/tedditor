# Migrating from TinyMCE

TinyMCE configurations are large because they cover cloud services, premium plugins and a
content-filter pipeline. Tedditor keeps the core small and leaves media, plugins and storage to the
host.

## Before

```js
tinymce.init({
  selector: '#editor',
  height: 500,
  menubar: false,
  plugins: 'lists link image table code wordcount',
  toolbar: 'undo redo | bold italic | bullist numlist | link image table | code',
  images_upload_url: '/api/uploads',
  setup: (editor) => editor.on('change', () => console.log(editor.getContent())),
});
```

## After

```ts
import { createEditor, createUploadAdapter, findReplace, wordCount } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  toolbar: 'full',
  plugins: [wordCount(), findReplace()],
  fileManager: createUploadAdapter({ endpoint: '/api/uploads' }),
  onChange: ({ html }) => console.log(html),
});

editor.getHTML();
editor.setHTML(storedHtml);
await editor.toggleSourceMode();
```

## Option mapping

| TinyMCE                 | Tedditor                                     |
| ----------------------- | -------------------------------------------- |
| `selector`              | `target`                                     |
| `toolbar` string        | `toolbar: 'full' \| 'minimal' \| [...]`      |
| `menubar`               | Not applicable                               |
| `readonly`              | `readOnly`                                   |
| `images_upload_url`     | `createUploadAdapter({ endpoint })`          |
| `images_upload_handler` | `fileManager.upload()`                       |
| `content_css`           | `import 'tedditor/style.css'` + theme tokens |
| `valid_elements`        | Built-in allowlist; extend with a plugin     |
| `editor.getContent()`   | `editor.getHTML()`                           |
| `editor.setContent()`   | `editor.setHTML()`                           |
| `editor.on('change')`   | `onChange` / `editor.on('change')`           |

## Content differences

TinyMCE often emits `style`, `class`, `data-mce-*` and `mce-*` attributes. Tedditor strips them.
Re-run stored HTML through `parseHtml()`/`serializeHtml()` and re-save. Tables become the standard
Tedditor table markup; task lists use `data-td-task-list`/`data-td-checked`.

If you relied on TinyMCE's `valid_elements`, move those rules to your server-side sanitizer. Tedditor
will only render its own schema; server output validation is still your responsibility.

## Plugins

- Word count: `wordCount()`.
- Find/replace: `findReplace()`.
- Code sample: the `code` mark and `pre` block are built in; highlighting uses `codeHighlight()`.
- Emoji/mentions: `emoji()` and `mentions({ … })`.
- Autosave: `autosave({ … })`.
- Media library: implement a file-manager adapter and optionally `browse()`.
