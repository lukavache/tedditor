// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TedditorEditor } from '../src';

describe('@tedditor/react SSR', () => {
  it('imports and renders without a DOM', () => {
    const html = renderToStaticMarkup(
      <TedditorEditor
        defaultValue="<p>Server</p>"
        toolbar="minimal"
        sourcePreview
        ariaLabel="Server body"
      />,
    );

    expect(html).toContain('<tedditor-editor');
    expect(html).toContain('value="&lt;p&gt;Server&lt;/p&gt;"');
    expect(html).toContain('source-preview="true"');
    expect(html).toContain('aria-label="Server body"');
  });
});
