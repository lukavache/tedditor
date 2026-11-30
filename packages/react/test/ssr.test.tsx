// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TadditorEditor } from '../src';

describe('@tadditor/react SSR', () => {
  it('imports and renders without a DOM', () => {
    const html = renderToStaticMarkup(
      <TadditorEditor
        defaultValue="<p>Server</p>"
        toolbar="minimal"
        sourcePreview
        ariaLabel="Server body"
      />,
    );

    expect(html).toContain('<tadditor-editor');
    expect(html).toContain('value="&lt;p&gt;Server&lt;/p&gt;"');
    expect(html).toContain('source-preview="true"');
    expect(html).toContain('aria-label="Server body"');
  });
});
