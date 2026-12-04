# API reference

The API reference is generated from the TypeScript entry points with [TypeDoc](https://typedoc.org).
It covers every published package:

- `@tedditor/core`
- `@tedditor/dom`
- `@tedditor/file-manager`
- `@tedditor/i18n`
- `@tedditor/source-code`
- `tedditor`
- `@tedditor/react`
- `@tedditor/vue`
- `@tedditor/angular`

Generate the HTML site locally:

```sh
pnpm docs:api
open .artifacts/api/index.html
```

`pnpm docs:check` also runs `typedoc --emit none --treatWarningsAsErrors`, so missing links and
invalid JSDoc fail CI without writing the site. The generated output is intentionally not committed;
the docs deployment builds it from the same entry points.

## What belongs in a doc comment

- Public classes, functions, types, interfaces and constants: a one-line summary, then details.
- Options and methods: document defaults, side effects and thrown errors.
- Events: the payload shape and when the event fires.
- Deprecations: use `@deprecated` with the replacement and the version it will be removed in.
- Internals: mark with `@internal` so TypeDoc leaves them out of the public site.

Examples are welcome. Keep them runnable and short; the README and guides cover full setup.

## Adding a package

Add its entry point to `typedoc.json`, then run `pnpm docs:check`. If the package has a different
TypeScript project (JSX, decorators), add a matching `tsconfig` or split it into its own TypeDoc
configuration. Update this page and the package README in the same change.
