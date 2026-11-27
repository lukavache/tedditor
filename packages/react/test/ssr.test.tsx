// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Edit2Editor } from '../src';

describe('@edit2/react SSR', () => {
  it('imports and renders without a DOM', () => {
    const html = renderToStaticMarkup(
      <Edit2Editor
        defaultValue="<p>Server</p>"
        toolbar="minimal"
        sourcePreview
        ariaLabel="Server body"
      />,
    );

    expect(html).toContain('<edit2-editor');
    expect(html).toContain('value="&lt;p&gt;Server&lt;/p&gt;"');
    expect(html).toContain('source-preview="true"');
    expect(html).toContain('aria-label="Server body"');
  });
});
