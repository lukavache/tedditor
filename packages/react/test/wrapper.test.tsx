import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TadditorEditor } from '../src';

describe('@tadditor/react', () => {
  it('registers the custom element', () => {
    expect(customElements.get('tadditor-editor')).toBeTruthy();
  });

  it('renders the custom element with mapped attributes', () => {
    const html = renderToStaticMarkup(
      <TadditorEditor
        defaultValue="<p>Hi</p>"
        toolbar="minimal"
        theme="dark"
        name="content"
        ariaLabel="Article body"
      />,
    );

    expect(html).toContain('<tadditor-editor');
    expect(html).toContain('toolbar="minimal"');
    expect(html).toContain('theme="dark"');
    expect(html).toContain('name="content"');
    expect(html).toContain('aria-label="Article body"');
    expect(html).toContain('value="&lt;p&gt;Hi&lt;/p&gt;"');
  });

  it('maps toolbar={false} to none and forwards read-only', () => {
    const html = renderToStaticMarkup(<TadditorEditor toolbar={false} readOnly />);

    expect(html).toContain('toolbar="none"');
    expect(html).toContain('readonly');
  });

  it('disables source mode through the attribute', () => {
    const html = renderToStaticMarkup(<TadditorEditor sourceMode={false} />);

    expect(html).toContain('source-mode="false"');
  });

  it('enables the source split preview through the attribute', () => {
    const html = renderToStaticMarkup(<TadditorEditor sourcePreview />);

    expect(html).toContain('source-preview="true"');
  });
});
