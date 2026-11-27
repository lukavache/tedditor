import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Edit2Editor } from '../src';

describe('@edit2/react', () => {
  it('registers the custom element', () => {
    expect(customElements.get('edit2-editor')).toBeTruthy();
  });

  it('renders the custom element with mapped attributes', () => {
    const html = renderToStaticMarkup(
      <Edit2Editor
        defaultValue="<p>Hi</p>"
        toolbar="minimal"
        theme="dark"
        name="content"
        ariaLabel="Article body"
      />,
    );

    expect(html).toContain('<edit2-editor');
    expect(html).toContain('toolbar="minimal"');
    expect(html).toContain('theme="dark"');
    expect(html).toContain('name="content"');
    expect(html).toContain('aria-label="Article body"');
    expect(html).toContain('value="&lt;p&gt;Hi&lt;/p&gt;"');
  });

  it('maps toolbar={false} to none and forwards read-only', () => {
    const html = renderToStaticMarkup(<Edit2Editor toolbar={false} readOnly />);

    expect(html).toContain('toolbar="none"');
    expect(html).toContain('readonly');
  });

  it('disables source mode through the attribute', () => {
    const html = renderToStaticMarkup(<Edit2Editor sourceMode={false} />);

    expect(html).toContain('source-mode="false"');
  });

  it('enables the source split preview through the attribute', () => {
    const html = renderToStaticMarkup(<Edit2Editor sourcePreview />);

    expect(html).toContain('source-preview="true"');
  });
});
