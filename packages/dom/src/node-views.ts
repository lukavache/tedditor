import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';
import type { TedditorEditor } from './editor';

/** Context passed to a DOM-first node view factory. */
export interface DomNodeViewContext {
  editor: TedditorEditor;
  node: PMNode;
  view: EditorView;
  /** Current document position; `undefined` while the node is detached. */
  getPos(): number | undefined;
}

/**
 * DOM-first node view. Only `element` is required; the editor maps the optional hooks onto
 * ProseMirror's node-view lifecycle.
 */
export interface DomNodeView {
  element: HTMLElement;
  update?(context: DomNodeViewContext): void;
  selectNode?(): void;
  deselectNode?(): void;
  stopEvent?(event: Event): boolean;
  ignoreMutation?(mutation: MutationRecord | { type: 'selection'; target: Node }): boolean;
  destroy?(): void;
}

/** A factory may return the DOM-first view, a plain element, or a raw ProseMirror node view. */
export type DomNodeViewFactory = (
  context: DomNodeViewContext,
) => DomNodeView | HTMLElement | NodeView;

/** Identifies a DOM-first node view while keeping the factory's inferred types. */
export function defineNodeView(factory: DomNodeViewFactory): DomNodeViewFactory {
  return factory;
}

function isNodeView(value: DomNodeView | HTMLElement | NodeView): value is NodeView {
  return 'dom' in value;
}

function isDomView(value: DomNodeView | HTMLElement): value is DomNodeView {
  return 'element' in value && value.element instanceof HTMLElement;
}

/**
 * Normalizes a DOM-first result into a ProseMirror node view. Plain elements get the default
 * lifecycle, while returned `DomNodeView` objects can opt into updates and event handling.
 */
export function createDomNodeView(
  result: DomNodeView | HTMLElement | NodeView,
  node: PMNode,
  view: EditorView,
  getPos: () => number | undefined,
  editor: TedditorEditor,
): NodeView {
  if (isNodeView(result)) return result;

  const dom = isDomView(result) ? result : { element: result };
  let current = node;

  const context = (): DomNodeViewContext => ({ editor, node: current, view, getPos });

  return {
    dom: dom.element,
    update(next) {
      current = next;
      dom.update?.(context());
      return true;
    },
    selectNode() {
      dom.selectNode?.();
    },
    deselectNode() {
      dom.deselectNode?.();
    },
    stopEvent(event) {
      return dom.stopEvent?.(event) ?? false;
    },
    ignoreMutation(mutation) {
      return dom.ignoreMutation?.(mutation) ?? false;
    },
    destroy() {
      dom.destroy?.();
      dom.element.remove();
    },
  };
}

/**
 * Wraps plugin-provided node-view factories into the ProseMirror shape. The editor supplies the
 * node and view, but the context is created once and kept current by `createDomNodeView`.
 */
export function wrapNodeView(
  factory: DomNodeViewFactory,
  editor: TedditorEditor,
): (node: PMNode, view: EditorView, getPos: () => number | undefined) => NodeView {
  return (node, view, getPos) =>
    createDomNodeView(factory({ editor, node, view, getPos }), node, view, getPos, editor);
}
