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

`wordCount()` and `autosave()` ship with `@tedditor/dom`:

```ts
import { autosave, createEditor, wordCount } from 'tedditor';

createEditor({
  target: '#editor',
  plugins: [
    wordCount(),
    autosave({
      delay: 1000,
      onSave: (html) => fetch('/api/save', { method: 'POST', body: html }),
    }),
  ],
});
```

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
