import { describe, expect, it } from 'vitest';
import {
  cssCompletions,
  cssDiagnostics,
  findStyleBlocks,
  formatHtml,
  htmlCompletions,
  htmlDiagnostics,
  offsetAt,
  rangeToOffsets,
} from '../src';

describe('html language helpers', () => {
  it('formats nested HTML', () => {
    const result = formatHtml('<div><p>Hi</p><p>There</p></div>');

    expect(result).toContain('\n');
    expect(result).toContain('<p>Hi</p>');
  });

  it('completes tag names', () => {
    const result = htmlCompletions('<di', 3);

    expect(result?.items.map((item) => item.label)).toContain('div');
  });

  it('reports unclosed tags', () => {
    const diagnostics = htmlDiagnostics('<div><p>Hi</p>');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]?.message).toContain('div');
  });

  it('reports unmatched end tags', () => {
    const diagnostics = htmlDiagnostics('<div></span></div>');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]?.message).toContain('span');
  });

  it('ignores optional end tags', () => {
    expect(htmlDiagnostics('<ul><li>One<li>Two</ul>')).toHaveLength(0);
  });

  it('reports javascript URLs, including encoded colons', () => {
    const messages = htmlDiagnostics(
      '<a href="javascript:alert(1)">x</a><img src="JaVaScRiPt&#58;alert(1)" alt="">',
    )
      .filter((diagnostic) => diagnostic.severity === 1)
      .map((diagnostic) => diagnostic.message);

    expect(messages).toHaveLength(2);
  });

  it('reports obfuscated javascript URLs', () => {
    expect(htmlDiagnostics('<a href="javascript&colon;alert(1)">x</a>')).toHaveLength(1);
    expect(htmlDiagnostics('<a href="java\tscript:alert(1)">x</a>')).toHaveLength(1);
  });

  it('reports inline event handlers', () => {
    const diagnostics = htmlDiagnostics('<button onclick="run()">Go</button>');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]?.severity).toBe(1);
    expect(diagnostics[0]?.message).toContain('onclick');
  });

  it('reports images without alt text but accepts empty alt', () => {
    expect(htmlDiagnostics('<img src="a.png">')).toHaveLength(1);
    expect(htmlDiagnostics('<img src="a.png" alt="">')).toHaveLength(0);
  });

  it('reports duplicate ids', () => {
    const diagnostics = htmlDiagnostics('<p id="a">One</p><p id="a">Two</p>');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]?.message).toContain('Duplicate id "a"');
  });

  it('does not flag escaped or safe URLs', () => {
    expect(htmlDiagnostics('<a href="https://example.com">x</a>')).toHaveLength(0);
    expect(htmlDiagnostics('<a href="javascript-ish">x</a>')).toHaveLength(0);
  });
});

describe('css language helpers', () => {
  it('finds style blocks and their offsets', () => {
    const text = '<p>x</p><style>a{color:red}</style>';
    const blocks = findStyleBlocks(text);

    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.text).toBe('a{color:red}');
    expect(text.slice(blocks[0]?.from, blocks[0]?.to)).toBe('a{color:red}');
  });

  it('reports diagnostics inside the style block', () => {
    const text = '<style>a{colr:red}</style>';
    const diagnostics = cssDiagnostics(text);

    expect(diagnostics.length).toBeGreaterThan(0);

    const { from } = rangeToOffsets(text, diagnostics[0]!.range);

    expect(from).toBeGreaterThanOrEqual(text.indexOf('colr'));
    expect(from).toBeLessThan(text.indexOf('</style>'));
  });

  it('completes CSS properties inside a style block', () => {
    const text = '<style>a{col</style>';
    const offset = text.indexOf('col') + 3;
    const result = cssCompletions(text, offset);

    expect(result?.items.some((item) => item.label.startsWith('col'))).toBe(true);
  });

  it('returns no CSS completions outside style blocks', () => {
    expect(cssCompletions('<p>Hello</p>', 4)).toBeNull();
  });
});

describe('offset helpers', () => {
  it('converts line/character positions to offsets', () => {
    const text = 'one\ntwo\nthree';

    expect(offsetAt(text, 0, 0)).toBe(0);
    expect(offsetAt(text, 1, 2)).toBe(6);
    expect(offsetAt(text, 2, 5)).toBe(text.length);
  });
});
