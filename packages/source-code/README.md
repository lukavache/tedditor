# @tedditor/source-code

Lazy-loaded CodeMirror 6 source mode with HTML/CSS completion, hover, diagnostics and formatting
for [Tedditor](https://github.com/lukavache/tedditor).

## Install

```sh
npm install @tedditor/source-code@beta
```

## Usage

Most applications do not import this package directly. `@tedditor/dom` loads it on demand when
`editor.toggleSourceMode()` runs or when the source toolbar button is pressed.

Use the exported helpers to build a custom source surface:

```ts
import { createSourceEditor, formatHtml } from '@tedditor/source-code';

const source = createSourceEditor({
  container: document.querySelector('#source')!,
  value: '<p>Hello</p>',
  onChange: (html) => console.log(html),
});

source.setValue('<h1>Updated</h1>');
source.destroy();
```

## Links

- [Architecture](https://github.com/lukavache/tedditor/blob/main/docs/architecture.md)
- [HTML output contract](https://github.com/lukavache/tedditor/blob/main/docs/html-output-contract.md)

MIT licensed.
