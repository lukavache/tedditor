# Good first issues

These are small, self-contained tasks for new contributors. Each one has a file to start from and a
clear definition of done. Open an issue using the title below before you start so work is not
duplicated.

If you are new to the codebase, read [CONTRIBUTING.md](../CONTRIBUTING.md) first and run
`pnpm test` before changing anything.

## 1. Add a callout plugin example

- **Start here:** `docs/plugins.md`, `packages/core/src/plugin.ts`
- **Task:** Add a `callout` node with `info`, `warning` and `success` variants, a toolbar item and a
  serializer rule. Keep the HTML semantic (`<aside data-callout="warning">`).
- **Done when:** the example is in `docs/plugins.md`, the node round-trips through
  `normalizePastedHtml()`, and a unit test covers serialization.

## 2. Add a Markdown paste rule

- **Start here:** `packages/core/src/document.ts`, `packages/core/test/paste.test.ts`
- **Task:** Convert pasted Markdown headings, bold, italic, links and unordered lists into editor
  nodes when the clipboard looks like Markdown rather than HTML.
- **Done when:** HTML paste behavior is unchanged, Markdown paste has tests, and the rule is
  documented in `docs/getting-started.md`.

## 3. Add an image alt-text status item

- **Start here:** `packages/dom/src/editor.ts`, `packages/dom/src/status-bar.ts`
- **Task:** Show a status-bar warning when the selected image has no alt text. Clicking it should
  focus the alt-text field in the image toolbar.
- **Done when:** the item is keyboard reachable, announced politely, and covered by an e2e test in
  `e2e/image.spec.ts`.

## 4. Add RTL coverage for the toolbar and dialogs

- **Start here:** `e2e/ime.spec.ts`, `packages/dom/src/style.css`
- **Task:** Add a Playwright test that mounts the editor with `dir="rtl"` and checks toolbar
  overflow, dialog alignment and keyboard navigation.
- **Done when:** the test passes in Chromium and WebKit, and any layout fix uses logical
  properties.

## 5. Add a keyboard shortcut for inserting a table row

- **Start here:** `packages/core/src/commands.ts`, `packages/dom/src/keymap.ts`
- **Task:** Add a shortcut that inserts a row below the current cell and document it in
  `docs/commands.md`.
- **Done when:** the shortcut does not fire outside a table, is covered by a unit test, and is
  listed in the commands reference.

## 6. Add a code-block theme token

- **Start here:** `packages/dom/src/style.css`, `docs/theming.md`
- **Task:** Expose `--td-code-bg` and `--td-code-text` tokens and use them for inline code and code
  blocks.
- **Done when:** light, dark and high-contrast themes set the tokens, and the token table in
  `docs/theming.md` is updated.

## 7. Add a locale catalog

- **Start here:** `packages/i18n/src/locales/`
- **Task:** Add a complete translation for one language that is not yet covered. Keep the keys in
  sync with the English catalog.
- **Done when:** `pnpm test` passes, the locale is exported from the package entry point, and
  `docs/i18n.md` lists it.

## 8. Add a copy-HTML button to the element example

- **Start here:** `apps/playground/element.html`, `apps/playground/src/element-demo.ts`
- **Task:** Add a button that copies the form field's current HTML and announces success.
- **Done when:** the button has a visible focus state, a live-region confirmation, and an e2e
  assertion in `e2e/element.spec.ts`.

## 9. Add a no-JavaScript fallback to the playground

- **Start here:** `apps/playground/index.html`
- **Task:** Show a short message and a link to the GitHub README when JavaScript is disabled.
- **Done when:** the fallback is hidden when the editor mounts, does not shift layout, and is
  covered by a Playwright test with JavaScript disabled.

## 10. Add a migration snippet for one framework

- **Start here:** `docs/migrations/`
- **Task:** Add a focused before/after example for React, Vue or Angular to one migration guide.
- **Done when:** the snippet is copy-pasteable, uses the public API, and the docs link check passes.

## Suggesting another task

Open a feature request with the `good first issue` label if the task:

- touches one package or one docs page;
- has a testable definition of done;
- does not require a new dependency or a public API change;
- can be reviewed in under an hour.
