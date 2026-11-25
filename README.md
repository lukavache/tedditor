# Edit2

Open-source, framework-agnostic rich text editor for CMS and admin panels.

> **Status:** Phase 0 — walking skeleton. The API is not stable yet.

Edit2 is built on ProseMirror and aims to make the hard parts of a production editor
first-class:

- Clean, stable HTML output
- File-manager adapters for any storage backend
- Tables and responsive spacing
- IDE-grade source mode
- Typed plugins and framework wrappers
- MIT licensed, self-hosted, no paid features

See [PLAN.md](./PLAN.md) for the full product and engineering plan.

## Quick start (development)

```bash
pnpm install
pnpm dev
```

Open the playground at http://localhost:5173.

The current skeleton supports:

- Paragraphs and headings
- Bold, italic, underline, strikethrough and inline code
- Bullet and ordered lists
- Blockquotes
- Tables: insert, add/remove rows and columns, merge cells, toggle header row, resize columns
- Token-based block spacing (`none`–`xl`) via `data-e2-spacing`, scaled with container queries
- Source mode: lazy-loaded CodeMirror 6 with HTML/CSS completion, hover, diagnostics and formatting
- Undo/redo
- Clean HTML output

```ts
import { createEditor } from 'edit2';
import 'edit2/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello</p>',
  toolbar: 'full',
});

editor.insertTable({ rows: 3, cols: 3 });
editor.setSpacing('lg'); // none | xs | sm | md | lg | xl | null
await editor.toggleSourceMode(); // CodeMirror loads on demand
```

## Packages

| Package                | Purpose                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `packages/core`        | Headless schema, state, commands, parsing and serialization |
| `packages/dom`         | DOM mount, toolbar and editor lifecycle                     |
| `packages/source-code` | CodeMirror source mode with HTML/CSS intelligence           |
| `packages/edit2`       | Public meta package                                         |

## Scripts

| Command          | Description                      |
| ---------------- | -------------------------------- |
| `pnpm dev`       | Start the playground             |
| `pnpm build`     | Build all packages               |
| `pnpm test`      | Run unit tests                   |
| `pnpm test:e2e`  | Run Playwright tests             |
| `pnpm typecheck` | Type-check all packages          |
| `pnpm lint`      | Lint and format-check with Biome |
| `pnpm format`    | Format with Biome                |

## Repository layout

```text
packages/core        Headless engine
packages/dom         UI shell and editor lifecycle
packages/source-code CodeMirror source mode (lazy-loaded)
packages/edit2       Public package
apps/playground      Vite demo and manual test surface
docs/                Architecture notes and ADRs
e2e/                 Playwright tests
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). By contributing, you agree to the
Developer Certificate of Origin (DCO).

## License

MIT. See [LICENSE](./LICENSE).
