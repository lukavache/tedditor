import { definePlugin, type PluginSetupContext } from '@tedditor/core';
import { type Command, Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { TedditorDomPlugin } from './config';
import type { TedditorEditor } from './editor';
import { restoreFocus, trapTabKey } from './focus';

export interface FindReplaceOptions {
  /** Start with this query. Defaults to the current selection text. */
  initialQuery?: string;
}

/** Imperative surface attached to the find/replace plugin. */
export interface FindReplaceApi {
  setQuery(query: string): void;
  getQuery(): string;
  setReplacement(text: string): void;
  findNext(): boolean;
  findPrevious(): boolean;
  replace(): boolean;
  replaceAll(): number;
  open(): void;
  close(): void;
}

export type FindReplacePlugin = TedditorDomPlugin<FindReplaceOptions> & FindReplaceApi;

interface Match {
  from: number;
  to: number;
}

const KEY = new PluginKey<{ query: string }>('tedditor-find');

function matches(state: import('prosemirror-state').EditorState, query: string): Match[] {
  if (!query) return [];

  const needle = query.toLowerCase();
  const found: Match[] = [];

  state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;

    const haystack = node.text.toLowerCase();
    let index = 0;
    let match = haystack.indexOf(needle, index);

    while (match !== -1) {
      found.push({ from: pos + match, to: pos + match + query.length });
      index = match + needle.length;
      match = haystack.indexOf(needle, index);
    }
  });

  return found;
}

function decorate(state: import('prosemirror-state').EditorState, activeFrom: number | null) {
  const query = KEY.getState(state)?.query ?? '';
  const found = matches(state, query);

  return DecorationSet.create(
    state.doc,
    found.map((match) =>
      Decoration.inline(match.from, match.to, {
        class: match.from === activeFrom ? 'td-find-match td-find-match--active' : 'td-find-match',
      }),
    ),
  );
}

interface FindDialogController {
  setQuery(query: string): void;
  setReplacement(text: string): void;
  findNext(): boolean;
  findPrevious(): boolean;
  replace(): boolean;
  replaceAll(): number;
  updateCount(): void;
  close(): void;
}

function createDialog(editor: TedditorEditor, controller: FindDialogController) {
  const element = document.createElement('div');
  element.className = 'td-find-dialog';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', editor.t('find.ariaLabel'));
  element.hidden = true;

  const searchRow = document.createElement('div');
  searchRow.className = 'td-find-dialog__row';

  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'td-input';
  search.placeholder = editor.t('find.placeholder');
  search.setAttribute('aria-label', editor.t('find.placeholder'));

  const count = document.createElement('span');
  count.className = 'td-find-dialog__count';
  count.setAttribute('aria-live', 'polite');

  const previous = document.createElement('button');
  previous.type = 'button';
  previous.className = 'td-button';
  previous.textContent = '↑';
  previous.title = editor.t('find.previous');
  previous.setAttribute('aria-label', editor.t('find.previous'));

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'td-button';
  next.textContent = '↓';
  next.title = editor.t('find.next');
  next.setAttribute('aria-label', editor.t('find.next'));

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'td-button';
  close.textContent = '×';
  close.title = editor.t('dialog.close');
  close.setAttribute('aria-label', editor.t('dialog.close'));

  searchRow.append(search, count, previous, next, close);

  const replaceRow = document.createElement('div');
  replaceRow.className = 'td-find-dialog__row';

  const replacement = document.createElement('input');
  replacement.type = 'text';
  replacement.className = 'td-input';
  replacement.placeholder = editor.t('find.replacePlaceholder');
  replacement.setAttribute('aria-label', editor.t('find.replacePlaceholder'));

  const replace = document.createElement('button');
  replace.type = 'button';
  replace.className = 'td-button';
  replace.textContent = editor.t('find.replace');

  const replaceAll = document.createElement('button');
  replaceAll.type = 'button';
  replaceAll.className = 'td-button';
  replaceAll.textContent = editor.t('find.replaceAll');

  replaceRow.append(replacement, replace, replaceAll);
  element.append(searchRow, replaceRow);

  let previousFocus: HTMLElement | null = null;

  const update = () => controller.updateCount();

  search.addEventListener('input', () => {
    controller.setQuery(search.value);
    update();
  });

  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      controller.findNext();
    }
  });

  replacement.addEventListener('input', () => controller.setReplacement(replacement.value));

  previous.addEventListener('click', () => controller.findPrevious());
  next.addEventListener('click', () => controller.findNext());
  close.addEventListener('click', () => controller.close());
  replace.addEventListener('click', () => controller.replace());
  replaceAll.addEventListener('click', () => controller.replaceAll());

  element.addEventListener('keydown', (event) => {
    trapTabKey(event, element);

    if (event.key === 'Escape') {
      event.preventDefault();
      controller.close();
    }
  });

  return {
    element,
    search,
    setCount(text: string) {
      count.textContent = text;
    },
    open(initialQuery: string) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      element.hidden = false;
      search.value = initialQuery;
      if (initialQuery) controller.setQuery(initialQuery);
      update();
      search.focus();
      search.select();
    },
    close() {
      element.hidden = true;
      restoreFocus(previousFocus);
      editor.focus();
    },
    get isOpen() {
      return !element.hidden;
    },
    destroy() {
      element.remove();
    },
  };
}

/**
 * Reference plugin: find and replace with live match highlighting. The API is attached to the
 * plugin object, and the dialog opens from the toolbar button or `Mod-f`.
 *
 * ```ts
 * const find = findReplace();
 * createEditor({ target: '#editor', plugins: [find] });
 * find.setQuery('draft');
 * ```
 */
export function findReplace(options: FindReplaceOptions = {}): FindReplacePlugin {
  let editor: TedditorEditor | null = null;
  let dialog: ReturnType<typeof createDialog> | null = null;
  let query = options.initialQuery ?? '';
  let replacement = '';
  let activeFrom: number | null = null;

  const state = () => editor!.view.state;
  const dispatch = (transaction: import('prosemirror-state').Transaction) =>
    editor!.view.dispatch(transaction);

  const setQuery = (value: string): void => {
    if (!editor) return;
    query = value;
    activeFrom = null;
    dispatch(state().tr.setMeta(KEY, { query }));
    dialog?.setCount(countLabel());
  };

  const countLabel = (): string => {
    if (!editor) return '';
    if (!query) return '';

    const total = matches(state(), query).length;
    return total === 0 ? editor.t('find.noResults') : editor.t('find.count', { total });
  };

  const findNext = (): boolean => {
    if (!editor || !query) return false;

    const found = matches(state(), query);
    if (found.length === 0) return false;

    const { selection } = state();
    const target = found.find((match) => match.from >= selection.to) ?? found[0];
    activeFrom = target.from;

    dispatch(
      state()
        .tr.setSelection(TextSelection.create(state().doc, target.from, target.to))
        .setMeta(KEY, { query })
        .scrollIntoView(),
    );
    dialog?.setCount(countLabel());
    return true;
  };

  const findPrevious = (): boolean => {
    if (!editor || !query) return false;

    const found = matches(state(), query);
    if (found.length === 0) return false;

    const { selection } = state();
    const target =
      [...found].reverse().find((match) => match.to <= selection.from) ?? found[found.length - 1];
    activeFrom = target.from;

    dispatch(
      state()
        .tr.setSelection(TextSelection.create(state().doc, target.from, target.to))
        .setMeta(KEY, { query })
        .scrollIntoView(),
    );
    dialog?.setCount(countLabel());
    return true;
  };

  const replace = (): boolean => {
    if (!editor || !query) return false;

    const { selection } = state();
    const found = matches(state(), query);
    const target =
      found.find((match) => match.from === selection.from && match.to === selection.to) ??
      found.find((match) => match.from >= selection.from);

    if (!target) return false;

    dispatch(state().tr.insertText(replacement, target.from, target.to).setMeta(KEY, { query }));
    dialog?.setCount(countLabel());
    return true;
  };

  const replaceAll = (): number => {
    if (!editor || !query) return 0;

    const found = matches(state(), query);
    if (found.length === 0) return 0;

    const transaction = state().tr;
    for (const match of [...found].reverse()) {
      transaction.insertText(replacement, match.from, match.to);
    }

    dispatch(transaction.setMeta(KEY, { query }));
    dialog?.setCount(countLabel());
    return found.length;
  };

  const controller = {
    setQuery,
    setReplacement(value: string) {
      replacement = value;
    },
    findNext,
    findPrevious,
    replace,
    replaceAll,
    updateCount: () => dialog?.setCount(countLabel()),
    get isOpen() {
      return dialog?.isOpen ?? false;
    },
    open() {
      if (!editor) return;
      if (!dialog) dialog = createDialog(editor, controller);
      if (!dialog.element.isConnected) editor.root.append(dialog.element);

      const { from, to, empty } = editor.view.state.selection;
      const selectionText = empty ? '' : editor.view.state.doc.textBetween(from, to, ' ');
      dialog.open(query || selectionText || options.initialQuery || '');
    },
    close() {
      dialog?.close();
    },
  };

  const findNextCommand: Command = (_state, _dispatch, view) => (view ? findNext() : false);
  const findPreviousCommand: Command = (_state, _dispatch, view) => (view ? findPrevious() : false);
  const replaceAllCommand: Command = (_state, _dispatch, view) => (view ? replaceAll() > 0 : false);

  const plugin = definePlugin({
    name: 'find-replace',
    toolbarStart: [
      {
        type: 'button',
        name: 'find',
        title: 'Find and replace',
        label: 'Find',
        run: () => controller.open(),
      },
    ],
    plugins: [
      new Plugin({
        key: KEY,
        state: {
          init: () => ({ query }),
          apply(transaction, value) {
            const meta = transaction.getMeta(KEY) as { query: string } | undefined;
            return meta ? { query: meta.query } : value;
          },
        },
        props: {
          decorations: (current) => decorate(current, activeFrom),
          handleKeyDown(_view, event) {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
              event.preventDefault();
              controller.open();
              return true;
            }

            return false;
          },
        },
      }),
    ],
    commands: {
      findNext: findNextCommand,
      findPrevious: findPreviousCommand,
      replaceAll: replaceAllCommand,
    },
    setup(context: PluginSetupContext<TedditorEditor>) {
      editor = context.editor;
      return () => {
        dialog?.destroy();
        dialog = null;
        editor = null;
      };
    },
  }) as unknown as FindReplacePlugin;

  plugin.setQuery = setQuery;
  plugin.getQuery = () => query;
  plugin.setReplacement = (value) => controller.setReplacement(value);
  plugin.findNext = findNext;
  plugin.findPrevious = findPrevious;
  plugin.replace = replace;
  plugin.replaceAll = replaceAll;
  plugin.open = () => controller.open();
  plugin.close = () => controller.close();

  return plugin;
}
