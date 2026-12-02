# ADR-0002: Vanilla DOM UI and a custom element

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Tedditor must work in React, Vue, Angular, vanilla JavaScript and CDN setups. Shipping a
framework runtime inside the editor would penalize every host application.

## Decision

Build the UI layer in TypeScript with plain DOM APIs. Expose the editor through:

1. `createEditor()` for imperative use.
2. `<tedditor-editor>` as a form-associated custom element.
3. Thin React, Vue and Angular wrappers over the same DOM layer.

## Consequences

- No React/Vue runtime is shipped to host apps.
- The same toolbar and dialogs work everywhere, reducing wrapper drift.
- Complex widgets need small internal primitives (popover, dialog, menu, tooltip) rather than
  a full UI framework.
- Framework wrappers stay thin and are tested with a shared conformance suite.

## Phase 0 spike results

- `<tedditor-editor>` lives in `@tedditor/dom` and is registered with `defineTedditorElement()`. The
  function is idempotent, accepts a custom tag name, and returns the constructor.
- The element is form-associated through `ElementInternals`: `setFormValue` on every change,
  `formResetCallback` restores the initial content and `formDisabledCallback` toggles read-only.
- Initial content comes from the `value` attribute or the element's light DOM.
- `value`, `readOnly` and `getEditor()` are exposed as properties/methods. `tedditor:change` and
  `tedditor:ready` bubble and cross shadow boundaries.
- Changing appearance attributes (`theme`, `toolbar`, `placeholder`, `aria-label`,
  `source-mode`) remounts the editor and keeps the current content.
- Attribute callbacks also fire during upgrade, before the first mount, so remounting is skipped
  until the editor exists. This was the only real bug found by the browser tests.
- `@tedditor/react` renders the element, maps props to attributes, forwards events and syncs
  `value`/`readOnly`. It registers the element on import and returns a handle with `getEditor()`.
- `@tedditor/vue` provides `v-model`, `change`/`ready` events, config watchers and an exposed
  `getEditor()`/`focus()`/`element`. Its listeners attach in `onMounted`, so SSR never touches the
  DOM.
- `tedditor` ships an IIFE `dist/tedditor.global.js` that registers the element and exposes the API as
  `window.Tedditor` for `<script src>` usage. `examples/cdn/index.html` demonstrates the form flow.
- The wrappers mount the same custom element, so StrictMode double-mounts and Vue HMR unmounts
  destroy and recreate exactly one editor.
- The initial editor bundle did not change measurably: the element is thin DOM code.
- Still open: the Angular wrapper, validation messages beyond `required`, a shared cross-wrapper
  conformance suite and Shadow DOM as an optional mode.

## Alternatives

- **React internally:** easy UI development, but forces a runtime and complicates Vue/Angular.
- **Svelte/Preact internally:** smaller than React, still an extra runtime and build boundary.
- **Shadow DOM by default:** strong isolation, but complicates theming, selection and host
  integration. Light DOM with scoped classes is the default; Shadow DOM can be optional later.
