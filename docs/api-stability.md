# API stability

Tedditor is in the `0.x` beta line. This document defines what you can rely on and how changes are
announced.

## Stable surface

These are the supported public APIs. They are covered by tests and follow the version policy in
[releasing.md](./releasing.md).

- Package entry points and the exports listed in each package's `exports` map.
- `createEditor()`, `TedditorEditor` methods, `TedditorConfig` and `NormalizedTedditorConfig`.
- The `<tedditor-editor>` element, its attributes, properties, methods and `tedditor:*` events.
- `TedditorEditorHandle` from `@tedditor/react`, `TedditorEditorExposed` from `@tedditor/vue` and
  the Angular component inputs/outputs.
- `definePlugin()` and the documented plugin lifecycle, commands, toolbar/menu slots and node views.
- The command catalogue in [commands.md](./commands.md).
- Typed events and their payloads.
- The HTML output contract in [html-output-contract.md](./html-output-contract.md).
- Theme tokens and `classNames` slots in [theming.md](./theming.md).
- Locale keys in `@tedditor/i18n`. Missing keys fall back to English.
- CSS class prefix `td-` and the `tedditor-editor` tag name.

## Experimental surface

These may change in a minor release without a major version bump, but changes are still listed in
the changelog:

- Raw ProseMirror escape hatches (`view`, `state`, schema nodes/marks) when used directly.
- `editor.runCommand()` with custom ProseMirror commands.
- The internal DOM structure of toolbars, menus and dialogs, except documented `td-*` classes.
- Default toolbar layout and the exact overflow threshold.
- Bundle splitting between eager and lazy chunks.

## Deprecation policy

1. Mark the API deprecated in TypeScript with `@deprecated` and in the docs.
2. Keep it working for at least one minor release.
3. Remove it only in a minor (`0.x`) or major (`1.0+`) release, with a changelog entry and a
   migration note.

Runtime deprecations warn once per editor instance and name the replacement. Type-only deprecations
rely on editor tooling.

## Versioning

- Packages in the Changesets `fixed` group (`@tedditor/core`, `@tedditor/dom`, `tedditor`) always
  share a version.
- Wrappers and supporting packages follow the same version line unless they need an urgent patch.
- Peer dependency ranges move deliberately; a wrapper never silently requires a newer React, Vue or
  Angular major than its documented range.
- Pre-release versions use `-beta.N` and `-rc.N` suffixes and are not covered by semver guarantees
  between pre-releases.

## Compatibility targets

- Node.js 22.12+ for builds and server rendering. Runtime code is browser-first.
- Chrome/Edge, Firefox, Safari, iOS Safari and Android Chrome, per
  [browser-support.md](./browser-support.md).
- React 18+, Vue 3.4+ and Angular 21+.
- ESM and CommonJS consumers for the framework-agnostic packages.
