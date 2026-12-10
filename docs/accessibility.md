# Accessibility

Tedditor targets WCAG 2.1 AA for the editor shell. Automated checks run in Playwright with axe; manual screen-reader passes remain part of release sign-off.

## Keyboard map

| Action                        | Shortcut                                      |
| ----------------------------- | --------------------------------------------- |
| Bold / italic / underline     | `Mod+B` / `Mod+I` / `Mod+U`                   |
| Undo / redo                   | `Mod+Z` / `Shift+Mod+Z` or `Mod+Y`            |
| Heading 1–3                   | `Mod+Alt+1` … `Mod+Alt+3`                     |
| Bullet / ordered / quote      | `Mod+Shift+8` / `Mod+Shift+7` / `Mod+Shift+9` |
| Superscript / subscript       | `Mod+Shift+.` / `Mod+Shift+,`                 |
| Hard break                    | `Shift+Enter`                                 |
| Indent / outdent list item    | `Tab` / `Shift+Tab`                           |
| Next / previous table cell    | `Tab` / `Shift+Tab` (inside a table)          |
| Toolbar navigation            | `←` / `→`, `Home`, `End`                      |
| Close overflow menu or dialog | `Escape`                                      |

Override or add bindings with `shortcuts`:

```ts
createEditor({
  target: '#editor',
  shortcuts: { 'Mod-k': 'link', 'Mod-Shift-x': 'strike' },
});
```

## Toolbar

- The toolbar has `role="toolbar"` and a translated `aria-label`.
- Buttons expose pressed state through `aria-pressed` and shortcuts through `aria-keyshortcuts`.
- Only one toolbar control is in the tab order at a time; arrow keys move between controls.
- Table-only controls appear and disappear with the selection.
- Visible text labels are included in the accessible name (`H1 — Heading 1`) to satisfy WCAG 2.5.3.
- Icon-only buttons use translated command names for tooltips and accessible labels.
- The overflow menu is a labelled group with `aria-expanded` on its trigger.

## Dialogs

Link, image and table-caption dialogs use `role="dialog"` and a translated label. They trap `Tab` focus, close on `Escape` or an outside pointer press, and restore focus to the element that opened them.

The spacing popover, table picker and table context menu follow the same focus rules and return focus to their anchor.

## Live announcements

Source-mode changes and plugin messages go through a visually hidden `role="status"` region with `aria-live="polite"`. Plugins can call:

```ts
editor.announce(editor.t('status.words', { count: 120 }));
```

The message is written on the next microtask so repeated announcements are still detected.

## Focus, motion and contrast

- Every interactive control has a visible `:focus-visible` outline.
- `prefers-reduced-motion: reduce` collapses transitions and animations.
- `forced-colors: active` maps borders to `CanvasText` and pressed states to `Highlight`.
- High-contrast theme is available with `theme: 'high-contrast'`.
- Images require alt text through the image dialog; decorative images can be marked empty.

## Automated checks

`e2e/a11y.spec.ts` runs axe on the editor shell and on an open link dialog with the `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` tags. The suite fails on any detected violation.

```sh
pnpm exec playwright test e2e/a11y.spec.ts
```

## Manual sign-off

Before a release, run through:

1. Tab through the toolbar, document, dialogs and status bar without a mouse.
2. Open and close every dialog with `Escape`; confirm focus returns to the trigger.
3. Use NVDA or VoiceOver to check toolbar names, pressed states, live announcements and table navigation.
4. Enable reduced motion and Windows High Contrast, then repeat the visual pass.
5. Zoom to 200% and check that no control is clipped.
