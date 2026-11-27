---

"@edit2/dom": minor
"@edit2/react": minor
"@edit2/vue": minor
"edit2": minor
---

Add Vue 3 and CDN builds for the framework wrappers.

`@edit2/react` now accepts the full `config` object and a `sourcePreview` prop. The custom element
ignores echoed `value` changes, so controlled React/Vue updates no longer reset the caret.

`@edit2/vue` is a new wrapper with `v-model`, `change`/`ready` events, `config`/`fileManager` updates,
SSR-safe registration and an exposed `getEditor()`/`focus()`/`element` handle. `edit2` now ships an
IIFE bundle (`dist/edit2.global.js`) that registers `<edit2-editor>` and exposes `window.Edit2` for
script-tag usage. A CDN example lives in `examples/cdn/index.html`.
