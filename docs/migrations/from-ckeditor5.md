# Migrating from CKEditor 5

CKEditor 5 is model-first and serializes through plugins. Tedditor is also schema-first, but its
model is ProseMirror and its public surface is HTML plus commands. Wrapper packages exist for React,
Vue and Angular.

## Before

```js
import ClassicEditor from '@ckeditor/ckeditor5-build-classic';

ClassicEditor.create(document.querySelector('#editor'), {
  toolbar: [
    'undo',
    'redo',
    '|',
    'bold',
    'italic',
    'link',
    'bulletedList',
    'numberedList',
    'imageUpload',
    'insertTable',
  ],
}).then((editor) => {
  editor.model.document.on('change:data', () => console.log(editor.getData()));
});
```

## After

```tsx
import { useRef } from 'react';
import { TedditorEditor, type TedditorEditorHandle } from '@tedditor/react';
import '@tedditor/dom/style.css';

export function Body() {
  const ref = useRef<TedditorEditorHandle>(null);

  return (
    <TedditorEditor
      ref={ref}
      name="content"
      defaultValue={storedHtml}
      toolbar="full"
      onChange={(html) => console.log(html)}
    />
  );
}
```

## Option mapping

| CKEditor 5           | Tedditor                                     |
| -------------------- | -------------------------------------------- |
| `toolbar` item names | `toolbar: 'full' \| 'minimal' \| [...]`      |
| `isReadOnly`         | `readOnly` / `setReadOnly()`                 |
| `placeholder`        | `placeholder`                                |
| `getData()`          | `getHTML()`                                  |
| `setData()`          | `setHTML()` / `setContent()`                 |
| `change:data`        | `onChange` / `editor.on('change')`           |
| `editor.model`       | `editor.view.state` (raw ProseMirror escape) |
| Image upload adapter | `fileManager` adapter                        |
| `insertTable`        | `editor.insertTable({ rows, cols })`         |

## Content differences

CKEditor 5 stores semantic HTML with `figure`/`figcaption`, tables and lists. Most content imports
cleanly. CKEditor-specific `ck-*` classes and inline styles are removed. Re-save content after a
`parseHtml()`/`serializeHtml()` pass.

If you used custom CKEditor plugins, port the behavior as a Tedditor plugin. Build features use the
schema, ProseMirror plugins and UI slots; do not patch internal DOM.

## Collaboration and track changes

CKEditor 5 collaboration, comments and track changes are commercial services. Tedditor does not ship
an equivalent yet; the roadmap covers Yjs collaboration, comments and track changes post-1.0.
