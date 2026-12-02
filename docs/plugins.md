# Plugins

Tedditor plugins are plain objects. They can contribute ProseMirror plugins, named commands, toolbar items, status-bar entries and a lifecycle hook. The editor validates every plugin before it mounts, so configuration mistakes fail with a readable error instead of a half-working editor.

```ts
import { createEditor, definePlugin } from 'tedditor';

const highlight = (color: string) =>
  definePlugin({
    name: 'highlight',
    options: { color },
    setup({ editor, root }, options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Highlight';
      button.title = `Highlight ${options.color}`;
      button.addEventListener('click', () => editor.run('bold'));
      root.append(button);

      return () => button.remove();
    },
  });

createEditor({ target: '#editor', plugins: [highlight('yellow')] });
```

## Contract

```ts
interface TedditorPlugin<Options = Record<string, unknown>, Editor = PluginEditorApi> {
  name: string;
  options?: Options;
  plugins?: Plugin[];
  commands?: Record<string, Command>;
  setup?(context: PluginSetupContext<Editor>, options: Options): void | (() => void);
}
```

- **`name`** is required, unique and used in diagnostics.
- **`options`** are defaults. `withOptions(plugin, overrides)` returns a copy with merged options.
- **`plugins`** are appended to the built-in ProseMirror stack.
- **`commands`** become available through `editor.runCommand(name)`.
- **`setup`** runs once after the editor view exists. Return a cleanup function to remove listeners, timers or DOM nodes when the editor calls `destroy()`.

`PluginSetupContext` exposes `editor`, `root` (the editor host element) and `plugin` (the registered name). The DOM package widens the editor type to `TedditorEditor`, so the setup hook can call the full editor API.

## Toolbar items

Plugins can prepend items with `toolbarStart` and append them with `toolbar`:

```ts
const plugin = definePlugin({
  name: 'clear-all',
  toolbarStart: [
    {
      type: 'button',
      name: 'clear-all',
      title: 'Clear all formatting',
      label: 'Clear',
      isActive: (state) => false,
      isEnabled: (state) => !state.selection.empty,
      run(editor) {
        editor.run('clearFormatting');
      },
    },
  ],
});
```

`type: 'render'` is the DOM-first escape hatch for controls the built-in model cannot express:

```ts
{
  type: 'render',
  name: 'save-state',
  render(editor) {
    const badge = document.createElement('span');
    badge.className = 'my-save-state';
    badge.textContent = 'Saved';
    return badge;
  },
}
```

The item is placed in the toolbar and tagged with `data-slot="save-state"`. Toolbar items also participate in the overflow menu and roving-tabindex keyboard navigation.

## UI slots

Besides the toolbar and status bar, plugins can add items to every floating menu. Menu items use the
same shape as toolbar buttons (`button` or `render`) and are appended after the built-ins.

| Field                     | Slot                                            |
| ------------------------- | ----------------------------------------------- |
| `toolbarStart`, `toolbar` | Main toolbar                                    |
| `bubbleMenu`              | Selection bubble menu                           |
| `imageToolbar`            | Selected-image toolbar                          |
| `tableToolbar`            | Floating table toolbar                          |
| `tableContextMenu`        | Right-click table menu                          |
| `slashMenu`               | `/` command palette                             |
| `statusBar`               | Status bar under the editor                     |
| `sourceHeader`            | Source-mode header                              |
| `dialogs`                 | Named dialogs opened with `editor.openDialog()` |

```ts
const plugin = definePlugin({
  name: 'review-tools',
  bubbleMenu: [
    {
      type: 'button',
      name: 'comment',
      title: 'Add comment',
      run: (editor) => editor.runCommand('comment'),
    },
  ],
  tableToolbar: [
    { type: 'button', name: 'sum', title: 'Sum column', run: (editor) => editor.runCommand('sum') },
  ],
  slashMenu: [
    {
      name: 'callout',
      title: 'Callout',
      keywords: ['note', 'warning'],
      run: (editor) => editor.insertContent('<blockquote><p>Note</p></blockquote>'),
    },
  ],
});
```

Plugin buttons receive the live `editor`, so they can use the current selection and the full command
surface. `'|'` inserts a separator. Render items are the DOM-first escape hatch:

```ts
{
  type: 'render',
  name: 'save-state',
  render(editor) {
    const badge = document.createElement('span');
    badge.className = 'my-save-state';
    badge.textContent = 'Saved';
    return badge;
  },
}
```

The item is placed in the slot and tagged with `data-slot="save-state"`.

## Dialogs

A plugin can register named dialogs that are created on first open:

```ts
const plugin = definePlugin({
  name: 'about',
  dialogs: [
    {
      name: 'about',
      create(editor) {
        const element = document.createElement('div');
        element.className = 'my-about';
        element.setAttribute('role', 'dialog');
        element.hidden = true;
        return {
          element,
          open() {
            element.hidden = false;
          },
          close() {
            element.hidden = true;
          },
        };
      },
    },
  ],
});
```

```ts
editor.dialogNames; // ["about"]
editor.openDialog('about'); // appends, unhides, calls open()
editor.isDialogOpen('about');
editor.closeDialog('about'); // calls close(), hides, restores focus
```

The registry restores focus to the element that was focused before opening. Trap Tab inside the
dialog with the exported `trapTabKey` helper for a complete modal interaction.

## Source header

`sourceHeader` elements are rendered inside the source-mode top bar. The contribution receives the
editor and returns an element plus optional `destroy()`:

```ts
const plugin = definePlugin({
  name: 'lint-count',
  sourceHeader: [
    (editor) => {
      const element = document.createElement('span');
      element.textContent = 'HTML';
      return { element };
    },
  ],
});
```

Contributions are created when source mode opens and cleaned up when it closes.

## Custom node views

`nodeViews` accepts a DOM-first factory per schema node. Return an element for a static view, or an
object with `update`, `selectNode`, `deselectNode`, `stopEvent`, `ignoreMutation` and `destroy` hooks.

```ts
import { defineNodeView } from 'tedditor';

const plugin = definePlugin({
  name: 'paragraph-badges',
  nodeViews: {
    paragraph: defineNodeView(({ node, editor, view, getPos }) => {
      const element = document.createElement('p');
      element.className = 'paragraph-with-badge';
      element.textContent = node.textContent;

      return {
        element,
        update({ node: next }) {
          element.textContent = next.textContent;
        },
        selectNode() {
          element.classList.add('is-selected');
        },
        deselectNode() {
          element.classList.remove('is-selected');
        },
      };
    }),
  },
});
```

The context exposes `editor`, `node`, `view` and `getPos()`. Returning a raw ProseMirror `NodeView`
is also supported, and plugin views may override the built-in `image` and `task_item` views (the
plugin then owns their editing behaviour).

## Status bar

`statusBar` entries receive the editor and return an element plus optional `update()` and `destroy()` hooks. `update()` runs after every transaction.

```ts
const words = definePlugin({
  name: 'word-count',
  statusBar: [
    (editor) => {
      const element = document.createElement('span');
      const update = () => {
        element.textContent = `${editor.getText().trim().split(/\s+/).length} words`;
      };
      update();
      return { element, update };
    },
  ],
});
```

The status bar only appears when at least one plugin contributes an entry. Disable it with `statusBar: false`.

## Reference plugins

`wordCount()`, `autosave()`, `findReplace()`, `emoji()`, `mentions()` and `codeHighlight()` ship
with `tedditor`:

```ts
import {
  autosave,
  codeHighlight,
  createEditor,
  emoji,
  findReplace,
  mentions,
  wordCount,
} from 'tedditor';

const find = findReplace();

createEditor({
  target: '#editor',
  plugins: [
    wordCount(),
    autosave({
      delay: 1000,
      onSave: (html) => fetch('/api/save', { method: 'POST', body: html }),
    }),
    find,
    emoji(),
    mentions({
      items: async (query) => {
        const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`);
        return response.json();
      },
    }),
    codeHighlight(),
  ],
});

find.open(); // or press Mod-f
find.setQuery('draft');
find.findNext();
find.setReplacement('final');
find.replaceAll();
```

- `findReplace()` adds a toolbar button, a `Mod-f` handler, live match decorations and an imperative
  API (`open`, `close`, `setQuery`, `getQuery`, `setReplacement`, `findNext`, `findPrevious`,
  `replace`, `replaceAll`).
- `emoji()` adds a toolbar picker that inserts plain-text emoji. Pass `items` to replace the palette.
- `mentions()` opens a suggestion list after `@`. `items(query)` may be sync or async; `minChars`,
  `maxResults` and `trigger` are configurable. Mentions are inserted as plain text, optionally wrapped
  in a link when the item provides a supported `href`.
- `codeHighlight()` decorates `code_block` text with `td-token--comment|string|keyword|number|decorator`
  classes. The tokenizer is language-neutral by design.

## Conflict detection

Two plugins may not share a `name`, and two plugins may not register the same command name. Duplicate toolbar names and malformed contributions are rejected during configuration. Errors name both the plugin and the offending entry.

## Raw ProseMirror escape hatch

Any ProseMirror plugin can be passed in `plugins`:

```ts
import { Plugin } from 'prosemirror-state';

const tracking = new Plugin({
  props: {
    handleKeyDown() {
      return false;
    },
  },
});

createEditor({ target: '#editor', plugins: [{ name: 'tracking', plugins: [tracking] }] });
```

Because the base schema is part of the stable HTML contract, schema extension is intentionally out of scope for the alpha plugin API.
