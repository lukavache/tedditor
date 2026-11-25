import { setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import { redo, undo } from 'prosemirror-history';
import type { NodeType, Node as PMNode, Schema } from 'prosemirror-model';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import { type Command, type EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteColumn,
  deleteRow,
  deleteTable,
  isInTable,
  mergeCells,
  splitCell,
  toggleHeaderRow,
} from 'prosemirror-tables';
import { isSafeImageUrl, isSpacingValue, type SpacingValue, schema } from './schema';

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

/**
 * Sets a spacing token on every selected block, or on the block at the cursor.
 * Spacing is stored on the node and serialized as `data-e2-spacing`.
 */
export function setSpacing(spacing: SpacingValue | null): Command {
  return (state, dispatch) => {
    if (spacing != null && !isSpacingValue(spacing)) return false;

    const { from, to, $from } = state.selection;

    if (from === to) {
      let depth = $from.depth;
      while (depth > 0 && !('spacing' in $from.node(depth).attrs)) depth -= 1;
      if (depth === 0) return false;

      const node = $from.node(depth);
      if (node.attrs.spacing === spacing) return false;

      if (dispatch) {
        dispatch(
          state.tr.setNodeMarkup($from.before(depth), undefined, { ...node.attrs, spacing }),
        );
      }

      return true;
    }

    const positions: number[] = [];

    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.isTextblock && 'spacing' in node.attrs) positions.push(pos);
    });

    if (positions.length === 0) return false;

    if (dispatch) {
      const tr = state.tr;

      for (const pos of positions) {
        const node = state.doc.nodeAt(pos);
        if (!node) continue;
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, spacing });
      }

      dispatch(tr);
    }

    return true;
  };
}

/** Returns the spacing token of the textblock at the cursor, if any. */
export function getSpacing(state: EditorState): SpacingValue | null {
  const { $from } = state.selection;

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (!('spacing' in node.attrs)) continue;

    return isSpacingValue(node.attrs.spacing) ? node.attrs.spacing : null;
  }

  return null;
}

export interface InsertTableOptions {
  rows?: number;
  cols?: number;
  withHeaderRow?: boolean;
}

function createTableNode(
  tableSchema: Schema,
  rows: number,
  cols: number,
  withHeaderRow: boolean,
): PMNode {
  const tableType = tableSchema.nodes.table!;
  const rowType = tableSchema.nodes.table_row!;
  const cellType = tableSchema.nodes.table_cell!;
  const headerType = tableSchema.nodes.table_header!;

  const rowNodes: PMNode[] = [];

  for (let row = 0; row < rows; row += 1) {
    const cells: PMNode[] = [];

    for (let col = 0; col < cols; col += 1) {
      const type = withHeaderRow && row === 0 ? headerType : cellType;
      cells.push(type.createAndFill()!);
    }

    rowNodes.push(rowType.create(undefined, cells));
  }

  return tableType.create(undefined, rowNodes);
}

/** Inserts a table and places the cursor in its first cell. */
export function insertTable(options: InsertTableOptions = {}): Command {
  const { rows = 3, cols = 3, withHeaderRow = true } = options;

  return (state, dispatch) => {
    const node = createTableNode(state.schema, rows, cols, withHeaderRow);

    if (dispatch) {
      const offset = state.tr.selection.from + 1;
      const tr = state.tr.replaceSelectionWith(node);
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(offset, tr.doc.content.size))));
      dispatch(tr.scrollIntoView());
    }

    return true;
  };
}

export interface ImageOptions {
  src: string;
  alt?: string | null;
  title?: string | null;
  width?: number | null;
  height?: number | null;
  /** Internal marker used to find the image while its upload is in flight. */
  uploadId?: string | null;
}

export type ImageAttrsUpdate = Partial<ImageOptions>;

function positiveDimension(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;
}

function imageAttrsFrom(options: ImageOptions): Record<string, unknown> {
  return {
    src: options.src,
    alt: options.alt ?? null,
    title: options.title ?? null,
    width: positiveDimension(options.width),
    height: positiveDimension(options.height),
    uploadId: options.uploadId ?? null,
  };
}

function imagePatchFrom(attrs: ImageAttrsUpdate): Record<string, unknown> {
  const patch: Record<string, unknown> = {};

  if (attrs.src !== undefined) patch.src = attrs.src;
  if (attrs.alt !== undefined) patch.alt = attrs.alt;
  if (attrs.title !== undefined) patch.title = attrs.title;
  if (attrs.width !== undefined) patch.width = positiveDimension(attrs.width);
  if (attrs.height !== undefined) patch.height = positiveDimension(attrs.height);
  if (attrs.uploadId !== undefined) patch.uploadId = attrs.uploadId;

  return patch;
}

function findImage(
  state: EditorState,
  uploadId?: string | null,
): { pos: number; node: PMNode } | null {
  const imageType = state.schema.nodes.image;
  if (!imageType) return null;

  if (uploadId) {
    let found: { pos: number; node: PMNode } | null = null;

    state.doc.descendants((node, pos) => {
      if (found) return false;
      if (node.type === imageType && node.attrs.uploadId === uploadId) {
        found = { pos, node };
        return false;
      }
      return undefined;
    });

    return found;
  }

  const { selection } = state;

  if (selection instanceof NodeSelection && selection.node.type === imageType) {
    return { pos: selection.from, node: selection.node };
  }

  const { $from } = selection;
  if ($from.nodeAfter?.type === imageType) {
    return { pos: $from.pos, node: $from.nodeAfter };
  }
  if ($from.nodeBefore?.type === imageType) {
    return { pos: $from.pos - $from.nodeBefore.nodeSize, node: $from.nodeBefore };
  }

  return null;
}

/** Inserts an image at the selection. Unsafe sources are rejected. */
export function insertImage(options: ImageOptions): Command {
  return (state, dispatch) => {
    if (!isSafeImageUrl(options.src)) return false;

    const imageType = state.schema.nodes.image;
    if (!imageType) return false;

    if (dispatch) {
      const node = imageType.create(imageAttrsFrom(options));
      dispatch(state.tr.replaceSelectionWith(node, false).scrollIntoView());
    }

    return true;
  };
}

/**
 * Updates the selected image or the image carrying `uploadId`. Used by the upload pipeline to
 * swap a local preview for the stored file without depending on a numeric position.
 */
export function updateImage(attrs: ImageAttrsUpdate, uploadId?: string | null): Command {
  return (state, dispatch) => {
    if (attrs.src !== undefined && !isSafeImageUrl(attrs.src)) return false;

    const found = findImage(state, uploadId);
    if (!found) return false;

    if (dispatch) {
      const patch = imagePatchFrom(attrs);
      dispatch(
        state.tr
          .setNodeMarkup(found.pos, undefined, { ...found.node.attrs, ...patch })
          .scrollIntoView(),
      );
    }

    return true;
  };
}

/** Removes the selected image or the image carrying `uploadId`. */
export function removeImage(uploadId?: string | null): Command {
  return (state, dispatch) => {
    const found = findImage(state, uploadId);
    if (!found) return false;

    if (dispatch) {
      dispatch(state.tr.delete(found.pos, found.pos + found.node.nodeSize).scrollIntoView());
    }

    return true;
  };
}

export const tableAddRowBefore: Command = addRowBefore;
export const tableAddRowAfter: Command = addRowAfter;
export const tableAddColumnBefore: Command = addColumnBefore;
export const tableAddColumnAfter: Command = addColumnAfter;
export const tableDeleteRow: Command = deleteRow;
export const tableDeleteColumn: Command = deleteColumn;
export const tableDelete: Command = deleteTable;
export const tableMergeCells: Command = mergeCells;
export const tableSplitCell: Command = splitCell;
export const tableToggleHeaderRow: Command = toggleHeaderRow;

export { isInTable as isSelectionInTable };

export const undoCommand: Command = undo;
export const redoCommand: Command = redo;
