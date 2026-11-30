import type { TadditorConfig } from '@tadditor/dom';
import type { FileManagerAdapter } from '@tadditor/file-manager';
import { readFileAsDataUrl } from '@tadditor/file-manager';
import { TadditorEditor, type TadditorEditorHandle } from '@tadditor/react';
import { useMemo, useRef, useState } from 'react';

const initialHtml = `
  <h1>Launch notes</h1>
  <p>Tadditor keeps the HTML clean while giving editors the controls they expect. Try the toolbar, insert a table, or upload an image.</p>
  <p><span data-td-highlight="yellow">Custom colors</span> and <span data-td-color="blue">named palette tokens</span> both round-trip through the document.</p>
  <ul data-td-task-list="true">
    <li data-td-checked="true"><p>React wrapper</p></li>
    <li data-td-checked="true"><p>StrictMode-safe mounting</p></li>
    <li data-td-checked="false"><p>Ship the article</p></li>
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
  const editorRef = useRef<TadditorEditorHandle>(null);
  const [html, setHtml] = useState(initialHtml);
  const [title, setTitle] = useState('Launch notes');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [readOnly, setReadOnly] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const config = useMemo<Partial<TadditorConfig>>(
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
        <p className="eyebrow">Tadditor · React</p>
        <h1>Article editor</h1>
        <p className="lede">
          A controlled <code>@tadditor/react</code> editor inside a typical CMS form, including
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

        <TadditorEditor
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
