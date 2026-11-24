import { createEditor } from 'edit2';
import 'edit2/style.css';
import './demo.css';

const output = document.querySelector<HTMLElement>('#output');
if (!output) throw new Error('Playground output element is missing.');

const editor = createEditor({
  target: '#editor',
  content: `
    <h1>Edit2</h1>
    <p>An open-source, framework-agnostic editor for <strong>CMS and admin panels</strong>.</p>
    <p>Try <em>formatting</em>, headings, lists, quotes, undo/redo, and inspect the HTML output below.</p>
  `,
  toolbar: 'full',
  placeholder: 'Start writing…',
  autofocus: true,
  onChange: ({ html }) => {
    output.textContent = html;
  },
});

output.textContent = editor.getHTML();

document.querySelector<HTMLButtonElement>('#set-content')?.addEventListener('click', () => {
  editor.setHTML(
    '<h2>Updated from the host app</h2><p>This content was set with <code>editor.setHTML()</code>.</p>',
  );
});

document
  .querySelector<HTMLButtonElement>('#toggle-readonly')
  ?.addEventListener('click', (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const next = button.dataset.readonly !== 'true';

    button.dataset.readonly = String(next);
    button.textContent = next ? 'Enable editing' : 'Enable read-only';
    editor.setReadOnly(next);
  });
