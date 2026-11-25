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

| Node            | Output                                                        |
| --------------- | ------------------------------------------------------------- |
| Paragraph       | `<p>…</p>`                                                    |
| Heading 1–6     | `<h1>…</h1>` … `<h6>…</h6>`                                   |
| Blockquote      | `<blockquote><p>…</p></blockquote>`                           |
| Code block      | `<pre><code>…</code></pre>`                                   |
| Horizontal rule | `<hr>`                                                        |
| Hard break      | `<br>`                                                        |
| Bullet list     | `<ul><li><p>…</p></li></ul>`                                  |
| Ordered list    | `<ol><li><p>…</p></li></ol>`, with `start` when ≠ 1           |
| Table           | `<table><tbody><tr><th>…</th><td>…</td></tr></tbody></table>` |

Tables keep `colspan`, `rowspan` and `data-colwidth` on cells. Header cells are `<th>`, body cells
are `<td>`.

Paragraphs and headings may carry `data-e2-spacing="none|xs|sm|md|lg|xl"`. The attribute is the
storage format for the spacing token; the visual scale comes from the stylesheet and its container
queries, not from inline CSS.

### Marks

| Mark          | Output         |
| ------------- | -------------- |
| Bold          | `<strong>`     |
| Italic        | `<em>`         |
| Underline     | `<u>`          |
| Strikethrough | `<s>`          |
| Inline code   | `<code>`       |
| Link          | `<a href="…">` |

Links may also carry `title`, `target` and `rel`. The editor validates `href` but does not add
`rel="noopener noreferrer"`; set it in your renderer or when creating links.

### Images

```html
<img src="https://cdn.example.com/a.png" alt="A cat" title="Optional" width="640" height="480">
```

- `src` is required. `alt` is always emitted, as an empty string when missing.
- `title`, `width` and `height` are optional. Dimensions are positive integers.
- Resizing writes `width` and `height` in pixels; the rendered image keeps its aspect ratio.

## Sanitization

`parseHtml()` and `setHTML()` pass input through DOMPurify with an allowlist before parsing:

- **Elements:** `p`, `h1`–`h6`, `strong`, `b`, `em`, `i`, `u`, `s`, `strike`, `del`, `code`, `pre`,
  `a`, `blockquote`, `hr`, `br`, `img`, `ul`, `ol`, `li`, `table`, `caption`, `thead`, `tbody`,
  `tfoot`, `tr`, `td`, `th`, `colgroup`, `col`.
- **Attributes:** `href`, `title`, `target`, `rel`, `src`, `alt`, `width`, `height`, `colspan`,
  `rowspan`, `span`, `start`, `data-colwidth`, `data-e2-spacing`.
- ARIA and generic `data-*` attributes are stripped. Add them again in your own render layer if your
  design system needs them.

Content pasted into the editor is parsed by ProseMirror against the same schema. Schema-supported
structures survive, including `font-weight`, `font-style` and `text-decoration` inline styles that
map to marks; everything else is dropped. Pasted URLs still go through the same protocol checks.

### URL policy

| Context | Accepted protocols                                      |
| ------- | ------------------------------------------------------- |
| Links   | `http:`, `https:`, `mailto:`, `tel:`, relative and hash |
| Images  | `http:`, `https:`, `blob:` and image data URLs          |

Image data URLs are limited to `png`, `jpeg`, `gif`, `webp`, `avif`, `bmp` and `svg+xml`.
`javascript:`, `vbscript:` and non-image `data:` URLs are rejected.

## Events

Callbacks passed to `createEditor()` and custom events use the same payloads.

| Event / callback           | Where                   | `detail` / argument                                     |
| -------------------------- | ----------------------- | ------------------------------------------------------- |
| `onReady(editor)`          | `createEditor()` option | The `Edit2Editor` instance                              |
| `edit2:ready`              | `<edit2-editor>`        | `{ editor }`                                            |
| `onChange({ html, json })` | `createEditor()` option | Serialized HTML and the ProseMirror JSON document       |
| `edit2:change`             | `<edit2-editor>`        | `{ html, json }`                                        |
| `onError(error)`           | `createEditor()` option | `Edit2Error` with a `code` and a human-readable message |
| `edit2:upload-start`       | `editor.root`, bubbles  | `{ file, uploadId }`                                    |
| `edit2:upload-progress`    | `editor.root`, bubbles  | `{ file, uploadId, loaded, total, percent }`            |
| `edit2:upload-success`     | `editor.root`, bubbles  | `{ file, uploadId }`                                    |
| `edit2:upload-error`       | `editor.root`, bubbles  | `{ file, uploadId, error }`                             |

- DOM events use the `edit2:` prefix, bubble and are `composed: true`, so they cross shadow roots.
- `uploadId` is stable for one file from start to success or error. Use it to correlate concurrent
  uploads; it never appears in serialized HTML.
- Upload events are emitted on `editor.root`, which is inside `@edit2/dom`'s editor markup. The
  custom element re-emits them by bubbling.
- Events are additive: new events may be added in a minor release.

## Versioning

- Changing an element, attribute, URL rule or event payload in this document is a **breaking
  change** and needs a major release once 1.0 is out.
- Adding new allowed HTML, new optional attributes or new events is **additive** and ships in a minor
  release.
- `data-e2-*` is reserved for Edit2. Do not use it for host application data.
- The JSON document shape mirrors the ProseMirror schema. Schema changes that alter JSON are called
  out in the changelog and the relevant ADR.
