# ADR-0006: Token-based block spacing

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

ADR-0004 commits Tadditor to responsive spacing per block without inline styles. The full model in
`PLAN.md` (4.5) allows arbitrary units, per-side box spacing and per-breakpoint overrides. That
model needs a per-editor generated stylesheet, validation of untrusted numbers and a box-model UI.

Before investing in that machinery we need to know whether per-block spacing can be expressed
cleanly in the ProseMirror schema, survive a parse/serialize round-trip through sanitization, and
render responsively with container queries.

## Decision

Ship a token-based spacing model first and treat the richer model as a later revision.

- A `spacing` attribute with values `none | xs | sm | md | lg | xl | null` exists on `paragraph`
  and `heading`.
- The attribute serializes to `data-td-spacing` so it survives storage and HTML round-trips.
- Unknown values are dropped on parse and rejected by commands; there is no unvalidated CSS.
- Rendering is pure CSS. Each block sets `--td-block-gap` from its token, and a container query on
  `.td-content` scales the tokens down when the editor is narrow.
- The public API is `editor.setSpacing(token | null)` and `editor.getSpacing()`, backed by the
  commands `setSpacing` and `getSpacing`.
- Tables use the node specs from `prosemirror-tables` with `cellContent: 'block+'`, so cells hold
  real paragraphs and inherit the same spacing behaviour.

## Consequences

- No generated stylesheet, no CSP concerns and no per-instance CSS in the first release.
- Spacing is themeable through CSS variables (`--td-space-scale`) without touching the document.
- Hosts that need exact values can style `[data-td-spacing]` or wait for the box-model revision.
- The attribute is part of the HTML contract, so extending it later must stay backward compatible.
- Container queries are required for the responsive scaling; the fallback is the unscaled token.
