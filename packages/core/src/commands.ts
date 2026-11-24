import { setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import { redo, undo } from 'prosemirror-history';
import type { NodeType, Node as PMNode } from 'prosemirror-model';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import type { Command } from 'prosemirror-state';
import { schema } from './schema';

const strong = schema.marks.strong!;
const em = schema.marks.em!;
const underline = schema.marks.underline!;
const strikethrough = schema.marks.strikethrough!;
const code = schema.marks.code!;

export const toggleBold: Command = toggleMark(strong);
export const toggleItalic: Command = toggleMark(em);
export const toggleUnderline: Command = toggleMark(underline);
export const toggleStrikethrough: Command = toggleMark(strikethrough);
export const toggleCode: Command = toggleMark(code);

export function setHeading(level: 1 | 2 | 3 | 4 | 5 | 6): Command {
  return setBlockType(schema.nodes.heading!, { level });
}

export const setParagraph: Command = setBlockType(schema.nodes.paragraph!);

/**
 * Wraps the selection in `nodeType`, or unwraps the enclosing node of that type.
 * `prosemirror-commands` only ships `wrapIn`, so the toggle lives here.
 */
export function toggleWrap(nodeType: NodeType): Command {
  return (state, dispatch, view) => {
    const { $from } = state.selection;

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.type !== nodeType) continue;

      if (dispatch) {
        dispatch(state.tr.replaceWith($from.before(depth), $from.after(depth), node.content));
      }

      return true;
    }

    return wrapIn(nodeType)(state, dispatch, view);
  };
}

/**
 * Wraps the selection in a list, or removes the innermost list of that type
 * and keeps its items as blocks. `prosemirror-schema-list` only ships `wrapInList`.
 */
export function toggleList(listType: NodeType, itemType: NodeType): Command {
  return (state, dispatch, view) => {
    const { $from } = state.selection;

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.type !== listType) continue;

      if (dispatch) {
        const blocks: PMNode[] = [];
        node.forEach((item) => {
          if (item.type !== itemType) return;
          item.forEach((child) => {
            blocks.push(child);
          });
        });

        dispatch(
          state.tr.replaceWith($from.before(depth), $from.after(depth), blocks).scrollIntoView(),
        );
      }

      return true;
    }

    return wrapInList(listType)(state, dispatch, view);
  };
}

export const toggleBlockquote: Command = toggleWrap(schema.nodes.blockquote!);
export const toggleBulletList: Command = toggleList(
  schema.nodes.bullet_list!,
  schema.nodes.list_item!,
);
export const toggleOrderedList: Command = toggleList(
  schema.nodes.ordered_list!,
  schema.nodes.list_item!,
);

export const splitListItemCommand: Command = splitListItem(schema.nodes.list_item!);
export const liftListItemCommand: Command = liftListItem(schema.nodes.list_item!);
export const sinkListItemCommand: Command = sinkListItem(schema.nodes.list_item!);

export const insertHardBreak: Command = (state, dispatch) => {
  dispatch?.(state.tr.replaceSelectionWith(schema.nodes.hard_break!.create()).scrollIntoView());
  return true;
};

export const undoCommand: Command = undo;
export const redoCommand: Command = redo;
