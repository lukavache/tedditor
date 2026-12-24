# @tedditor/vue

## 0.1.0-beta.3

### Patch Changes

- Updated dependencies [14b1516]
  - @tedditor/dom@0.1.0-beta.3
  - @tedditor/file-manager@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- Updated dependencies [faa6356]
- Updated dependencies [654b740]
- Updated dependencies [226a98b]
  - @tedditor/dom@0.1.0-beta.2
  - @tedditor/file-manager@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- Updated dependencies [2f8f6de]
  - @tedditor/dom@0.1.0-beta.1
  - @tedditor/file-manager@0.1.0-beta.1

## 0.1.0-beta.0

### Minor Changes

- ecc4342: Add Vue 3 and CDN builds for the framework wrappers.

  `@tedditor/react` now accepts the full `config` object and a `sourcePreview` prop. The custom element
  ignores echoed `value` changes, so controlled React/Vue updates no longer reset the caret.

  `@tedditor/vue` is a new wrapper with `v-model`, `change`/`ready` events, `config`/`fileManager` updates,
  SSR-safe registration and an exposed `getEditor()`/`focus()`/`element` handle. `tedditor` now ships an
  IIFE bundle (`dist/tedditor.global.js`) that registers `<tedditor-editor>` and exposes `window.Tedditor` for
  script-tag usage. A CDN example lives in `examples/cdn/index.html`.

### Patch Changes

- 047934b: Document the beta install tag in the published READMEs and ship upstream license notices with
  Tedditor’s standalone browser bundle. Update DOMPurify to the patched 3.5 release.
- Updated dependencies [047934b]
- Updated dependencies [8066f34]
- Updated dependencies [a47603e]
- Updated dependencies [23519e7]
- Updated dependencies [22217dc]
- Updated dependencies [641b23c]
- Updated dependencies [7b6bd77]
- Updated dependencies [72739dc]
- Updated dependencies [40a738b]
- Updated dependencies [fc93459]
- Updated dependencies [5837da5]
- Updated dependencies [40a738b]
- Updated dependencies [28ce3bb]
- Updated dependencies [8631f50]
- Updated dependencies [33d5b0f]
- Updated dependencies [1523898]
- Updated dependencies [6a01e9a]
- Updated dependencies [57f4213]
- Updated dependencies [ecc4342]
  - @tedditor/dom@0.1.0-beta.0
  - @tedditor/file-manager@0.1.0-beta.0
