---

'@tadditor/core': minor
'@tadditor/dom': minor
'tadditor': minor
---

Add logical box margin and padding for paragraphs and headings. Values use `px`, `rem`, `em`, `%` or
zero, serialize as `data-td-margin` / `data-td-padding`, and are validated by new
`normalizeBoxSpacing` / `formatBoxSpacing` helpers. The toolbar gains a box-model spacing popover
with linked sides, presets and reset, and each editor emits a scoped style element containing only
the spacing values in use. A `cspNonce` config option (or `csp-nonce` attribute) marks that
stylesheet for strict CSP setups.

Add responsive breakpoint overrides (`data-td-margin-md`, `data-td-padding-lg`, …) driven by
container queries with a viewport-media-query fallback, configurable with the `breakpoints` option
(or JSON `breakpoints` attribute). Blocks also accept `data-td-width="full|narrow|wide|<length>"`,
exposed as `setBlockWidth()` / `getBlockWidth()` and rendered as a capped, centered max-width.
