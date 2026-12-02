# Commands and events

Every toolbar action is available as a command, and plugins can add more. Commands are safe to call without a selection; they return `false` when they cannot run.

## Running commands

```ts
editor.run('bold'); // executes and focuses the editor
editor.can('bold'); // dry run, no document change
editor.isActive('bold'); // pressed state for the selection
editor.chain().toggleBold().setAlignment('center').run(); // one transaction
```

`chain()` collects commands and dispatches them as a single transaction. A failed command discards the whole chain and `run()` returns `false`.

Plugin commands are called by name:

```ts
editor.runCommand('insertBang'); // false for an unknown name
editor.pluginCommands; // names contributed by plugins
```

## Command catalogue

| Group  | Commands                                                                                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marks  | `bold`, `italic`, `underline`, `strike`, `code`, `superscript`, `subscript`, `clearFormatting`                                                                                   |
| Blocks | `paragraph`, `h1`, `h2`, `h3`, `bulletList`, `orderedList`, `taskList`, `blockquote`                                                                                             |
| Insert | `link`, `image`, `table`                                                                                                                                                         |
| Table  | `addRow`, `addColumn`, `deleteRow`, `deleteColumn`, `mergeCells`, `splitCell`, `headerRow`, `headerColumn`, `distributeColumns`, `striped`, `bordered`, `compact`, `deleteTable` |
| Other  | `spacing`, `source`, `undo`, `redo`                                                                                                                                              |

## Imperative methods

```ts
editor.getHTML();
editor.getJSON();
editor.getText(); // plain text, blocks separated by blank lines
editor.setContent('<p>Replaced</p>'); // alias for setHTML
editor.insertContent('<strong>inline</strong>'); // at the selection, returns boolean
editor.setHTML('<p>Replaced</p>');
editor.focus();
editor.destroy();
```

`insertContent()` inserts inline HTML into the current paragraph, and block markup (for example `<p>`, `<h2>`, `<table>`) as blocks. It returns `false` in read-only or source mode, or when the input is empty.

## Runtime options

`setOptions()` updates a live editor without recreating it:

```ts
editor.setOptions({
  theme: 'high-contrast',
  placeholder: 'Write something…',
  ariaLabel: 'Article body',
  toolbar: ['undo', 'redo', 'bold', 'italic', 'link'],
  i18n: { locale: 'de' },
  classNames: { root: 'my-editor' },
});
```

Runtime-updatable: theme, toolbar, i18n, ariaLabel, placeholder, readOnly, statusBar, slashMenu, classNames, sourceMode, sourcePreview, bubbleMenu, imageToolbar, tableToolbar, tableContextMenu, fileManager and the callbacks.

Immutable after construction: `target`, `plugins`, `content` and `shortcuts`. Use `setContent()` for content and create a new editor for the others.

## Typed events

```ts
const off = editor.on('change', ({ html, json }) => {
  console.log(html, json);
});

off(); // unsubscribe

// Events: ready, change, selection, focus, blur, error
```

Each event also has a matching `onChange`, `onSelection`, `onFocus`, `onBlur`, `onReady` and `onError` config callback. `ready` fires on the next microtask so listeners attached right after `createEditor()` receive it.

## Shortcuts

Override or add keyboard bindings with `shortcuts`. Values are toolbar command names or raw ProseMirror commands. Overrides are placed before the built-in keymap, so they win:

```ts
createEditor({
  target: '#editor',
  shortcuts: {
    'Mod-b': 'italic',
    'Mod-k': 'link',
    'Mod-Shift-x': 'strike',
  },
});
```

`shortcuts` can only be set at construction time.
