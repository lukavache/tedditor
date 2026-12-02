import { Plugin } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

/**
 * Shows placeholder text in an empty document. The text is read on every update so
 * `editor.setOptions({ placeholder })` can change it without rebuilding the plugin stack.
 */
export function createPlaceholderPlugin(text: string | (() => string)): Plugin {
  const read = typeof text === 'function' ? text : () => text;

  return new Plugin({
    props: {
      decorations(state) {
        const label = read();
        if (!label) return null;

        const { doc } = state;
        const firstChild = doc.firstChild;

        if (doc.childCount === 1 && firstChild?.isTextblock && firstChild.content.size === 0) {
          return DecorationSet.create(doc, [
            Decoration.node(0, firstChild.nodeSize, {
              class: 'td-is-empty',
              'data-placeholder': label,
            }),
          ]);
        }

        return null;
      },
    },
  });
}
