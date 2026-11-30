import { TextSelection } from 'prosemirror-state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineTadditorElement, type TadditorEditorElement } from '../src';

let counter = 0;

function createElement(tag: string): TadditorEditorElement {
  return document.createElement(tag) as TadditorEditorElement;
}

function defineTag(): string {
  counter += 1;
  const tag = `tadditor-test-${counter}`;
  defineTadditorElement(tag);
  return tag;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('tadditor-editor element', () => {
  it('mounts an editor from its light DOM and exposes the value', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.innerHTML = '<p>Hello</p>';
    document.body.append(element);

    expect(element.getEditor()).not.toBeNull();
    expect(element.querySelector('.td-prosemirror')).not.toBeNull();
    expect(element.value).toBe('<p>Hello</p>');
  });

  it('uses the value attribute as initial content', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.setAttribute('value', '<h2>From attribute</h2>');
    document.body.append(element);

    expect(element.querySelector('h2')?.textContent).toBe('From attribute');
  });

  it('updates the editor when the value property changes', () => {
    const tag = defineTag();
    const element = createElement(tag);
    document.body.append(element);

    element.value = '<h2>Updated</h2>';

    expect(element.querySelector('h2')?.textContent).toBe('Updated');
    expect(element.value).toBe('<h2>Updated</h2>');
  });

  it('dispatches tadditor:change with the serialized HTML', () => {
    const tag = defineTag();
    const element = createElement(tag);
    const events: CustomEvent<{ html: string }>[] = [];
    element.addEventListener('tadditor:change', (event) => {
      events.push(event as CustomEvent<{ html: string }>);
    });
    document.body.append(element);

    element.getEditor()?.setHTML('<p>Next</p>');

    expect(events).toHaveLength(1);
    expect(events[0]?.detail.html).toBe('<p>Next</p>');
    expect(events[0]?.bubbles).toBe(true);
  });

  it('dispatches tadditor:ready with the editor', async () => {
    const tag = defineTag();
    const element = createElement(tag);
    const ready: unknown[] = [];
    element.addEventListener('tadditor:ready', (event) => {
      ready.push((event as CustomEvent<{ editor: unknown }>).detail.editor);
    });
    document.body.append(element);

    await vi.waitFor(() => expect(ready).toHaveLength(1));
    expect(ready[0]).toBe(element.getEditor());
  });

  it('honours the read-only attribute', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.setAttribute('readonly', '');
    document.body.append(element);

    expect(element.getEditor()?.view.editable).toBe(false);

    element.removeAttribute('readonly');
    expect(element.getEditor()?.view.editable).toBe(true);
  });

  it('keeps content when appearance attributes change', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.innerHTML = '<p>Keep me</p>';
    document.body.append(element);

    element.setAttribute('theme', 'dark');
    element.setAttribute('placeholder', 'Type here');

    expect(element.value).toBe('<p>Keep me</p>');
    expect(element.querySelector('.td-editor')?.getAttribute('data-theme')).toBe('dark');
  });

  it('restores initial content on form reset', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.innerHTML = '<p>Original</p>';
    document.body.append(element);

    element.value = '<p>Changed</p>';
    element.formResetCallback();

    expect(element.value).toBe('<p>Original</p>');
  });

  it('exposes the required state', () => {
    const tag = defineTag();
    const element = createElement(tag);
    document.body.append(element);

    expect(element.required).toBe(false);
    element.required = true;
    expect(element.required).toBe(true);

    element.required = false;
    expect(element.hasAttribute('required')).toBe(false);
  });

  it('applies a config object without losing content', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.innerHTML = '<p>Config</p>';
    element.config = { theme: 'dark', toolbar: 'minimal' };
    document.body.append(element);

    expect(element.querySelector('.td-editor')?.getAttribute('data-theme')).toBe('dark');
    expect(element.value).toBe('<p>Config</p>');
  });

  it('applies a JSON config attribute', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.setAttribute('config', '{"theme":"dark"}');
    document.body.append(element);

    expect(element.querySelector('.td-editor')?.getAttribute('data-theme')).toBe('dark');
  });

  it('exposes the disabled state through readOnly', () => {
    const tag = defineTag();
    const element = createElement(tag);
    document.body.append(element);

    element.disabled = true;
    expect(element.readOnly).toBe(true);
    expect(element.getEditor()?.view.editable).toBe(false);
  });

  it('re-emits selection changes', () => {
    const tag = defineTag();
    const element = createElement(tag);
    element.innerHTML = '<p>Select me</p>';
    const selections: unknown[] = [];
    element.addEventListener('tadditor:selection', (event) => {
      selections.push((event as CustomEvent).detail);
    });
    document.body.append(element);

    const editor = element.getEditor();
    if (!editor) throw new Error('Editor did not mount.');
    const { state } = editor.view;
    editor.view.dispatch(
      state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1)),
    );

    expect(selections).toHaveLength(1);
    expect(selections[0]).toMatchObject({ from: 1, empty: false });
  });

  it('forwards a file manager to the mounted editor', async () => {
    const tag = defineTag();
    const element = createElement(tag);
    document.body.append(element);

    const upload = vi.fn(async (file: File) => ({
      id: 'file-1',
      name: file.name,
      url: 'https://cdn.example.test/from-element.png',
      mime: file.type,
    }));

    element.setFileManager({ upload });
    void element
      .getEditor()
      ?.insertImageFile(new File([new Uint8Array([1])], 'photo.png', { type: 'image/png' }));

    await vi.waitFor(() =>
      expect(element.getEditor()?.getHTML()).toContain('https://cdn.example.test/from-element.png'),
    );
    expect(upload).toHaveBeenCalledOnce();
  });
});
