import { Plugin } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

export function createPlaceholderPlugin(text: string): Plugin {
  return new Plugin({
    props: {
      decorations(state) {
        const { doc } = state;
        const firstChild = doc.firstChild;

        if (doc.childCount === 1 && firstChild?.isTextblock && firstChild.content.size === 0) {
          return DecorationSet.create(doc, [
            Decoration.node(0, firstChild.nodeSize, {
              class: 'e2-is-empty',
              'data-placeholder': text,
            }),
          ]);
        }

        return null;
      },
    },
  });
}
