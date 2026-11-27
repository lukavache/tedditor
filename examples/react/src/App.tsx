import type { Edit2Config } from '@edit2/dom';
import type { FileManagerAdapter } from '@edit2/file-manager';
import { readFileAsDataUrl } from '@edit2/file-manager';
import { Edit2Editor, type Edit2EditorHandle } from '@edit2/react';
import { useMemo, useRef, useState } from 'react';

const initialHtml = `
  <h1>Launch notes</h1>
  <p>Edit2 keeps the HTML clean while giving editors the controls they expect. Try the toolbar, insert a table, or upload an image.</p>
  <p><span data-e2-highlight="yellow">Custom colors</span> and <span data-e2-color="blue">named palette tokens</span> both round-trip through the document.</p>
  <ul data-e2-task-list="true">
    <li data-e2-checked="true"><p>React wrapper</p></li>
    <li data-e2-checked="true"><p>StrictMode-safe mounting</p></li>
    <li data-e2-checked="false"><p>Ship the article</p></li>
  </ul>
`;

// Stand-in for a real upload endpoint. It reports progress and returns a data URL so the example
// runs without a backend.
const fileManager: FileManagerAdapter = {
  async upload(file, { onProgress } = {}) {
    const total = file.size || 1;
    for (const percent of [25, 60, 100]) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      onProgress?.({ loaded: Math.round((total * percent) / 100), total, percent });
    }

    return {
      id: crypto.randomUUID(),
      name: file.name,
      url: await readFileAsDataUrl(file),
      mime: file.type,
      size: file.size,
    };
  },
};

export function App() {
  const editorRef = useRef<Edit2EditorHandle>(null);
  const [html, setHtml] = useState(initialHtml);
  const [title, setTitle] = useState('Launch notes');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [readOnly, setReadOnly] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const config = useMemo<Partial<Edit2Config>>(
    () => ({
      sourcePreview: true,
      theme,
    }),
    [theme],
  );

  function save(): void {
    setSaved(new Date().toLocaleTimeString());
  }

  return (
    <main className="page">
      <header className="hero">
        <p className="eyebrow">Edit2 · React</p>
        <h1>Article editor</h1>
        <p className="lede">
          A controlled <code>@edit2/react</code> editor inside a typical CMS form, including
          StrictMode, a custom upload adapter and live HTML output.
        </p>
      </header>

      <section className="card">
        <div className="row">
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>

          <div className="controls">
            <button type="button" onClick={() => setReadOnly((value) => !value)}>
              {readOnly ? 'Enable editing' : 'Read only'}
            </button>
            <button type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? 'Dark theme' : 'Light theme'}
            </button>
            <button type="button" className="primary" onClick={save}>
              Save article
            </button>
          </div>
        </div>

        <Edit2Editor
          ref={editorRef}
          value={html}
          config={config}
          readOnly={readOnly}
          fileManager={fileManager}
          toolbar="full"
          ariaLabel="Article body"
          placeholder="Write the article…"
          onChange={setHtml}
        />

        {saved && <p className="status">Saved at {saved}</p>}
      </section>

      <section className="card">
        <div className="row">
          <h2>HTML output</h2>
          <span className="badge">{html.length.toLocaleString()} chars</span>
        </div>
        <pre className="output">{html}</pre>
      </section>
    </main>
  );
}
