---

'@edit2/core': minor
'@edit2/dom': minor
'edit2': minor
---

Add logical box margin and padding for paragraphs and headings. Values use `px`, `rem`, `em`, `%` or
zero, serialize as `data-e2-margin` / `data-e2-padding`, and are validated by new
`normalizeBoxSpacing` / `formatBoxSpacing` helpers. The toolbar gains a box-model spacing popover
with linked sides, presets and reset, and each editor emits a scoped style element containing only
the spacing values in use. A `cspNonce` config option (or `csp-nonce` attribute) marks that
stylesheet for strict CSP setups.
