# Security, CSP and Trusted Types

Tedditor stores content as HTML, so paste, source mode, stored content and media URLs are all
treated as untrusted input. This page describes the defenses and what a host application must own.

## Threat model

The editor protects against content that tries to:

- execute script through `<script>`, event-handler attributes or `javascript:` URLs;
- load remote markup through `<iframe>`, `<object>`, `<embed>` or `<svg>`;
- break out of the editor surface or steal focus from the host page;
- persist a dangerous URL that runs later when the HTML is rendered elsewhere.

It does not protect against a compromised host page, a malicious plugin with direct access to the
editor instance, or a server that renders the HTML without its own sanitization.

## Sanitization

`@tedditor/core` uses DOMPurify with a small allowlist:

- Tags: paragraphs, headings, inline formatting, links, images, figures, lists, tables and task
  lists.
- Attributes: link/image attributes, table spans and sizing, and the `data-td-*` attributes that
  Tedditor owns.
- Styles: inline `style` attributes are removed. Word/Google Docs bold and italic are converted to
  real marks first, then the stylesheet is discarded.
- Scripts, styles, frames, objects, forms, SVG, MathML and template elements are removed.

`parseHtml()` and `serializeHtml()` are the supported storage boundary:

```ts
import { parseHtml, sanitizeHtml, serializeHtml } from '@tedditor/core';

const safe = sanitizeHtml(untrustedHtml);
const doc = parseHtml(safe);
const html = serializeHtml(doc);
```

Paste uses ProseMirror's schema parser plus `normalizePastedHtml()`. The schema only knows the
allowed nodes and marks, so unknown tags and attributes are dropped. Source mode applies the same
`sanitizeHtml()` path before replacing the document.

`packages/core/test/sanitize-fuzz.test.ts` generates hostile documents with `fast-check` and checks
that script tags, event handlers, frames and unsafe URL schemes never survive sanitization, parsing
or serialization.

## URLs

- Links accept `http:`, `https:`, `mailto:`, `tel:` and relative URLs. `javascript:` and
  `vbscript:` are rejected case-insensitively.
- Images accept relative, `http:`, `https:`, `blob:` and image `data:` URLs. Bare image URLs are
  upgraded to `https:` when possible.
- New-tab links keep an explicit `rel`; the editor does not add `target` unless the author asks.
- Media adapters should still validate uploaded MIME types on the server. A `data:image/*` URL is
  an inline image, not a trusted upload.

## CSP

The editor does not require `unsafe-eval`. It works with a normal script/style policy when the host
serves the package CSS and bundles the JavaScript:

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self' 'nonce-<nonce>';
  img-src 'self' https: data: blob:;
  frame-src 'none';
  object-src 'none';
  base-uri 'none';
```

Generated block-spacing, width and custom-color rules live in one `<style data-td-spacing>` element.
Pass the same nonce from the request:

```ts
createEditor({
  target: '#editor',
  cspNonce: nonce,
});
```

The custom element accepts `csp-nonce="…"`. If your policy forbids inline styles entirely, keep
`cspNonce` configured and allow the nonce only on that style element. The source-mode live preview
is an iframe with `sandbox` enabled and no same-origin access.

## Trusted Types

DOMPurify is the single HTML sink in the core package. If your application enables Trusted Types:

1. Create a policy that wraps DOMPurify output:

   ```ts
   const policy = trustedTypes.createPolicy('tedditor', {
     createHTML: (input) => DOMPurify.sanitize(input),
   });
   ```

2. Pass only policy-created values to `innerHTML` in your own host code.
3. Do not disable Trusted Types for the editor. The editor uses DOM APIs (`createElement`,
   `textContent`, `replaceChildren`) rather than string assignment for its own chrome, and the
   generated stylesheet uses the configured nonce.

The test suite verifies the nonce path in `packages/dom/test/spacing.test.ts`. Trusted Types is
browser-enforced, so verify it in Chrome with `require-trusted-types-for 'script'` in staging before
shipping a strict policy.

## Media and uploads

- Server-side validation is mandatory: check magic bytes, size and dimensions, and re-encode images
  when possible.
- Do not serve user uploads from the same origin as the admin panel without a separate path and
  `Content-Disposition`.
- SVG uploads should be rasterized or sanitized by the storage layer. Tedditor's allowlist treats
  `<img src="data:image/svg+xml,…">` as an image; an `<img>` does not execute SVG script, but the
  stored file may be opened directly by a user.
- File-manager `resolveUrl()` output is inserted as an attribute, not HTML.

## Reporting

Please report vulnerabilities privately as described in [SECURITY.md](../SECURITY.md). Include a
minimal HTML sample and the browser/version. Do not open a public issue for an exploitable bug.
