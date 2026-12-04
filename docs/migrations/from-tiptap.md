# Migrating from Tiptap

Tiptap and Tedditor both use ProseMirror, so the concepts map closely. Tiptap is a headless toolkit
that expects you to assemble the UI and extensions. Tedditor ships the editor shell, toolbar,
dialogs, tables, images and source mode, and also exposes a plugin API when you need to go deeper.

## Before

```ts
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';

const editor = new Editor({
  element: document.querySelector('#editor')!,
  extensions: [StarterKit, Link],
  content: '<p>Hello</p>',
  onUpdate: ({ editor }) => console.log(editor.getHTML()),
});
```

## After

```ts
import { createEditor } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello</p>',
  toolbar: 'full',
  onChange: ({ html }) => console.log(html),
});

editor.getHTML();
editor.setHTML('<p>Replaced</p>');
editor.chain().focus().toggleBold().run();
editor.destroy();
```

## Concept mapping

| Tiptap                         | Tedditor                                       |
| ------------------------------ | ---------------------------------------------- |
| `new Editor()`                 | `createEditor()`                               |
| `element`                      | `target`                                       |
| `extensions: [StarterKit]`     | Built-in schema; add `plugins` for extras      |
| `editor.getHTML()`             | `editor.getHTML()`                             |
| `editor.commands.setContent()` | `editor.setHTML()` / `editor.setContent()`     |
| `editor.chain().focus()`       | `editor.chain().focus()`                       |
| `editor.on('update')`          | `onChange` / `editor.on('change')`             |
| `editor.can()`                 | `editor.can('bold')` or `editor.can().command` |
| `editor.isActive()`            | `editor.isActive('bold')`                      |
| `editor.extensionManager`      | `definePlugin()` and plugin slots              |
| Custom node views              | `defineNodeView()` / `createDomNodeView()`     |

## Custom extensions

Tiptap extensions usually contribute schema nodes, ProseMirror plugins, commands, keymaps and UI.
A Tedditor plugin can contribute the same pieces:

```ts
import { definePlugin } from 'tedditor';

const myPlugin = definePlugin({
  name: 'my-plugin',
  commands: {
    myCommand: (state, dispatch) => {
      dispatch?.(state.tr.insertText('!'));
      return true;
    },
  },
  toolbarStart: [
    {
      type: 'button',
      name: 'my-command',
      title: 'Insert !',
      run: (editor) => editor.runCommand('myCommand'),
    },
  ],
});
```

For a new node, you still need a ProseMirror schema extension. The raw `editor.view` and
`editor.state` escape hatches are available, but the schema is owned by `@tedditor/core`; adding a
new node type is an advanced path and should be discussed before you depend on it.

## Content differences

Tiptap's StarterKit emits standard HTML that imports cleanly. Custom marks that use inline styles or
unknown attributes are dropped by Tedditor's sanitizer. Convert them to an allowed attribute or a
Tedditor mark, then re-save the content.

## Plugins parity

| Tiptap extension     | Tedditor                             |
| -------------------- | ------------------------------------ |
| CharacterCount       | `wordCount()`                        |
| Placeholder          | `placeholder` option                 |
| Link                 | Built in                             |
| Table/TableRow/…     | Built in                             |
| TaskList/TaskItem    | Built in                             |
| CodeBlockLowlight    | `codeHighlight()`                    |
| Mention              | `mentions({ … })`                    |
| Image                | Built in with a file-manager adapter |
| BubbleMenu           | Built-in selection bubble menu       |
| FloatingMenu / Slash | `slashMenu` + plugin slots           |
