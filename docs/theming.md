# Theming

Tedditor ships one stylesheet with four cascade layers:

```css
@layer td.tokens, td.base, td.components, td.theme;
```

- **td.tokens** defines every design token on `.td-editor`.
- **td.base** styles the editable surface and document typography.
- **td.components** styles the toolbar, dialogs, menus and status bar.
- **td.theme** contains dark and high-contrast overrides.

Host CSS outside the layers wins without specificity battles.

## Themes

```ts
createEditor({ target: '#editor', theme: 'light' }); // default
createEditor({ target: '#editor', theme: 'dark' });
createEditor({ target: '#editor', theme: 'high-contrast' });
createEditor({ target: '#editor', theme: 'auto' }); // uses the host's color scheme
```

The theme is exposed as `data-theme` on the editor root, so host CSS can target it:

```css
.td-editor[data-theme="dark"] {
  /* ... */
}
```

`auto` keeps the editor transparent to the surrounding page; pair it with your own `prefers-color-scheme` rules.

High contrast uses black borders, stronger text contrast and square-ish radii. It also cooperates with Windows High Contrast Mode through `@media (forced-colors: active)`.

## Tokens

Override tokens on the editor root or anywhere above it:

```css
.my-editor {
  --td-color-bg: #fffdf7;
  --td-color-surface: #f5efe3;
  --td-color-text: #2a2118;
  --td-color-muted: #6b5c49;
  --td-color-border: #d8cbb6;
  --td-color-primary: #8a4b1f;
  --td-color-primary-soft: #f0e0cf;
  --td-radius-sm: 0.25rem;
  --td-radius-md: 0.5rem;
  --td-space-3: 0.875rem;
  --td-font-sans: "IBM Plex Sans", system-ui, sans-serif;
  --td-font-mono: "IBM Plex Mono", monospace;
}
```

| Token                              | Purpose                                 |
| ---------------------------------- | --------------------------------------- |
| `--td-color-bg`                    | Editing surface                         |
| `--td-color-surface`               | Toolbar, status bar and dialog surfaces |
| `--td-color-text`                  | Primary text                            |
| `--td-color-muted`                 | Secondary text and placeholders         |
| `--td-color-border`                | Borders and separators                  |
| `--td-color-primary`               | Focus rings and primary actions         |
| `--td-color-primary-soft`          | Active toolbar state                    |
| `--td-radius-sm`, `--td-radius-md` | Controls and containers                 |
| `--td-font-sans`, `--td-font-mono` | Body and code typography                |
| `--td-space-1` … `--td-space-5`    | Spacing scale                           |
| `--td-color-{red…gray}`            | Text colors                             |
| `--td-highlight-{red…gray}`        | Highlight colors                        |

## Per-instance class names

`classNames` adds host classes to stable slots without replacing the `td-` contract:

```ts
createEditor({
  target: '#editor',
  classNames: {
    root: 'article-editor',
    toolbar: 'article-editor__toolbar',
    content: 'prose prose-lg',
    statusBar: 'article-editor__status',
  },
});
```

Slots are `root`, `toolbar`, `content` and `statusBar`. `setOptions({ classNames })` swaps classes in place.

## Print

The stylesheet hides the toolbar, status bar, dialogs, floating toolbars, source mode and announcements in print. The editor loses its border and shadow, content padding collapses, and links stay underlined:

```ts
window.print();
```

No extra print stylesheet is required.

## Reduced motion and forced colors

`prefers-reduced-motion: reduce` collapses animations and transitions. `forced-colors: active` maps borders to `CanvasText` and pressed states to `Highlight` / `HighlightText`, so Windows High Contrast users keep visible state.

## Shadow DOM

The stylesheet uses plain `.td-*` selectors. If you mount the editor inside a shadow root, include the stylesheet in that root as well as in the document.
