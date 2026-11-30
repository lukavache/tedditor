import { describe, expect, it } from 'vitest';
import {
  breakpointBlock,
  classAttributeCompletions,
  cssCompletions,
  cssDiagnostics,
  disposeFormatWorker,
  documentClasses,
  findStyleBlocks,
  formatHtml,
  formatHtmlAsync,
  htmlCompletions,
  htmlDiagnostics,
  offsetAt,
  rangeToOffsets,
  resolveBreakpoints,
  THEME_TOKENS,
  themeTokenAt,
} from '../src';

describe('html language helpers', () => {
  it('formats nested HTML', () => {
    const result = formatHtml('<div><p>Hi</p><p>There</p></div>');

    expect(result).toContain('\n');
    expect(result).toContain('<p>Hi</p>');
  });

  it('keeps inline markup on one line and preserves raw blocks', () => {
    expect(formatHtml('<p>Hello <strong>world</strong>!</p>')).toBe(
      '<p>Hello <strong>world</strong>!</p>',
    );
    expect(formatHtml('<pre>  keep\n   this</pre>')).toContain('  keep\n   this');
  });

  it('formats asynchronously with the same output', async () => {
    const input = '<div><p>Hi</p></div>';

    await expect(formatHtmlAsync(input)).resolves.toBe(formatHtml(input));
    disposeFormatWorker();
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

  it('reports unknown attributes but accepts global, data and aria attributes', () => {
    expect(htmlDiagnostics('<a hreff="x">y</a>')[0]?.message).toContain('Unknown attribute');
    expect(htmlDiagnostics('<p href="x">y</p>')[0]?.message).toContain('Unknown attribute');
    expect(
      htmlDiagnostics(
        '<p id="a" class="b" style="color:red" data-td-margin="8px" aria-label="c">y</p>',
      ),
    ).toHaveLength(0);
    expect(htmlDiagnostics('<my-widget anything="x"></my-widget>')).toHaveLength(0);
  });

  it('collects class names and completes inside a class attribute', () => {
    const text = '<p class="lede">One</p><p class="callout wide">Two</p><p class="call';

    expect(documentClasses(text)).toEqual(['lede', 'callout', 'wide']);
    expect(classAttributeCompletions(text, text.length)).toEqual({
      from: text.length - 4,
      classes: ['lede', 'callout', 'wide'],
    });
  });

  it('ignores class completion outside class values', () => {
    expect(classAttributeCompletions('<p class="a">x</p>', 12)).toBeNull();
    expect(classAttributeCompletions('<p>text</p>', 5)).toBeNull();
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

  it('completes Tadditor theme tokens inside var()', () => {
    const text = '<style>p{color:var(--td-col</style>';
    const offset = text.indexOf('--td-col') + '--td-col'.length;
    const items = cssCompletions(text, offset)?.items ?? [];

    expect(items.some((item) => item.label === '--td-color-primary')).toBe(true);
    expect(THEME_TOKENS.some((token) => token.name === '--td-color-primary')).toBe(true);
  });

  it('completes breakpoint snippets with configured widths', () => {
    const text = '<style>@media </style>';
    const offset = text.indexOf('@media ') + '@media '.length;
    const items = cssCompletions(text, offset, { breakpoints: { md: 800 } })?.items ?? [];

    expect(items.map((item) => item.label)).toContain('(min-width: 800px)');
    expect(items.map((item) => item.label)).toContain('(min-width: 640px)');
  });

  it('resolves custom breakpoints and builds media blocks', () => {
    expect(resolveBreakpoints({ md: 800 })).toMatchObject({ sm: 640, md: 800, lg: 1024 });
    expect(breakpointBlock(800)).toBe('@media (min-width: 800px) {\n  \n}');
  });

  it('resolves theme tokens under the cursor', () => {
    const text = '<style>p{color:var(--td-color-primary)}</style>';

    expect(themeTokenAt(text, text.indexOf('--td-color-primary') + 4)?.name).toBe(
      '--td-color-primary',
    );
    expect(themeTokenAt(text, text.indexOf('color'))).toBeNull();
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
