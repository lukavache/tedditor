import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';

/**
 * Task item with a native checkbox. The checkbox lives outside `contentDOM`, so typing and
 * selection stay inside the paragraph while the checked state is stored on the node.
 */
export function createTaskItemNodeView(
  node: PMNode,
  view: EditorView,
  getPos: () => number | undefined,
): NodeView {
  const wrapper = document.createElement('li');
  wrapper.className = 'e2-task-item';
  wrapper.dataset.checked = String(Boolean(node.attrs.checked));

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'e2-task-item__checkbox';
  checkbox.checked = Boolean(node.attrs.checked);
  checkbox.setAttribute('aria-label', 'Toggle task');
  checkbox.setAttribute('contenteditable', 'false');

  const content = document.createElement('div');
  content.className = 'e2-task-item__content';

  wrapper.append(checkbox, content);

  let currentNode = node;

  const toggle = (): void => {
    const pos = getPos();
    if (typeof pos !== 'number') return;

    const current = view.state.doc.nodeAt(pos);
    if (!current || current.type !== currentNode.type) return;

    view.dispatch(
      view.state.tr.setNodeMarkup(pos, undefined, {
        ...current.attrs,
        checked: checkbox.checked,
      }),
    );
    view.focus();
  };

  checkbox.addEventListener('change', toggle);

  return {
    dom: wrapper,
    contentDOM: content,
    update(nextNode) {
      if (nextNode.type !== currentNode.type) return false;
      currentNode = nextNode;

      const checked = Boolean(nextNode.attrs.checked);
      wrapper.dataset.checked = String(checked);
      checkbox.checked = checked;
      return true;
    },
    stopEvent(event) {
      return event.target === checkbox;
    },
    ignoreMutation(mutation) {
      return mutation.target === checkbox;
    },
    destroy() {
      checkbox.removeEventListener('change', toggle);
    },
  };
}
