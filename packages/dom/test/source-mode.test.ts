import { describe, expect, it } from 'vitest';
import { hasUnsupportedMarkup } from '../src/source-mode';

describe('hasUnsupportedMarkup', () => {
  it('accepts supported markup', () => {
    expect(hasUnsupportedMarkup('')).toBe(false);
    expect(hasUnsupportedMarkup('<p>Hi <strong>there</strong></p>')).toBe(false);
    expect(
      hasUnsupportedMarkup(
        '<table><tbody><tr><td><p>x</p></td></tr></tbody></table><img src="a.png" alt="">',
      ),
    ).toBe(false);
  });

  it('detects elements the sanitizer removes', () => {
    expect(hasUnsupportedMarkup('<div><p>Hi</p></div>')).toBe(true);
    expect(hasUnsupportedMarkup('<script>alert(1)</script>')).toBe(true);
    expect(hasUnsupportedMarkup('<style>p{color:red}</style><p>Hi</p>')).toBe(true);
  });

  it('detects removed attributes and unsafe URLs', () => {
    expect(hasUnsupportedMarkup('<p style="color:red">Hi</p>')).toBe(true);
    expect(hasUnsupportedMarkup('<a href="javascript:alert(1)">x</a>')).toBe(true);
    expect(hasUnsupportedMarkup('<p class="lede">Hi</p>')).toBe(true);
  });

  it('accepts the editor data attributes', () => {
    expect(hasUnsupportedMarkup('<p data-e2-margin="8px" data-e2-width="wide">Hi</p>')).toBe(false);
  });
});
