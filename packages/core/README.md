# @tedditor/core

Headless editing engine for [Tedditor](https://github.com/lukavache/tedditor): the ProseMirror
schema, document parsing and serialization, commands, history helpers, plugins and the HTML
sanitizer.

Use this package when you want to build your own UI around the Tedditor document model. Most
applications should install [`tedditor`](https://www.npmjs.com/package/tedditor) or
[`@tedditor/dom`](https://www.npmjs.com/package/@tedditor/dom) instead.

## Install

```sh
npm install @tedditor/core@beta
```

## Usage

```ts
import {
  commands,
  createEditorState,
  parseHtml,
  sanitizeHtml,
  schema,
  serializeHtml,
} from '@tedditor/core';

const clean = sanitizeHtml('<p onclick="steal()">Safe</p>');

const doc = parseHtml(clean);
const html = serializeHtml(doc);

const state = createEditorState('<p>Hello</p>');
const command = commands.toggleMark(schema.marks.strong);
const next = command(state, (tr) => state.apply(tr));
```

The package has no DOM UI. A browser `document` (or a DOM implementation such as jsdom) is required
for `parseHtml` and `sanitizeHtml`.

## Links

- [Getting started](https://github.com/lukavache/tedditor/blob/main/docs/getting-started.md)
- [HTML output contract](https://github.com/lukavache/tedditor/blob/main/docs/html-output-contract.md)
- [Commands](https://github.com/lukavache/tedditor/blob/main/docs/commands.md)
- [Architecture](https://github.com/lukavache/tedditor/blob/main/docs/architecture.md)

MIT licensed.
