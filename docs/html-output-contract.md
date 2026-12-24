# HTML output and event contract

Status: **frozen for the 1.0 alpha** (2026-11-25). Treat this page as the compatibility promise for
`getHTML()`, `setHTML()`, form values and editor events. Changes are listed under
[Versioning](#versioning).

## Output guarantees

- `getHTML()` returns an HTML fragment, not a full document. There is no wrapper element and no
  pretty-printing; the same document always serializes to the same bytes.
- An empty document serializes to `<p></p>`.
- Only the elements in [Supported HTML](#supported-html) are emitted. Unknown input is unwrapped and
  its text is kept; scripts, styles, comments and unsafe attributes are removed.
- Attribute order is fixed by the schema. Do not diff HTML by string if you need semantic equality;
  compare parsed DOM or the JSON document.
- Classes, IDs, inline `style` and arbitrary `data-*` attributes are not preserved.
- Internal editor state (for example `uploadId`) is never serialized.

## Supported HTML

### Blocks

| Node                                                                                               | Output                                                                        |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Paragraph                                                                                          | `<p>…</p>`                                                                    |
| Heading 1–6                                                                                        | `<h1>…</h1>` … `<h6>…</h6>`                                                   |
| Blockquote                                                                                         | `<blockquote><p>…</p></blockquote>`                                           |
| Code block                                                                                         | `<pre><code>…</code></pre>`                                                   |
| Horizontal rule                                                                                    | `<hr>`                                                                        |
| Hard break                                                                                         | `<br>`                                                                        |
| Bullet list                                                                                        | `<ul><li><p>…</p></li></ul>`                                                  |
| Ordered list                                                                                       | `<ol><li><p>…</p></li></ol>`, with `start` when ≠ 1                           |
| Task list                                                                                          | `<ul data-td-task-list="true"><li data-td-checked="false"><p>…</p></li></ul>` |
| Table                                                                                              | `<table><tbody><tr><th>…</th><td>…</td></tr></tbody></table>`                 |
| Tables keep `colspan`, `rowspan` and `data-colwidth` on cells. Header cells are `<th>`, body cells |
| are `<td>`.                                                                                        |

Tables and cells carry presentation attributes:

| Attribute              | Values                                                       | Applies to     |
| ---------------------- | ------------------------------------------------------------ | -------------- |
| `data-td-bordered`     | `true`                                                       | `<table>`      |
| `data-td-striped`      | `true`                                                       | `<table>`      |
| `data-td-compact`      | `true`                                                       | `<table>`      |
| `data-td-table-height` | Positive height in pixels                                    | `<table>`      |
| `data-td-cell-align`   | `left`, `center`, `right`                                    | `<th>`, `<td>` |
| `data-td-cell-valign`  | `top`, `middle`, `bottom`                                    | `<th>`, `<td>` |
| `data-td-cell-bg`      | `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `gray` | `<th>`, `<td>` |
| `data-td-cell-border`  | `none`, `strong`                                             | `<th>`, `<td>` |

A table may start with a plain-text `<caption>`:

```html
<table><caption>Quarterly revenue</caption><tbody>…</tbody></table>
```

Absent attributes mean the default presentation. Unknown values are dropped on parse. The
stylesheet owns all visual output; no inline `style` is emitted.

Paragraphs and headings may carry `data-td-spacing="none|xs|sm|md|lg|xl"`. The attribute is the
storage format for the spacing token; the visual scale comes from the stylesheet and its container
queries, not from inline CSS.

For arbitrary box spacing, the same blocks accept `data-td-margin` and `data-td-padding`. Values use
CSS shorthand order mapped to logical sides (block-start, inline-end, block-end, inline-start) and
are limited to `px`, `rem`, `em`, `%` or unitless zero. Padding may not be negative. Invalid values
are dropped on parse, and the editor emits a scoped stylesheet with one rule per value in use:

```html
<p data-td-margin="8px 0 8px 0" data-td-padding="4px 12px 4px 12px">Body</p>
```

Breakpoint overrides append the key: `data-td-margin-sm|md|lg|xl` and
`data-td-padding-sm|md|lg|xl`. A block may also carry `data-td-width="full|narrow|wide|<length>"`,
which the generated stylesheet renders as a capped, centered width.

The generated `<style>` element carries the `cspNonce` / `csp-nonce` value when provided, so strict
CSP setups do not need `unsafe-inline` for layout styles.

Paragraphs and headings may also carry `data-td-align="left|center|right|justify"`. Task items carry
`data-td-checked="true|false"`; the checkbox itself is editor chrome and is not serialized.

### Marks

| Mark          | Output                           |
| ------------- | -------------------------------- |
| Bold          | `<strong>`                       |
| Italic        | `<em>`                           |
| Underline     | `<u>`                            |
| Strikethrough | `<s>`                            |
| Inline code   | `<code>`                         |
| Superscript   | `<sup>`                          |
| Subscript     | `<sub>`                          |
| Text color    | `<span data-td-color="red">`     |
| Highlight     | `<span data-td-highlight="red">` |
| Link          | `<a href="…">`                   |

Color tokens are `red`, `orange`, `yellow`, `green`, `blue`, `purple` and `gray`. The stylesheet maps
tokens to theme-aware values; no inline `style` is emitted.

Custom colors are stored as lowercase hex values, for example
`<span data-td-color="#ff5500">`. The editor emits a scoped `<style>` rule for each custom color in
use, so output stays free of inline styles and custom colors can be styled or overridden by the host.
The toolbar pairs the named-color select with a native color picker. `setColor()` and
`setHighlight()` accept a palette token or a 3, 4, 6 or 8 digit hex color; other formats are rejected.
Unlike palette tokens, custom hex colors do not change with the light/dark theme.

Links may also carry `title`, `target` and `rel`. The link dialog adds `rel="noopener noreferrer"`
when "open in a new tab" is selected. The schema validates `href` but does not add `rel` to links
created directly through `setLink()`; set it yourself for new-tab links created in host code.

### Rendering saved content

Store the value from `editor.getHTML()`. In a browser, pass that value to `renderHtml` when
displaying the content outside the editor. The renderer sanitizes the fragment and applies
saved table dimensions, table borders, text colors, and highlights. Import the editor stylesheet.

```ts
import { renderHtml } from 'tedditor';
import 'tedditor/style.css';

article.innerHTML = renderHtml(savedHtml);
```

`renderHtml` generates inline styles for validated custom hex colors and table dimensions.
Use the original `getHTML()` value as the editable source. The table corner handle resizes
the whole table. With the handle focused, use the arrow keys and hold Shift for larger steps.

### Images

```html
<img src="https://cdn.example.com/a.png" alt="A cat" title="Optional" width="640" height="480">
```

- `src` is required. `alt` is always emitted, as an empty string when missing. Bare hosts such as
  `example.com/a.png` are normalized to `https://` when inserting or parsing; relative, `data:` and
  `blob:` URLs are preserved.
- `title`, `width` and `height` are optional. Dimensions are positive integers.
- Resizing writes `width` and `height` in pixels; the rendered image keeps its aspect ratio.
- Images may carry `data-td-align="left|center|right"`. Alignment is stored on the image, not on its
  parent paragraph. Images are not justified.
- Images may carry `data-td-float="left|right"`. Floats let following text wrap around the image and
  are stored on the image itself. A floated image cannot have a caption; wrapping removes the float.
- `srcset` and `sizes` are preserved and may be supplied by a `FileItem` when inserting from the media
  browser.
- `loading` is either `lazy` or `eager`. New images default to `lazy`; set `imageLoading: false` to
  omit the attribute entirely. Unknown values are dropped on parse.

Captioned images are wrapped in a figure:

```html
<figure>
  <p><img src="https://cdn.example.com/a.png" alt="A cat"></p>
  <figcaption>A cat on a mat</figcaption>
</figure>
```

- The caption is a real `<figcaption>` block and remains editable in the document.
- `figure` accepts block content, so figures copied from other editors keep their structure.
- Loose `<img>` children of a pasted `<figure>` are wrapped in a paragraph before parsing.
- Removing a caption keeps its text as a paragraph after the image instead of discarding it.

## Sanitization

`parseHtml()` and `setHTML()` pass input through DOMPurify with an allowlist before parsing:

- **Elements:** `p`, `h1`–`h6`, `strong`, `b`, `em`, `i`, `u`, `s`, `strike`, `del`, `code`, `pre`,
  `span`, `sup`, `sub`, `a`, `blockquote`, `hr`, `br`, `img`, `figure`, `figcaption`, `ul`, `ol`,
  `li`, `table`, `caption`, `thead`, `tbody`, `tfoot`, `tr`, `td`, `th`, `colgroup`, `col`.
- **Attributes:** `href`, `title`, `target`, `rel`, `src`, `alt`, `width`, `height`, `colspan`,
  `rowspan`, `span`, `start`, `data-colwidth`, `data-td-spacing`, `data-td-align`, `data-td-color`,
  `data-td-highlight`, `data-td-task-list`, `data-td-checked`.
- ARIA and generic `data-*` attributes are stripped. Add them again in your own render layer if your
  design system needs them.

Content pasted into the editor is parsed by ProseMirror against the same schema. Schema-supported
structures survive, including `font-weight` (keyword or numeric 600+), `font-style` and
`text-decoration` inline styles that map to marks; everything else is dropped. Google Docs
`font-weight: normal` wrappers do not bold their content. Pasted URLs still go through the same
protocol checks. Holding Shift while pasting inserts the plain-text clipboard flavour, for example
when pasting from another editor with unwanted markup.

`normalizePastedHtml()` runs the Word list and loose-figure normalization used by paste before the
sanitizer. It is exported for hosts that collect clipboard HTML themselves and then call
`parseHtml()`. `normalizeFigureHtml()` is the narrower figure-only helper. Normalize before
sanitizing: Word marks lists with `style="mso-list:…"`, and the allowlist removes inline styles.

Word lists become real `<ul>`/`<ol>` structures with nested levels. Word ordered lists become
`<ol>`; bullet lists become `<ul>`. The `mso-list` marker span is removed, so the stored HTML does
not contain bullet characters or Word metadata.

Typing a URL or email address followed by a space turns it into a link with the autolink input rule.
`www.` addresses gain an `https://` scheme and email addresses become `mailto:` links. Autolinking is
disabled inside code blocks.

### URL policy

| Context | Accepted protocols                                      |
| ------- | ------------------------------------------------------- |
| Links   | `http:`, `https:`, `mailto:`, `tel:`, relative and hash |
| Images  | `http:`, `https:`, `blob:` and image data URLs          |

Image data URLs are limited to `png`, `jpeg`, `gif`, `webp`, `avif`, `bmp` and `svg+xml`.
`javascript:`, `vbscript:` and non-image `data:` URLs are rejected.

## Forms

`<tedditor-editor>` is form-associated. It submits its HTML under `name`, restores the initial value on
form reset, and becomes read-only when the field or form is disabled. With `required`, an empty value
reports `valueMissing` through `ElementInternals` so native constraint validation blocks submission.

## Events

Callbacks passed to `createEditor()` and custom events use the same payloads.

| Event / callback                   | Where                   | `detail` / argument                                        |
| ---------------------------------- | ----------------------- | ---------------------------------------------------------- |
| `onReady(editor)`                  | `createEditor()` option | The `TedditorEditor` instance                              |
| `tedditor:ready`                   | `<tedditor-editor>`     | `{ editor }`                                               |
| `onChange({ html, json })`         | `createEditor()` option | Serialized HTML and the ProseMirror JSON document          |
| `tedditor:change`                  | `<tedditor-editor>`     | `{ html, json }`                                           |
| `onSelection({ from, to, empty })` | `createEditor()` option | Current selection offsets                                  |
| `tedditor:selection`               | `<tedditor-editor>`     | `{ from, to, empty }`                                      |
| `onFocus()` / `onBlur()`           | `createEditor()` option | Called when the editable surface gains or loses focus      |
| `tedditor:focus` / `tedditor:blur` | `<tedditor-editor>`     | No detail                                                  |
| `onError(error)`                   | `createEditor()` option | `TedditorError` with a `code` and a human-readable message |
| `tedditor:file-browse`             | `editor.root`, bubbles  | `{ kind, accept, multiple }`                               |
| `tedditor:upload-start`            | `editor.root`, bubbles  | `{ file, uploadId }`                                       |
| `tedditor:upload-progress`         | `editor.root`, bubbles  | `{ file, uploadId, loaded, total, percent }`               |
| `tedditor:upload-cancel`           | `editor.root`, bubbles  | `{ file, uploadId }`                                       |
| `tedditor:upload-success`          | `editor.root`, bubbles  | `{ file, uploadId }`                                       |
| `tedditor:upload-error`            | `editor.root`, bubbles  | `{ file, uploadId, error }`                                |

- DOM events use the `tedditor:` prefix, bubble and are `composed: true`, so they cross shadow roots.
- `uploadId` is stable for one file from start to success or error. Use it to correlate concurrent
  uploads; it never appears in serialized HTML.
- Upload events are emitted on `editor.root`, which is inside `@tedditor/dom`'s editor markup. The
  custom element re-emits them by bubbling.
- Events are additive: new events may be added in a minor release.

## Versioning

- Changing an element, attribute, URL rule or event payload in this document is a **breaking
  change** and needs a major release once 1.0 is out.
- Adding new allowed HTML, new optional attributes or new events is **additive** and ships in a minor
  release.
- `data-td-*` is reserved for Tedditor. Do not use it for host application data.
- The JSON document shape mirrors the ProseMirror schema. Schema changes that alter JSON are called
  out in the changelog and the relevant ADR.
