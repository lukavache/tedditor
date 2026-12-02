import {
  createEditor,
  type FileItem,
  type FileManagerAdapter,
  readFileAsDataUrl,
  type SpacingValue,
} from 'tedditor';
import { initTheme } from './theme';

initTheme();

const sectionLinks = document.querySelectorAll<HTMLAnchorElement>('.site-nav .nav-link[href^="#"]');

function updateCurrentSection(): void {
  const currentSection = window.location.hash === '#features' ? '#features' : '#playground';

  for (const link of sectionLinks) {
    if (link.hash === currentSection) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

updateCurrentSection();
window.addEventListener('hashchange', updateCurrentSection);

const output = document.querySelector<HTMLElement>('#output');
const uploadStatus = document.querySelector<HTMLElement>('#upload-status');
if (!output) throw new Error('Playground output element is missing.');

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Pretends to upload to a server: reports progress, then stores the image as a data URL so the
// demo works offline. Swap this for `createUploadAdapter({ endpoint: '/api/uploads' })`.
const mockFileManager: FileManagerAdapter = {
  async upload(file, { onProgress } = {}) {
    const total = file.size || 1;

    for (const percent of [20, 55, 85, 100]) {
      await delay(120);
      onProgress?.({ loaded: Math.round((total * percent) / 100), total, percent });
    }

    return {
      id: typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : file.name,
      name: file.name,
      url: await readFileAsDataUrl(file),
      mime: file.type,
      size: file.size,
    };
  },
};

const editor = createEditor({
  target: '#editor',
  content: `
    <h1>Tedditor</h1>
    <p>An open-source, framework-agnostic editor for <strong>CMS and admin panels</strong>.</p>
    <p>Try <em>formatting</em>, <a href="https://example.com">links</a>, headings, lists, quotes, images and undo/redo, then inspect the HTML output below.</p>
    <p data-td-align="center"><span data-td-color="blue">Centered, colored text</span> with <span data-td-highlight="yellow">a highlight</span> and H<sub>2</sub>O / E = mc<sup>2</sup>.</p>
    <h2 data-td-spacing="lg">Task list and tables</h2>
    <ul data-td-task-list="true">
      <li data-td-checked="true"><p>Link dialog</p></li>
      <li data-td-checked="false"><p>Task lists</p></li>
      <li data-td-checked="false"><p>Alignment, color and highlight</p></li>
    </ul>
    <table>
      <tbody>
        <tr>
          <th><p>Capability</p></th>
          <th><p>Status</p></th>
        </tr>
        <tr>
          <td><p>Tables</p></td>
          <td><p>Working</p></td>
        </tr>
        <tr>
          <td><p>Spacing tokens</p></td>
          <td><p>Working</p></td>
        </tr>
        <tr>
          <td><p>Images + file manager</p></td>
          <td><p>Working</p></td>
        </tr>
      </tbody>
    </table>
    <p data-td-spacing="sm">Use the image button or drop an image into the editor. Hover an image to drag a corner and resize it, or drag the image itself to move it.</p>
  `,
  toolbar: 'full',
  placeholder: 'Start writing…',
  ariaLabel: 'Tedditor playground editor',
  autofocus: true,
  sourcePreview: true,
  fileManager: mockFileManager,
  onChange: ({ html }) => {
    output.textContent = html;
    syncSpacingSelect();
  },
});

output.textContent = editor.getHTML();

function setUploadStatus(text: string) {
  if (uploadStatus) uploadStatus.textContent = text;
}

editor.root.addEventListener('tedditor:upload-start', (event) => {
  const { file } = (event as CustomEvent<{ file: File }>).detail;
  setUploadStatus(`Uploading ${file.name}…`);
});

editor.root.addEventListener('tedditor:upload-progress', (event) => {
  const { file, percent } = (event as CustomEvent<{ file: File; percent: number | null }>).detail;
  setUploadStatus(`Uploading ${file.name} — ${percent ?? '…'}%`);
});

editor.root.addEventListener('tedditor:upload-success', (event) => {
  const { file } = (event as CustomEvent<{ file: File }>).detail;
  setUploadStatus(`Uploaded ${file.name}`);
});

editor.root.addEventListener('tedditor:upload-error', (event) => {
  const { error } = (event as CustomEvent<{ error: unknown }>).detail;
  setUploadStatus(`Upload failed: ${error instanceof Error ? error.message : 'unknown error'}`);
});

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

const SAMPLE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAYAAADSm7GJAAAA0klEQVR4nO3RMQ0AIADAMMygDPmIABkko0f/JRtz7UPXeB2AwRiMwZ8yOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gLpahuFZii7nLAAAAAElFTkSuQmCC';

const sampleFiles: FileItem[] = [
  {
    id: 'sample-cat',
    name: 'cat.png',
    url: SAMPLE_PNG,
    mime: 'image/png',
    width: 120,
    height: 80,
    alt: 'Sample cat',
  },
  {
    id: 'sample-pixel',
    name: 'pixel.png',
    url: SAMPLE_PNG,
    mime: 'image/png',
    width: 120,
    height: 80,
    alt: 'Sample pixel',
  },
];

// Demonstrates the built-in media browser, backed by list() and upload().
const browseFileManager: FileManagerAdapter = {
  async list({ query }) {
    const needle = (query ?? '').trim().toLowerCase();
    return sampleFiles.filter((item) => item.name.toLowerCase().includes(needle));
  },
  upload: mockFileManager.upload,
};

document.querySelector<HTMLButtonElement>('#browse-media')?.addEventListener('click', () => {
  editor.setFileManager(browseFileManager);
  void editor.pickImage();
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

const copyButton = document.querySelector<HTMLButtonElement>('#copy-output');

copyButton?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(editor.getHTML());
    copyButton.dataset.state = 'copied';
    copyButton.textContent = 'Copied!';
    window.setTimeout(() => {
      delete copyButton.dataset.state;
      copyButton.textContent = 'Copy HTML';
    }, 1600);
  } catch {
    copyButton.textContent = 'Copy failed';
  }
});
