import { createEditor, type SpacingValue } from 'edit2';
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
    <h2 data-e2-spacing="lg">Tables and spacing</h2>
    <table>
      <tbody>
        <tr>
          <th><p>Capability</p></th>
          <th><p>Status</p></th>
        </tr>
        <tr>
          <td><p>Tables</p></td>
          <td><p>Spike</p></td>
        </tr>
        <tr>
          <td><p>Spacing tokens</p></td>
          <td><p>Spike</p></td>
        </tr>
      </tbody>
    </table>
    <p data-e2-spacing="sm">Put the cursor in a table to reveal the row and column tools.</p>
  `,
  toolbar: 'full',
  placeholder: 'Start writing…',
  ariaLabel: 'Edit2 playground editor',
  autofocus: true,
  onChange: ({ html }) => {
    output.textContent = html;
    syncSpacingSelect();
  },
});

output.textContent = editor.getHTML();

const spacingSelect = document.querySelector<HTMLSelectElement>('#spacing');

function syncSpacingSelect() {
  if (!spacingSelect) return;
  spacingSelect.value = editor.getSpacing() ?? '';
}

syncSpacingSelect();

spacingSelect?.addEventListener('change', () => {
  const value = spacingSelect.value;
  editor.setSpacing(value ? (value as SpacingValue) : null);
});

document.querySelector<HTMLButtonElement>('#insert-table')?.addEventListener('click', () => {
  editor.insertTable({ rows: 3, cols: 3 });
});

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
