# ADR-0002: Vanilla DOM UI and a custom element

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Edit2 must work in React, Vue, Angular, vanilla JavaScript and CDN setups. Shipping a
framework runtime inside the editor would penalize every host application.

## Decision

Build the UI layer in TypeScript with plain DOM APIs. Expose the editor through:

1. `createEditor()` for imperative use.
2. `<edit2-editor>` as a form-associated custom element.
3. Thin React, Vue and Angular wrappers over the same DOM layer.

## Consequences

- No React/Vue runtime is shipped to host apps.
- The same toolbar and dialogs work everywhere, reducing wrapper drift.
- Complex widgets need small internal primitives (popover, dialog, menu, tooltip) rather than
  a full UI framework.
- Framework wrappers stay thin and are tested with a shared conformance suite.

## Alternatives

- **React internally:** easy UI development, but forces a runtime and complicates Vue/Angular.
- **Svelte/Preact internally:** smaller than React, still an extra runtime and build boundary.
- **Shadow DOM by default:** strong isolation, but complicates theming, selection and host
  integration. Light DOM with scoped classes is the default; Shadow DOM can be optional later.
