---

"@tedditor/dom": minor
"@tedditor/react": minor
"@tedditor/vue": minor
"tedditor": minor
---

Add Vue 3 and CDN builds for the framework wrappers.

`@tedditor/react` now accepts the full `config` object and a `sourcePreview` prop. The custom element
ignores echoed `value` changes, so controlled React/Vue updates no longer reset the caret.

`@tedditor/vue` is a new wrapper with `v-model`, `change`/`ready` events, `config`/`fileManager` updates,
SSR-safe registration and an exposed `getEditor()`/`focus()`/`element` handle. `tedditor` now ships an
IIFE bundle (`dist/tedditor.global.js`) that registers `<tedditor-editor>` and exposes `window.Tedditor` for
script-tag usage. A CDN example lives in `examples/cdn/index.html`.
