# ADR-0009: Responsive spacing and block widths

- **Status:** Accepted
- **Date:** 2026-11-26

## Context

ADR-0006 introduced token spacing (`none`…`xl`) as a first step, deferring the richer model in
`PLAN.md` 4.5: arbitrary units, per-side box spacing, breakpoints, generated stylesheets and CSP.
CMS content needs predictable layout without hand-written CSS, and the stored HTML must stay clean,
sanitizable and free of inline styles.

## Decision

- Paragraphs and headings carry `margin` and `padding` attributes. Values use CSS shorthand order
  but map to logical sides: block-start, inline-end, block-end, inline-start.
- Allowed units are `px`, `rem`, `em`, `%` and unitless zero. Padding cannot be negative. Values are
  validated in the schema and by commands, then dropped on parse if invalid.
- Values serialize as `data-td-margin` / `data-td-padding`.
- Breakpoint overrides use the same shape with a key suffix: `data-td-margin-sm|md|lg|xl` and the
  matching `padding` attributes. Defaults are 640/768/1024/1280 px and are configurable with the
  `breakpoints` option; thresholds must be ascending positive integers.
- A block may carry `data-td-width="full|narrow|wide|<length>"`. Named values render as capped,
  centered widths (`narrow` 48rem, `wide` 72rem); a custom length becomes a max-width.
- Each editor instance generates a scoped `<style>` element containing only the rules the document
  uses. Base rules apply everywhere; breakpoint rules are wrapped in `@container td-content
  (min-width: …)`, with a `@media` fallback inside `@supports not (container-type: inline-size)`.
- The stylesheet can carry a CSP nonce via `cspNonce` / `csp-nonce`. No inline styles are stored in
  content.
- The box-model popover edits base and per-breakpoint values, supports linked sides, presets, reset
  and the width control. Untouched sides inherit the base value.

## Consequences

- Stored HTML stays declarative and safe; rendering depends on the editor stylesheet, which host
  pages must include (`tadditor/style.css`).
- Breakpoints respond to editor width, not window width, so the same content works in sidebars and
  full-page layouts.
- Logical properties mean RTL mirrors without extra rules.
- Emitting rules per used value keeps the stylesheet small, but a document with many one-off values
  grows the style element; this is bounded by the document's own content.
