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

## Scripts

```bash
pnpm test        # unit tests
pnpm test:e2e    # Playwright
pnpm typecheck   # TypeScript
pnpm build       # package builds
pnpm lint        # Biome
```
