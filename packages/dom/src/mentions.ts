import { isSafeUrl, schema } from '@tedditor/core';
import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { TedditorDomPlugin } from './config';
import type { TedditorEditor } from './editor';

/** A suggestion shown by the mentions plugin. */
export interface MentionItem {
  id: string;
  label: string;
  description?: string;
  /** Links the inserted mention when the URL is supported. */
  href?: string;
  /** Inserted text. Defaults to `@label`. */
  insert?: string;
}

export interface MentionsOptions {
  /** Resolves suggestions for the text after the trigger. May be async. */
  items(query: string): MentionItem[] | Promise<MentionItem[]>;
  /** Trigger character. Defaults to `@`. */
  trigger?: string;
  /** Characters required after the trigger before querying. Defaults to 0. */
  minChars?: number;
  /** Maximum suggestions shown. Defaults to 8. */
  maxResults?: number;
}

interface Trigger {
  from: number;
  to: number;
  query: string;
}

function findTrigger(
  state: import('prosemirror-state').EditorState,
  character: string,
): Trigger | null {
  const { selection } = state;
  if (!(selection instanceof TextSelection) || !selection.empty) return null;

  const { $from } = selection;
  if ($from.parent.type.name === 'code_block') return null;

  const escaped = character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
  const match = new RegExp(`(?:^|\\s)${escaped}([^\\s${escaped}]*)$`).exec(before);
  if (!match) return null;

  const query = match[1] ?? '';
  return { from: selection.from - query.length - 1, to: selection.from, query };
}

function coordsAt(view: EditorView, position: number): { left: number; bottom: number } | null {
  try {
    const rect = view.coordsAtPos(position);
    return { left: rect.left, bottom: rect.bottom };
  } catch {
    return null;
  }
}

class MentionsView {
  private readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly triggerChar: string;
  private results: MentionItem[] = [];
  private active = 0;
  private trigger: Trigger | null = null;
  private request = 0;
  private visible = false;

  constructor(
    private readonly view: EditorView,
    private readonly options: MentionsOptions & { editor: TedditorEditor },
  ) {
    this.triggerChar = options.trigger ?? '@';
    this.element = document.createElement('div');
    this.element.className = 'td-mention-menu';
    this.element.setAttribute('role', 'listbox');
    this.element.setAttribute('aria-label', options.editor.t('mentions.ariaLabel'));
    this.element.hidden = true;

    this.list = document.createElement('div');
    this.list.className = 'td-mention-menu__list';
    this.element.append(this.list);

    this.element.addEventListener('mousedown', (event) => event.preventDefault());
    this.element.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-mention]');
      if (!button) return;

      const item = this.results.find((candidate) => candidate.id === button.dataset.mention);
      if (item) this.accept(item);
    });

    options.editor.root.append(this.element);
    this.update();
  }

  update(): void {
    const editor = this.options.editor;
    if (editor.isReadOnly || editor.isSourceMode) {
      this.hide();
      return;
    }

    const trigger = findTrigger(this.view.state, this.triggerChar);
    if (!trigger || trigger.query.length < (this.options.minChars ?? 0)) {
      this.hide();
      return;
    }

    this.trigger = trigger;
    this.load(trigger.query);
  }

  destroy(): void {
    this.element.remove();
  }

  handleKey(event: KeyboardEvent): boolean {
    if (!this.visible) return false;

    if (event.key === 'Escape') {
      this.hide();
      return true;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (this.results.length === 0) return true;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active = (this.active + step + this.results.length) % this.results.length;
      this.render();
      return true;
    }

    if (event.key === 'Enter') {
      const item = this.results[this.active];
      if (item) this.accept(item);
      return this.results.length > 0;
    }

    return false;
  }

  private load(query: string): void {
    const request = ++this.request;
    const max = this.options.maxResults ?? 8;

    const resolve = (items: MentionItem[]) => {
      if (request !== this.request) return;
      this.results = items.slice(0, max);
      this.active = 0;
      this.render();
      this.show();
    };

    try {
      const result = this.options.items(query);
      if (result instanceof Promise) {
        this.renderLoading();
        this.show();
        void result.then(resolve).catch(() => {
          if (request !== this.request) return;
          this.results = [];
          this.render();
        });
      } else {
        resolve(result);
      }
    } catch {
      this.results = [];
      this.render();
      this.show();
    }
  }

  private accept(item: MentionItem): void {
    const trigger = findTrigger(this.view.state, this.triggerChar) ?? this.trigger;
    this.hide();
    if (!trigger) return;

    const text = item.insert ?? `${this.triggerChar}${item.label}`;
    const transaction = this.view.state.tr.delete(trigger.from, trigger.to);
    transaction.insertText(text, trigger.from);

    if (typeof item.href === 'string' && isSafeUrl(item.href) && schema.marks.link) {
      transaction.addMark(
        trigger.from,
        trigger.from + text.length,
        schema.marks.link.create({ href: item.href, target: '_blank', rel: 'noopener noreferrer' }),
      );
    }

    this.view.dispatch(transaction.scrollIntoView());
    this.options.editor.focus();
  }

  private show(): void {
    this.visible = true;
    this.element.hidden = false;
    this.element.setAttribute('aria-busy', 'false');
    this.position();
  }

  private hide(): void {
    this.visible = false;
    this.element.hidden = true;
  }

  private renderLoading(): void {
    this.results = [];
    this.element.setAttribute('aria-busy', 'true');
    this.list.replaceChildren();
    const loading = document.createElement('p');
    loading.className = 'td-mention-menu__empty';
    loading.textContent = this.options.editor.t('mentions.loading');
    this.list.append(loading);
  }

  private render(): void {
    this.list.replaceChildren();

    if (this.results.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'td-mention-menu__empty';
      empty.textContent = this.options.editor.t('mentions.empty');
      this.list.append(empty);
      this.element.removeAttribute('aria-activedescendant');
      return;
    }

    this.results.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = `td-mention-option-${index}`;
      button.className = 'td-mention-menu__item';
      button.dataset.mention = item.id;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(index === this.active));
      button.tabIndex = -1;

      const label = document.createElement('span');
      label.className = 'td-mention-menu__label';
      label.textContent = item.label;
      button.append(label);

      if (item.description) {
        const description = document.createElement('span');
        description.className = 'td-mention-menu__description';
        description.textContent = item.description;
        button.append(description);
      }

      this.list.append(button);
    });

    this.element.setAttribute('aria-activedescendant', `td-mention-option-${this.active}`);
    this.list.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({
      block: 'nearest',
    });
  }

  private position(): void {
    const trigger = this.trigger;
    if (!trigger) return;

    const coords = coordsAt(this.view, trigger.to);
    if (!coords) return;

    const root = this.options.editor.root.getBoundingClientRect();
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
 * Reference plugin: `@`-triggered mention suggestions with sync or async providers. Mentions are
 * inserted as plain text (optionally linked), so they stay inside the stable HTML contract.
 */
export function mentions(options: MentionsOptions): TedditorDomPlugin<MentionsOptions> {
  if (typeof options?.items !== 'function') {
    throw new TypeError('Tedditor: mentions() needs an items function.');
  }

  let instance: MentionsView | null = null;
  let view: EditorView | null = null;
  let editor: TedditorEditor | null = null;

  const ensure = (): MentionsView | null => {
    if (instance || !view || !editor) return instance;
    instance = new MentionsView(view, { ...options, editor });
    return instance;
  };

  return {
    name: 'mentions',
    options,
    plugins: [
      new Plugin({
        props: {
          handleKeyDown(_view, event) {
            return instance?.handleKey(event) ?? false;
          },
        },
        view: (editorView) => {
          view = editorView;

          return {
            update: () => instance?.update(),
            destroy: () => {
              instance?.destroy();
              instance = null;
              view = null;
            },
          };
        },
      }),
    ],
    setup(context) {
      editor = context.editor;
      ensure();

      return () => {
        instance?.destroy();
        instance = null;
        editor = null;
        view = null;
      };
    },
  };
}
