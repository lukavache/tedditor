<p align="center">
  <strong>Rich text that feels at home.</strong><br />
  Open-source, framework-agnostic rich text editor for CMS and admin panels.
</p>

# tedditor

The public meta package for [Tedditor](https://github.com/lukavache/tedditor). It re-exports the
core engine, DOM editor, file-manager adapters, i18n helpers and ships the ESM/CJS bundles plus the
CDN IIFE build.

## Install

```sh
npm install tedditor@beta
```

## Usage

```ts
import { createEditor } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello <strong>Tedditor</strong>.</p>',
  toolbar: 'full',
  onChange: ({ html }) => console.log(html),
});

editor.getHTML();
editor.chain().focus().toggleBold().setAlignment('center').run();
```

### CDN

```html
<link rel="stylesheet" href="https://unpkg.com/tedditor@0.1.0-beta.0/dist/style.css" />
<script src="https://unpkg.com/tedditor@0.1.0-beta.0/dist/tedditor.global.js"></script>

<tedditor-editor name="content" toolbar="full">
  <p>Initial content</p>
</tedditor-editor>
```

The IIFE exposes the API on `window.Tedditor` and registers `<tedditor-editor>` on load.

## Links

- [README](https://github.com/lukavache/tedditor#readme)
- [Getting started](https://github.com/lukavache/tedditor/blob/main/docs/getting-started.md)
- [Commands](https://github.com/lukavache/tedditor/blob/main/docs/commands.md)
- [Theming](https://github.com/lukavache/tedditor/blob/main/docs/theming.md)

MIT licensed.

The standalone CDN bundle includes third-party code. Its license texts ship in
`dist/THIRD_PARTY_NOTICES.txt`; keep them with any copy of that bundle you redistribute.
