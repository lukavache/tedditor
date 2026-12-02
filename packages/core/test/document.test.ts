import { describe, expect, it } from 'vitest';
import { parseHtml, serializeHtml } from '../src/document';
import { sanitizeHtml } from '../src/sanitize';
import { isSafeUrl } from '../src/schema';

describe('document parsing and serialization', () => {
  it('round-trips supported HTML', () => {
    const html =
      '<h1>Title</h1><p>Hello <strong>world</strong> and <a href="https://example.com">link</a>.</p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('drops scripts and unsafe URLs', () => {
    const html =
      '<p>Safe</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><iframe src="https://evil.test"></iframe>';
    const result = serializeHtml(parseHtml(html));

    expect(result).not.toContain('<script');
    expect(result).not.toContain('javascript:');
    expect(result).not.toContain('<iframe');
  });

  it('keeps allowed links', () => {
    const html =
      '<p><a href="mailto:hello@example.com">mail</a> <a href="tel:+123">call</a> <a href="/docs">docs</a></p>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });

  it('keeps the start number of ordered lists', () => {
    const html = '<ol start="3"><li><p>Three</p></li><li><p>Four</p></li></ol>';

    expect(serializeHtml(parseHtml(html))).toBe(html);
  });
});

describe('sanitizeHtml', () => {
  it('removes event handlers and inline styles', () => {
    const result = sanitizeHtml('<p onclick="alert(1)" style="color:red">Hello</p>');

    expect(result).toBe('<p>Hello</p>');
  });

  it('removes dangerous tags but keeps their text', () => {
    const result = sanitizeHtml('<p>Hello</p><style>body{display:none}</style>');

    expect(result).not.toContain('<style');
    expect(result).toContain('Hello');
  });

  it('keeps table markup and strips event handlers', () => {
    const result = sanitizeHtml(
      '<table onclick="alert(1)"><tbody><tr><td colspan="2">Cell</td></tr></tbody></table>',
    );

    expect(result).toContain('<table>');
    expect(result).toContain('colspan="2"');
    expect(result).toContain('Cell');
    expect(result).not.toContain('onclick');
  });

  it('keeps the spacing attribute', () => {
    const result = sanitizeHtml('<p data-td-spacing="lg">Hello</p>');

    expect(result).toBe('<p data-td-spacing="lg">Hello</p>');
  });
});

describe('isSafeUrl', () => {
  it('accepts web and contact protocols', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
    expect(isSafeUrl('http://example.com')).toBe(true);
    expect(isSafeUrl('mailto:hello@example.com')).toBe(true);
    expect(isSafeUrl('tel:+123')).toBe(true);
    expect(isSafeUrl('#section')).toBe(true);
    expect(isSafeUrl('/docs')).toBe(true);
  });

  it('rejects script and data protocols', () => {
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeUrl('vbscript:alert(1)')).toBe(false);
  });
});
