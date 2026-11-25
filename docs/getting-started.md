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
import { createEditor } from 'edit2';
import 'edit2/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello <strong>Edit2</strong>.</p>',
  toolbar: 'full',
  placeholder: 'Start writing…',
  onChange: ({ html }) => {
    console.log(html);
  },
});

editor.getHTML();
editor.setHTML('<p>Replaced content</p>');
editor.setReadOnly(true);
editor.destroy();
```

## Custom element

```ts
import { defineEdit2Element } from '@edit2/dom';
import '@edit2/dom/style.css';

defineEdit2Element();
```

```html
<form>
  <edit2-editor name="content" toolbar="full" aria-label="Article body">
    <p>Initial content</p>
  </edit2-editor>
  <button type="submit">Save</button>
</form>
```

```ts
const element = document.querySelector('edit2-editor');

element.addEventListener('edit2:change', (event) => {
  console.log(event.detail.html);
});

element.value = '<p>Updated</p>';
element.readOnly = true;
```

Supported attributes: `value`, `name`, `placeholder`, `toolbar` (`full`, `minimal`, `none` or a
comma-separated list), `theme` (`light`, `dark`, `auto`), `readonly`, `disabled`, `source-mode`
(`false` disables it) and `aria-label`.

## React

```tsx
import { Edit2Editor } from '@edit2/react';
import '@edit2/dom/style.css';

export function ArticleBody() {
  return (
    <Edit2Editor
      name="content"
      defaultValue="<p>Hello</p>"
      toolbar="full"
      ariaLabel="Article body"
      onChange={(html) => console.log(html)}
    />
  );
}
```

`@edit2/react` registers `<edit2-editor>` on import and forwards `getEditor()`/`focus()` through a
`ref`. `value` makes the editor controlled; `defaultValue` sets initial content.

## Scripts

```bash
pnpm test        # unit tests
pnpm test:e2e    # Playwright
pnpm typecheck   # TypeScript
pnpm build       # package builds
pnpm lint        # Biome
```
