import { DOMParser as PMDOMParser } from 'prosemirror-model';
import { describe, expect, it } from 'vitest';
import { parseHtml, serializeHtml } from '../src/document';
import { schema } from '../src/schema';

/** Mirrors the browser clipboard path: schema parsing without the storage sanitizer. */
function parseClipboard(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return serializeHtml(PMDOMParser.fromSchema(schema).parse(parsed.body));
}

const WORD_HTML = `
<html xmlns:o="urn:schemas-microsoft-com:office:office">
  <head>
    <meta charset="utf-8" />
    <style>p.MsoNormal { margin: 0; font-family: Calibri; }</style>
  </head>
  <body>
    <p class="MsoNormal">
      <span style="font-weight: bold">Bold</span> and
      <span style="font-style: italic">italic</span> and
      <span style="text-decoration: underline">underlined</span> and
      <span style="text-decoration: line-through">struck</span>.
    </p>
    <p class="MsoNormal"><o:p>&nbsp;</o:p></p>
  </body>
</html>`;

const GOOGLE_DOCS_HTML = `
<meta charset="utf-8" />
<b style="font-weight: normal" id="docs-internal-guid-1234">
  <p dir="ltr">
    <span style="font-weight: 700">Bold</span><span style="font-weight: 400"> normal</span>
    <span style="font-style: italic"> italic</span>
  </p>
</b>`;

describe('paste fixtures', () => {
  it('converts Word inline font styles to marks', () => {
    expect(parseClipboard(WORD_HTML)).toBe(
      '<p><strong>Bold</strong> and <em>italic</em> and <u>underlined</u> and <s>struck</s>.</p><p>&nbsp;</p>',
    );
  });

  it('ignores the Google Docs normal-weight wrapper around pasted documents', () => {
    expect(parseClipboard(GOOGLE_DOCS_HTML)).toBe(
      '<p><strong>Bold</strong> normal <em>italic</em></p>',
    );
  });

  it('drops scripts, event handlers and unsafe URLs', () => {
    const html = `
      <p onclick="steal()">Safe</p>
      <script>alert(1)</script>
      <a href="javascript:alert(1)">bad link</a>
      <a href="https://example.com" target="_blank" rel="noopener">good link</a>
      <img src="javascript:alert(1)" onerror="steal()" alt="bad" />`;

    const result = parseClipboard(html);

    expect(result).not.toContain('script');
    expect(result).not.toContain('javascript:');
    expect(result).not.toContain('onclick');
    expect(result).not.toContain('onerror');
    expect(result).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener">good link</a>',
    );
    expect(result).toContain('bad link');
    expect(result).not.toContain('<img');
  });

  it('keeps tables and lists from pasted HTML', () => {
    const html =
      '<table><tbody><tr><td><p>Cell</p></td></tr></tbody></table><ul><li><p>One</p></li><li><p>Two</p></li></ul>';

    expect(parseClipboard(html)).toBe(html);
  });

  it('keeps Edit2 block and task attributes from stored HTML', () => {
    const html =
      '<p data-e2-spacing="lg" data-e2-align="center">Centered</p><ul data-e2-task-list="true"><li data-e2-checked="true"><p>Done</p></li></ul>';

    expect(parseClipboard(html)).toBe(html);
  });

  it('strips inline styles on the setHTML path', () => {
    expect(serializeHtml(parseHtml('<p style="font-weight:bold">Bold</p>'))).toBe('<p>Bold</p>');
  });
});
