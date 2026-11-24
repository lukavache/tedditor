import { EditorState, type Plugin } from 'prosemirror-state';
import { parseHtml } from './document';
import { buildPlugins } from './plugins';
import { schema } from './schema';

export function createEditorState(content = '', extraPlugins: Plugin[] = []): EditorState {
  return EditorState.create({
    schema,
    doc: parseHtml(content),
    plugins: [...buildPlugins(), ...extraPlugins],
  });
}
