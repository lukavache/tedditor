import { EditorState, type Plugin } from 'prosemirror-state';
import { parseHtml } from './document';
import { buildPlugins } from './plugins';
import { schema } from './schema';

export function createEditorState(
  content = '',
  extraPlugins: Plugin[] = [],
  /** Plugins placed before the built-in stack, which lets keymaps override default bindings. */
  leadingPlugins: Plugin[] = [],
): EditorState {
  return EditorState.create({
    schema,
    doc: parseHtml(content),
    plugins: [...leadingPlugins, ...buildPlugins(), ...extraPlugins],
  });
}
