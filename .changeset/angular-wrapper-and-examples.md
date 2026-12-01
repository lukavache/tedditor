---

"@tedditor/angular": minor

---

Add the Angular standalone wrapper, shared cross-framework conformance tests and full examples.

`@tedditor/angular` exposes `TedditorAngularEditor` with `ControlValueAccessor` and `Validator` support,
runs editor updates outside `NgZone`, and provides `provideTedditor()` for app-wide config and file
manager defaults.

A single conformance suite in `test/wrapper-conformance.ts` now runs against the custom element,
React, Vue and Angular adapters. Complete CMS-style examples live in `examples/react`,
`examples/vue` and `examples/angular`.
