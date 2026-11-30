---

"@tadditor/dom": minor
"@tadditor/react": minor
"@tadditor/vue": minor
"tadditor": minor
---

Add Vue 3 and CDN builds for the framework wrappers.

`@tadditor/react` now accepts the full `config` object and a `sourcePreview` prop. The custom element
ignores echoed `value` changes, so controlled React/Vue updates no longer reset the caret.

`@tadditor/vue` is a new wrapper with `v-model`, `change`/`ready` events, `config`/`fileManager` updates,
SSR-safe registration and an exposed `getEditor()`/`focus()`/`element` handle. `tadditor` now ships an
IIFE bundle (`dist/tadditor.global.js`) that registers `<tadditor-editor>` and exposes `window.Tadditor` for
script-tag usage. A CDN example lives in `examples/cdn/index.html`.
