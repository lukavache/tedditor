import type { TadditorConfig, TadditorEditor } from '@tadditor/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** Common mount options accepted by every wrapper conformance adapter. */
export interface ConformanceMountOptions {
  html?: string;
  readOnly?: boolean;
  config?: Partial<TadditorConfig>;
  ariaLabel?: string;
  onChange?: (html: string) => void;
  onReady?: (editor: TadditorEditor) => void;
}

export interface ConformanceHandle {
  /** Container the wrapper renders into. */
  root: HTMLElement;
  /** The underlying `<tadditor-editor>` host. */
  element: HTMLElement & {
    value: string;
    getEditor(): TadditorEditor | null;
  };
  setValue(html: string): Promise<void> | void;
  setReadOnly(readOnly: boolean): Promise<void> | void;
  unmount(): Promise<void> | void;
}

export interface ConformanceAdapter {
  name: string;
  mount(options: ConformanceMountOptions): Promise<ConformanceHandle> | ConformanceHandle;
}

async function waitForEditor(element: HTMLElement): Promise<void> {
  await vi.waitFor(() => expect(element.querySelector('.td-prosemirror')).not.toBeNull());
}

/**
 * Runs the same wrapper contract against the custom element, React, Vue and Angular adapters.
 * Framework-specific tests can mount the adapter however they like; the assertions stay shared.
 */
export function runWrapperConformanceSuite(adapter: ConformanceAdapter): void {
  const open: ConformanceHandle[] = [];

  afterEach(async () => {
    for (const handle of open.splice(0)) await handle.unmount();
    document.body.replaceChildren();
  });

  describe(`wrapper conformance: ${adapter.name}`, () => {
    async function mount(options: ConformanceMountOptions = {}): Promise<ConformanceHandle> {
      const handle = await adapter.mount(options);
      open.push(handle);
      return handle;
    }

    it('mounts the same document, config and aria label', async () => {
      const handle = await mount({
        html: '<p>Hello conformance</p>',
        config: { theme: 'dark', toolbar: 'minimal' },
        ariaLabel: 'Conformance editor',
      });

      await waitForEditor(handle.element);

      expect(handle.element.value).toBe('<p>Hello conformance</p>');
      expect(handle.element.getAttribute('aria-label')).toBe('Conformance editor');
      expect(handle.element.querySelector('.td-editor')?.getAttribute('data-theme')).toBe('dark');
    });

    it('updates the document through the wrapper', async () => {
      const handle = await mount({ html: '<p>First</p>' });
      await waitForEditor(handle.element);

      await handle.setValue('<p>Second</p>');

      await vi.waitFor(() => expect(handle.element.value).toBe('<p>Second</p>'));
      expect(handle.element.textContent).toContain('Second');
    });

    it('forwards tadditor:change through the wrapper API', async () => {
      const onChange = vi.fn();
      const handle = await mount({ html: '<p>Before</p>', onChange });
      await waitForEditor(handle.element);

      handle.element.dispatchEvent(
        new CustomEvent('tadditor:change', {
          detail: { html: '<p>After</p>', json: {} },
          bubbles: true,
          composed: true,
        }),
      );

      await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith('<p>After</p>'));
    });

    it('applies read-only mode from the wrapper', async () => {
      const handle = await mount({ html: '<p>Read only</p>', readOnly: true });
      await waitForEditor(handle.element);

      expect(handle.element.getEditor()?.isReadOnly).toBe(true);

      await handle.setReadOnly(false);
      await vi.waitFor(() => expect(handle.element.getEditor()?.isReadOnly).toBe(false));
    });

    it('destroys the editor on unmount', async () => {
      const handle = await mount({ html: '<p>Disposable</p>' });
      await waitForEditor(handle.element);

      await handle.unmount();
      open.splice(open.indexOf(handle), 1);

      expect(handle.root.querySelector('.td-prosemirror')).toBeNull();
      expect(handle.element.querySelector('.td-prosemirror')).toBeNull();
    });
  });
}
