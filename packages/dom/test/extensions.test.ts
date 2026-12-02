import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  codeHighlight,
  createEditor,
  emoji,
  findReplace,
  mentions,
  type TedditorEditor,
} from '../src';

let container: HTMLElement;

function mount(config: Partial<Parameters<typeof createEditor>[0]> = {}): TedditorEditor {
  return createEditor({
    target: container,
    content: '<p>Hello</p>',
    ...config,
  });
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('UI slots', () => {
  it('appends plugin items to the bubble, image, table and context menus', () => {
    const run = vi.fn();
    const editor = mount({
      content: '<p>Hello</p><table><tbody><tr><td>Cell</td></tr></tbody></table>',
      plugins: [
        {
          name: 'extra-menu-items',
          bubbleMenu: [{ type: 'button', name: 'shout', title: 'Shout', label: '!', run }],
          imageToolbar: [{ type: 'button', name: 'image-extra', title: 'Image extra', run }],
          tableToolbar: [{ type: 'button', name: 'table-extra', title: 'Table extra', run }],
          tableContextMenu: [{ type: 'button', name: 'context-extra', title: 'Context', run }],
        },
      ],
    });

    for (const selector of [
      '.td-bubble-menu [data-command="shout"]',
      '.td-image-toolbar [data-command="image-extra"]',
      '.td-table-toolbar [data-command="table-extra"]',
      '.td-table-context-menu [data-command="context-extra"]',
    ]) {
      expect(container.querySelector(selector), selector).not.toBeNull();
    }

    container.querySelector<HTMLButtonElement>('[data-command="shout"]')?.click();
    expect(run).toHaveBeenCalledWith(editor);

    editor.destroy();
  });

  it('opens and closes plugin dialogs by name', () => {
    const open = vi.fn();
    const close = vi.fn();
    const editor = mount({
      plugins: [
        {
          name: 'dialog-plugin',
          dialogs: [
            {
              name: 'about',
              create: () => {
                const element = document.createElement('div');
                element.className = 'about-dialog';
                element.hidden = true;
                return { element, open, close };
              },
            },
          ],
        },
      ],
    });

    expect(editor.dialogNames).toEqual(['about']);
    expect(editor.openDialog('missing')).toBe(false);

    expect(editor.openDialog('about')).toBe(true);
    expect(container.querySelector<HTMLElement>('.about-dialog')?.hidden).toBe(false);
    expect(open).toHaveBeenCalled();
    expect(editor.isDialogOpen('about')).toBe(true);

    expect(editor.closeDialog('about')).toBe(true);
    expect(container.querySelector<HTMLElement>('.about-dialog')?.hidden).toBe(true);
    expect(close).toHaveBeenCalled();

    editor.destroy();
  });

  it('validates source header contributions', () => {
    expect(() =>
      mount({
        plugins: [
          {
            name: 'bad-header',
            sourceHeader: [123 as never],
          },
        ],
      }),
    ).toThrow(/sourceHeader entries must be functions/);
  });
});

describe('slash menu', () => {
  it('lists built-in and plugin commands and inserts the selected block', () => {
    const editor = mount({
      content: '<p></p>',
      plugins: [
        {
          name: 'slash-extra',
          slashMenu: [
            {
              name: 'shout',
              title: 'Shout',
              keywords: ['loud'],
              run: (instance) => {
                instance.insertContent('<strong>Hey</strong>');
              },
            },
          ],
        },
      ],
    });

    editor.view.dispatch(editor.state.tr.insertText('/', 1));
    const menu = container.querySelector<HTMLElement>('.td-slash-menu');
    expect(menu?.hidden).toBe(false);

    const item = menu?.querySelector<HTMLButtonElement>('[data-slash="shout"]');
    expect(item).not.toBeNull();

    item?.click();

    expect(editor.getHTML()).toBe('<p><strong>Hey</strong></p>');
    expect(container.querySelector<HTMLElement>('.td-slash-menu')?.hidden).toBe(true);

    editor.destroy();
  });

  it('filters by query and dismisses on Escape', () => {
    const editor = mount({ content: '<p></p>' });

    editor.view.dispatch(editor.state.tr.insertText('/head', 1));
    const items = [...container.querySelectorAll<HTMLElement>('.td-slash-menu [data-slash]')];
    expect(items.map((item) => item.dataset.slash)).toEqual(['h1', 'h2', 'h3']);

    editor.view.dom.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    expect(container.querySelector<HTMLElement>('.td-slash-menu')?.hidden).toBe(true);

    editor.destroy();
  });

  it('respects the slashMenu config option', () => {
    const editor = mount({ content: '<p></p>', slashMenu: false });

    editor.view.dispatch(editor.state.tr.insertText('/', 1));
    expect(container.querySelector<HTMLElement>('.td-slash-menu')?.hidden).toBe(true);

    editor.destroy();
  });

  it('toggles the slash menu at runtime', () => {
    const editor = mount({ content: '<p></p>' });

    editor.view.dispatch(editor.state.tr.insertText('/', 1));
    expect(container.querySelector<HTMLElement>('.td-slash-menu')?.hidden).toBe(false);

    editor.setOptions({ slashMenu: false });
    expect(container.querySelector<HTMLElement>('.td-slash-menu')?.hidden).toBe(true);

    editor.setOptions({ slashMenu: true });
    expect(container.querySelector<HTMLElement>('.td-slash-menu')?.hidden).toBe(false);

    editor.destroy();
  });
});

describe('custom node views', () => {
  it('renders and updates a DOM-first node view', () => {
    const editor = mount({
      content: '<p>First</p>',
      plugins: [
        {
          name: 'paragraph-view',
          nodeViews: {
            paragraph: ({ node }) => {
              const element = document.createElement('p');
              element.className = 'custom-paragraph';
              element.textContent = node.textContent;
              return {
                element,
                update(context) {
                  element.textContent = context.node.textContent;
                },
              };
            },
          },
        },
      ],
    });

    expect(container.querySelector('.custom-paragraph')?.textContent).toBe('First');

    editor.setHTML('<p>Second</p>');
    expect(container.querySelector('.custom-paragraph')?.textContent).toBe('Second');

    editor.destroy();
  });
});

describe('reference plugins', () => {
  it('finds and replaces text', () => {
    const find = findReplace();
    const editor = mount({ content: '<p>alpha beta alpha</p>', plugins: [find] });

    find.setQuery('alpha');
    expect(find.findNext()).toBe(true);
    expect(editor.view.state.doc.textBetween(0, editor.state.doc.content.size, ' ')).toBe(
      'alpha beta alpha',
    );

    find.setReplacement('gamma');
    expect(find.replaceAll()).toBe(2);
    expect(editor.getHTML()).toBe('<p>gamma beta gamma</p>');

    editor.destroy();
  });

  it('inserts an emoji from the picker', () => {
    const editor = mount({ plugins: [emoji()] });

    container.querySelector<HTMLButtonElement>('[data-command="emoji"]')?.click();
    const first = container.querySelector<HTMLButtonElement>('.td-emoji-popover button');
    expect(first?.textContent).toBe('😀');

    first?.click();
    expect(editor.getText()).toContain('😀');

    editor.destroy();
  });

  it('resolves mention suggestions and inserts the chosen name', () => {
    const editor = mount({
      content: '<p></p>',
      plugins: [
        mentions({
          items: (query) =>
            [{ id: 'ada', label: 'Ada Lovelace', description: 'Mathematics' }].filter((item) =>
              item.label.toLowerCase().includes(query.toLowerCase()),
            ),
        }),
      ],
    });

    editor.view.dispatch(editor.state.tr.insertText('@ad', 1));
    const item = container.querySelector<HTMLButtonElement>('[data-mention="ada"]');
    expect(item).not.toBeNull();

    item?.click();
    expect(editor.getText()).toBe('@Ada Lovelace');

    editor.destroy();
  });

  it.each([
    ['https://example.test/ada', true],
    ['data:text/plain,profile', false],
  ])('links a mention only when its URL is supported (%s)', (href, linked) => {
    const editor = mount({
      content: '<p></p>',
      plugins: [mentions({ items: () => [{ id: 'ada', label: 'Ada', href }] })],
    });

    try {
      editor.view.dispatch(editor.state.tr.insertText('@ada', 1));
      container.querySelector<HTMLButtonElement>('[data-mention="ada"]')?.click();

      expect(editor.getText()).toBe('@Ada');
      if (linked) {
        expect(editor.getHTML()).toContain(`href="${href}"`);
      } else {
        expect(editor.getHTML()).toBe('<p>@Ada</p>');
      }
    } finally {
      editor.destroy();
    }
  });

  it('highlights code block tokens', () => {
    const editor = mount({
      content: '<pre><code>const value = 42;</code></pre>',
      plugins: [codeHighlight()],
    });

    expect(container.querySelector('.td-token--keyword')?.textContent).toBe('const');
    expect(container.querySelector('.td-token--number')?.textContent).toBe('42');

    editor.destroy();
  });
});
