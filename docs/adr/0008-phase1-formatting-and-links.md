# ADR-0008: Phase 1 formatting, task lists and links

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

Phase 1 adds the formatting CMS users expect from a Jodit-class editor: alignment, text color,
highlight, superscript/subscript, task lists, clear formatting and a link dialog. Each feature could
be modelled in several ways, and the choice affects the frozen HTML contract, sanitizer, source mode
and theme support.

Two constraints dominate:

- Output must stay semantic, stable and free of inline styles so hosts can theme it and source mode
  stays readable.
- Pasted HTML must not smuggle unvalidated CSS or colours into the document.

## Decision

**Alignment** is a `data-td-align` attribute on paragraphs and headings with values `left | center |
right | justify | null`. It is rendered by the stylesheet, not by inline `text-align`.

**Colours** use a fixed named palette (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `gray`)
stored as `data-td-color` and `data-td-highlight` on `<span>`. The stylesheet maps names to
theme-aware CSS variables, including separate dark-theme values. Arbitrary hex/RGB input is rejected
by the schema rather than sanitised into a style attribute. A custom palette can be layered on top
with CSS variables until a token-registration API exists.

**Superscript and subscript** are ordinary marks serialized as `<sup>` and `<sub>`.

**Task lists** are first-class nodes: `task_list` (`ul[data-td-task-list]`) contains `task_item`
(`li[data-td-checked]`). A task item stores `checked` and owns a paragraph, like `list_item`. The
editor renders it through a node view with a native checkbox outside `contentDOM`, so the checkbox is
not serialized and does not become editable content. The task item types are passed to
`splitListItem`, `liftListItem` and `sinkListItem`, so Enter/Tab behave like other lists.

**Links** keep the existing `link` mark and are edited through a non-modal dialog inside the editor
root. The dialog validates with `isSafeUrl`, supports text/title/new-tab fields, adds
`rel="noopener noreferrer"` for new tabs and offers removal. `setLink` still validates at the command
layer, so API and paste paths cannot bypass the policy.

**Clear formatting** removes all marks and converts selected headings or code blocks back to
paragraphs while preserving spacing and alignment.

**Required form fields** use `ElementInternals.setValidity({ valueMissing: true })` on the
form-associated custom element rather than a hidden input. The element already reports its HTML
through `setFormValue`.

## Consequences

- New `data-td-*` attributes and `<span>`/`<sup>`/`<sub>` are additive changes to the sanitizer
  allowlist and the HTML contract.
- Theme support is a stylesheet concern; source mode shows the same compact, readable attributes as
  spacing.
- Only the fixed palette is accepted for now. Adding tokens is additive; accepting arbitrary colours
  later needs validation and a CSS-variable strategy.
- Task lists do not use `input` elements in serialized HTML, so host renderers need a small checkbox
  affordance. The bundled stylesheet keeps the editing view accessible.
- The link dialog is editor chrome, not a document node, so its markup is not part of the HTML
  contract.

## Alternatives considered

- **Inline `style` for alignment and colours:** simple to render, but breaks the CSP-friendly,
  themeable output promise and lets pasted CSS through.
- **Task list as a `list_item` attribute:** would reuse list code, but makes "task vs bullet" a
  per-item property and complicates list conversion and keyboard handling.
- **Browser `prompt()` for links:** less code, but poor accessibility and no validation feedback.
- **Hidden input for form values:** works without `ElementInternals`, but duplicates form state and
  loses native constraint validation.
