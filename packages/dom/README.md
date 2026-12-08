# @tedditor/dom

DOM editor, toolbar, dialogs, tables, images, source mode and the `<tedditor-editor>` custom
element for [Tedditor](https://github.com/lukavache/tedditor).

## Install

```sh
npm install @tedditor/dom@beta
```

## Usage

```ts
import { createEditor } from '@tedditor/dom';
import '@tedditor/dom/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello <strong>Tedditor</strong>.</p>',
  toolbar: 'full',
  placeholder: 'Start writing…',
  onChange: ({ html }) => console.log(html),
});

editor.getHTML();
editor.setHTML('<p>Replaced</p>');
editor.destroy();
```

### Custom element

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

The element is form-associated and dispatches `tedditor:change`, `tedditor:selection` and
`tedditor:ready` events.

## Links

- [Getting started](https://github.com/lukavache/tedditor/blob/main/docs/getting-started.md)
- [Theming](https://github.com/lukavache/tedditor/blob/main/docs/theming.md)
- [Plugins](https://github.com/lukavache/tedditor/blob/main/docs/plugins.md)
- [Accessibility](https://github.com/lukavache/tedditor/blob/main/docs/accessibility.md)

MIT licensed.
