import { createEditor, type TedditorEditor } from 'tedditor';
import 'tedditor/style.css';

const target = document.querySelector<HTMLElement>('#editor');
if (!target) throw new Error('Benchmark target is missing.');
const mount: HTMLElement = target;

let editor: TedditorEditor | null = null;

function contentFor(blocks: number): string {
  return Array.from(
    { length: blocks },
    (_, index) =>
      `<p>Paragraph ${index + 1}. Editors should stay responsive while authors paste and edit ` +
      'long documents. <strong>Bold</strong>, <em>italic</em> and ' +
      '<a href="https://example.com">links</a> are common.</p>',
  ).join('');
}

function create(blocks = 5000): void {
  destroy();
  editor = createEditor({
    target: mount,
    content: contentFor(blocks),
    toolbar: 'full',
    ariaLabel: 'Benchmark editor',
    autofocus: false,
  });
}

function destroy(): void {
  editor?.destroy();
  editor = null;
  mount.replaceChildren();
}

/**
 * Inserts one character at the end of the document and waits for the next animation frame.
 * The result is the synchronous transaction + DOM patch + one frame, not OS key delivery.
 */
async function type(count = 80): Promise<number[]> {
  if (!editor) throw new Error('Create the editor before typing.');

  const { view } = editor;
  const samples: number[] = [];

  for (let index = 0; index < count; index += 1) {
    const start = performance.now();
    view.dispatch(view.state.tr.insertText('a', view.state.doc.content.size - 1));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    samples.push(performance.now() - start);
  }

  return samples;
}

interface BenchApi {
  create(blocks?: number): void;
  destroy(): void;
  type(count?: number): Promise<number[]>;
}

declare global {
  interface Window {
    __tedditorBench?: BenchApi;
  }
}

window.__tedditorBench = { create, destroy, type };

create(500);
