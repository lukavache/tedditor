# @tedditor/react

React wrapper for the `<tedditor-editor>` custom element from
[Tedditor](https://github.com/lukavache/tedditor).

## Install

```sh
npm install @tedditor/react@beta @tedditor/dom@beta react react-dom
```

## Usage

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

`value` makes the editor controlled; `defaultValue` keeps it uncontrolled. `onReady`,
`onSelection`, `onFocus` and `onBlur` mirror the vanilla events. The wrapper is SSR-safe and
StrictMode-safe.

## Links

- [Getting started](https://github.com/lukavache/tedditor/blob/main/docs/getting-started.md)

MIT licensed.
