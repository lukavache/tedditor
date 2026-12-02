# Architecture

## Current state

Phase 0 walking skeleton with the tables, spacing, source-mode and custom-element spikes merged:

- ProseMirror-based headless core
- Clean HTML parse/serialize
- DOMPurify sanitization at the input boundary
- Schema: paragraphs, headings, blockquote, code block, lists, marks, links, tables
- Commands for formatting, headings, lists, quotes, history, tables and block spacing
- Token-based block spacing serialized as `data-td-spacing` (ADR-0006)
- Logical box margin/padding, breakpoint overrides and block widths in a generated scoped
  stylesheet (ADR-0009)
- Inline images with safe URL parsing, upload previews, drag-drop/paste, move-by-drag and
  corner-handle resizing (ADR-0007)
- File-manager adapter contract, runtime validation, picker and XHR upload adapter
- Vanilla DOM toolbar and editor lifecycle, with contextual table tools
- Form-associated `<tedditor-editor>` custom element (ADR-0002)
- `@tedditor/react`, `@tedditor/vue` and `@tedditor/angular` wrappers over the custom element
- CDN/IIFE bundle that registers the custom element from a script tag
- Source mode in `@tedditor/source-code`: lazy-loaded CodeMirror, Emmet, HTML/CSS completion and hover,
  CSS validation, HTML tag/security lint, lossy-markup warning, a worker-backed formatter, an
  Apply/Cancel topbar and an optional sandboxed live preview (ADR-0003)
- Vite playground
- Vitest and Playwright tests

## Layers

```text
Host app (React / Vue / Angular / vanilla / CDN)
        │
        ├── framework wrappers
        │
        └── @tedditor/dom  (toolbar, dialogs, lifecycle)
                    │
              @tedditor/core
        (schema, commands, plugins, serialize)
                    │
              ProseMirror

@tedditor/dom ──(dynamic import)──► @tedditor/source-code ──► CodeMirror 6
```

Framework wrappers mount the custom element rather than a second editor implementation:

```text
@tedditor/react ──┐
@tedditor/vue   ──┼─► <tedditor-editor> ──► @tedditor/dom ──► @tedditor/core
@tedditor/angular ┘
```

Uploads leave the editor through one contract:

```text
toolbar / drop / paste ──► TedditorEditor.insertImageFile()
                              │  blob: preview + uploadId in the document
                              ▼
                     FileManagerAdapter.upload(file, ctx)
                              │  progress / abort / mapped FileItem
                              ▼
                     commands.updateImage({ src, alt, width, height }, uploadId)
```

## Data flow

```text
config ──► createEditor ──► EditorState ──► EditorView
                                      │
toolbar click ──► command ──► transaction ──► new state
                                      │
                              serializeHtml ──► change event
```

## Boundaries

- `@tedditor/core` is DOM-dependent for parsing and serialization today. SSR support will provide a
  server-safe serialize/sanitize path in a later phase.
- `@tedditor/dom` owns the editor view and UI. Framework wrappers must stay thin.
- Feature packages register schema nodes, commands, toolbar items and UI slots through the
  plugin API.
- The public HTML contract is semantic and sanitized; no vendor classes in content. The frozen
  element, attribute, URL and event rules live in [html-output-contract.md](./html-output-contract.md).
- Source mode is a separate package loaded with `import()` so CodeMirror never enters the initial
  bundle. `@tedditor/dom` owns the toggle and applies source text through the normal parse/sanitize
  path.
- Table structure comes from `prosemirror-tables`; cells contain block nodes so block spacing and
  future blocks work inside tables. The DOM layer adds a hover-to-size insert picker and a floating
  table toolbar for row/column edits, merge/split, header toggles, width distribution, cell
  alignment/backgrounds and table presets. Right-clicking a cell opens the same structural actions in
  a compact context menu. Cell and table presentation are attribute-only
  (`data-td-cell-*`, `data-td-bordered|striped|compact`), so the stylesheet remains the single
  source of visual truth.
- Block spacing is an attribute plus CSS custom properties. The generated-stylesheet model in
  ADR-0004 remains the plan for arbitrary values and per-breakpoint overrides.
- `<tedditor-editor>` is the integration surface for frameworks: it owns mounting, form association
  and events. Wrappers map props to attributes and events to callbacks; they never touch
  ProseMirror directly. The element mounts in light DOM so host CSS and a future Shadow DOM mode
  can both work.
- Images are ordinary `image` nodes in the core schema. Upload state is tracked by a non-serialized
  `uploadId`, so async replacements survive edits. Storage is behind `FileManagerAdapter`; the DOM
  layer never calls a network API directly.
- The editing view uses an `image` node view from `@tedditor/dom`: it renders the resize handles, size
  badge and cursors, and commits pointer resizes as `width`/`height` attributes. Serialization still
  uses the schema's `toDOM`, so the output stays plain `<img>`.
- Image URLs and link URLs use separate allowlists. Image data URLs are allowed for offline
  prototypes; `href` data URLs are not.
- The file-manager package owns adapter validation, the picker and the default XHR upload adapter.
  A browse modal and the `@tedditor/image` feature package can be added without changing the contract.

See `docs/adr/` for decision records.
