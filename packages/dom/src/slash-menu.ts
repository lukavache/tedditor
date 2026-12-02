import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { TedditorEditor } from './editor';

/** A command shown in the slash menu. Plugins can contribute more with `slashMenu`. */
export interface SlashMenuItem {
  /** Stable identifier, also used for keyboard selection. */
  name: string;
  title: string;
  /** Short hint shown under the title. */
  description?: string;
  /** Extra search terms. */
  keywords?: string[];
  /** Section label, e.g. "Blocks" or "Insert". */
  group?: string;
  run(editor: TedditorEditor): void;
}

export interface SlashMenuOptions {
  root: HTMLElement;
  editor: TedditorEditor;
  items: readonly SlashMenuItem[];
  isEnabled(): boolean;
}

interface Trigger {
  from: number;
  to: number;
  query: string;
}

const TRIGGER = /(?:^|\s)\/([^\s/]*)$/;

/** Finds a `/query` token immediately before the caret, at the start of a block. */
export function findSlashTrigger(state: import('prosemirror-state').EditorState): Trigger | null {
  const { selection } = state;
  if (!(selection instanceof TextSelection) || !selection.empty) return null;

  const { $from } = selection;
  if ($from.parent.type.name === 'code_block') return null;

  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
  const match = TRIGGER.exec(before);
  if (!match) return null;

  const query = match[1] ?? '';
  return { from: selection.from - query.length - 1, to: selection.from, query };
}

function matches(item: SlashMenuItem, query: string): boolean {
  if (!query) return true;

  const haystack = [item.title, item.name, ...(item.keywords ?? [])].join(' ').toLowerCase();
  return haystack.includes(query.toLowerCase());
}

function coordsAt(view: EditorView, position: number): { left: number; bottom: number } | null {
  try {
    const rect = view.coordsAtPos(position);
    return { left: rect.left, bottom: rect.bottom };
  } catch {
    return null;
  }
}

class SlashMenuView {
  private readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private visible = false;
  private query = '';
  private filtered: SlashMenuItem[] = [];
  private active = 0;
  private trigger: Trigger | null = null;

  constructor(
    private readonly view: EditorView,
    private readonly options: SlashMenuOptions,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'td-slash-menu';
    this.element.setAttribute('role', 'listbox');
    this.element.setAttribute('aria-label', options.editor.t('slash.ariaLabel'));
    this.element.hidden = true;

    this.list = document.createElement('div');
    this.list.className = 'td-slash-menu__list';
    this.element.append(this.list);

    this.element.addEventListener('mousedown', (event) => event.preventDefault());
    this.element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-slash]');
      if (!button) return;

      const item = this.filtered.find((candidate) => candidate.name === button.dataset.slash);
      if (item) this.accept(item);
    });

    options.root.append(this.element);
    this.update();
  }

  update(): void {
    if (!this.options.isEnabled()) {
      this.hide();
      return;
    }

    const trigger = findSlashTrigger(this.view.state);

    if (!trigger) {
      this.hide();
      return;
    }

    this.filtered = this.options.items.filter((item) => matches(item, trigger.query));
    if (this.filtered.length === 0) {
      this.hide();
      return;
    }

    if (this.query !== trigger.query) this.active = 0;
    this.query = trigger.query;
    this.trigger = trigger;
    this.visible = true;
    this.element.hidden = false;
    this.render();
    this.position();
  }

  destroy(): void {
    this.element.remove();
  }

  /** Returns true when the key was consumed by the menu. */
  handleKey(event: KeyboardEvent): boolean {
    if (!this.visible) return false;

    if (event.key === 'Escape') {
      this.hide();
      return true;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active = (this.active + step + this.filtered.length) % this.filtered.length;
      this.render();
      return true;
    }

    if (event.key === 'Home' || event.key === 'End') {
      this.active = event.key === 'Home' ? 0 : this.filtered.length - 1;
      this.render();
      return true;
    }

    if (event.key === 'Enter') {
      const item = this.filtered[this.active];
      if (item) this.accept(item);
      return true;
    }

    return false;
  }

  private accept(item: SlashMenuItem): void {
    const trigger = findSlashTrigger(this.view.state) ?? this.trigger;
    this.hide();

    if (trigger) {
      this.view.dispatch(this.view.state.tr.delete(trigger.from, trigger.to));
    }

    item.run(this.options.editor);
  }

  private hide(): void {
    this.visible = false;
    this.element.hidden = true;
  }

  private render(): void {
    const id = 'td-slash-option';
    this.list.replaceChildren();

    this.filtered.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = `${id}-${index}`;
      button.className = 'td-slash-menu__item';
      button.dataset.slash = item.name;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(index === this.active));
      button.tabIndex = -1;

      if (item.group) {
        const group = document.createElement('span');
        group.className = 'td-slash-menu__group';
        group.textContent = item.group;
        button.append(group);
      }

      const title = document.createElement('span');
      title.className = 'td-slash-menu__title';
      title.textContent = item.title;
      button.append(title);

      if (item.description) {
        const description = document.createElement('span');
        description.className = 'td-slash-menu__description';
        description.textContent = item.description;
        button.append(description);
      }

      this.list.append(button);
    });

    this.element.setAttribute('aria-activedescendant', `${id}-${this.active}`);
    this.list.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({
      block: 'nearest',
    });
  }

  private position(): void {
    const trigger = this.trigger;
    if (!trigger) return;

    const coords = coordsAt(this.view, trigger.to);
    if (!coords) return;

    const root = this.options.root.getBoundingClientRect();
    const width = this.element.offsetWidth;
    const height = this.element.offsetHeight;
    const left = Math.max(4, Math.min(coords.left - root.left, root.width - width - 4));
    const below = coords.bottom - root.top + 6;
    const top = below + height > root.height - 4 ? coords.bottom - root.top - height - 24 : below;

    this.element.style.left = `${Math.round(left)}px`;
    this.element.style.top = `${Math.round(Math.max(4, top))}px`;
  }
}

/**
 * A command palette opened by typing `/` at the start of a block. Built-in commands and plugin
 * contributions share the same list; typing filters, Enter runs, Escape dismisses.
 */
export function createSlashMenuPlugin(options: SlashMenuOptions): Plugin {
  let instance: SlashMenuView | null = null;

  return new Plugin({
    props: {
      handleKeyDown(_view, event) {
        return instance?.handleKey(event) ?? false;
      },
    },
    view: (view) => {
      const menu = new SlashMenuView(view, options);
      instance = menu;

      return {
        update: () => menu.update(),
        destroy: () => {
          menu.destroy();
          if (instance === menu) instance = null;
        },
      };
    },
  });
}

/** Built-in slash commands. Plugins append their own via `slashMenu`. */
export function defaultSlashItems(editor: TedditorEditor): SlashMenuItem[] {
  const t = (key: string) => editor.t(key);

  return [
    {
      name: 'paragraph',
      title: t('command.paragraph'),
      keywords: ['text', 'body'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('paragraph'),
    },
    {
      name: 'h1',
      title: t('command.h1'),
      keywords: ['title', 'heading'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('h1'),
    },
    {
      name: 'h2',
      title: t('command.h2'),
      keywords: ['subtitle', 'heading'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('h2'),
    },
    {
      name: 'h3',
      title: t('command.h3'),
      keywords: ['heading'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('h3'),
    },
    {
      name: 'bulletList',
      title: t('command.bulletList'),
      keywords: ['unordered', 'list'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('bulletList'),
    },
    {
      name: 'orderedList',
      title: t('command.orderedList'),
      keywords: ['numbered', 'list'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('orderedList'),
    },
    {
      name: 'taskList',
      title: t('command.taskList'),
      keywords: ['todo', 'checklist'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('taskList'),
    },
    {
      name: 'blockquote',
      title: t('command.blockquote'),
      keywords: ['quote', 'citation'],
      group: t('slash.group.blocks'),
      run: (instance) => instance.run('blockquote'),
    },
    {
      name: 'table',
      title: t('command.table'),
      keywords: ['grid', 'rows', 'columns'],
      group: t('slash.group.insert'),
      run: (instance) => instance.insertTable(),
    },
    {
      name: 'image',
      title: t('command.image'),
      keywords: ['picture', 'photo'],
      group: t('slash.group.insert'),
      run: (instance) => instance.openImageDialog(),
    },
    {
      name: 'link',
      title: t('command.link'),
      keywords: ['url', 'href'],
      group: t('slash.group.insert'),
      run: (instance) => instance.openLinkDialog(),
    },
    {
      name: 'source',
      title: t('command.source'),
      keywords: ['html', 'code'],
      group: t('slash.group.insert'),
      run: (instance) => void instance.toggleSourceMode(),
    },
  ];
}
