import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseHtml, serializeHtml } from '../src/document';
import { sanitizeHtml } from '../src/sanitize';

const DANGEROUS_TAGS = [
  '<script>window.__xss = true</script>',
  '<style>body { background: url(javascript:alert(1)) }</style>',
  '<iframe src="https://example.com"></iframe>',
  '<object data="data:text/html,<script>alert(1)</script>"></object>',
  '<embed src="data:text/html,<script>alert(1)</script>">',
  '<form action="javascript:alert(1)"><input name="x"></form>',
  '<svg><a xlink:href="javascript:alert(1)">svg</a></svg>',
  '<math><mtext><script>alert(1)</script></mtext></math>',
  '<template><script>alert(1)</script></template>',
];

const DANGEROUS_ATTRIBUTES = [
  'onclick="alert(1)"',
  'onerror="alert(1)"',
  'onload="alert(1)"',
  'onmouseover="alert(1)"',
  'onfocus="alert(1)"',
  'formaction="javascript:alert(1)"',
  'srcdoc="<script>alert(1)</script>"',
  'style="background:url(javascript:alert(1))"',
];

const DANGEROUS_URLS = [
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  'vbscript:msgbox(1)',
  'data:text/html,<script>alert(1)</script>',
  'data:image/svg+xml,<svg onload=alert(1)>',
  '  javascript:alert(1)',
];

const hostileDocument = fc
  .tuple(
    fc.array(fc.constantFrom(...DANGEROUS_TAGS), { maxLength: 4 }),
    fc.array(fc.constantFrom(...DANGEROUS_ATTRIBUTES), { maxLength: 4 }),
    fc.array(fc.constantFrom(...DANGEROUS_URLS), { maxLength: 4 }),
    fc.string({ maxLength: 40 }),
  )
  .map(
    ([tags, attributes, urls, text]) =>
      `<div ${attributes.join(' ')}>${text}<p>${tags.join('')}</p>` +
      `<a href="${urls[0] ?? ''}">link</a>` +
      `<img src="${urls[1] ?? ''}" alt="${text}">` +
      `<a href="https://example.com/${text.replace(/[^a-z0-9]/gi, '')}">safe</a></div>`,
  );

const FORBIDDEN_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'svg',
  'math',
  'template',
]);

const URL_ATTRIBUTES = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);

function assertSanitized(output: string): void {
  const parsed = new DOMParser().parseFromString(output, 'text/html');

  for (const element of Array.from(parsed.body.querySelectorAll('*'))) {
    expect(FORBIDDEN_TAGS.has(element.localName)).toBe(false);

    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();

      // Event handlers must never survive as attributes. Escaped copies of handler-looking text
      // inside an attribute value are inert, so this checks names rather than the whole string.
      expect(name.startsWith('on')).toBe(false);
      expect(name).not.toBe('srcdoc');
      expect(name).not.toBe('style');

      if (URL_ATTRIBUTES.has(name)) {
        expect(value).not.toMatch(/^(?:javascript|vbscript):/i);
        expect(value).not.toMatch(/^data:text\/html/i);
      }
    }
  }
}

describe('sanitizer fuzzing', () => {
  it('removes executable markup from generated hostile documents', () => {
    fc.assert(
      fc.property(hostileDocument, (html) => {
        assertSanitized(sanitizeHtml(html));
      }),
      { numRuns: 250 },
    );
  });

  it('is idempotent', () => {
    fc.assert(
      fc.property(hostileDocument, (html) => {
        const once = sanitizeHtml(html);
        expect(sanitizeHtml(once)).toBe(once);
      }),
      { numRuns: 100 },
    );
  });

  it('produces safe editor HTML through parse and serialize', () => {
    fc.assert(
      fc.property(hostileDocument, (html) => {
        assertSanitized(serializeHtml(parseHtml(html)));
      }),
      { numRuns: 100 },
    );
  });
});
