import { setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import { redo, undo } from 'prosemirror-history';
import type { Mark, MarkType, NodeType, Node as PMNode, Schema } from 'prosemirror-model';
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
  findTable,
  isInTable,
  mergeCells,
  setCellAttr,
  splitCell,
  TableMap,
  toggleHeaderCell,
  toggleHeaderColumn,
  toggleHeaderRow,
} from 'prosemirror-tables';
import type { CsvParseOptions } from './csv';
import { parseCsv } from './csv';
import {
  type AlignmentValue,
  type CellAlign,
  type CellBorder,
  type CellVAlign,
  type ColorValue,
  type ImageAlignment,
  type ImageFloat,
  type ImageLoading,
  isAlignmentValue,
  isCellAlign,
  isCellBorder,
  isCellVAlign,
  isColorValue,
  isImageAlignment,
  isImageFloat,
  isImageLoading,
  isSafeUrl,
  isSpacingValue,
  normalizeImageUrl,
  normalizeTextColor,
  optionalText,
  type SpacingValue,
  schema,
  type TextColorValue,
} from './schema';
import {
  type BoxSpacingState,
  type BreakpointKey,
  boxSpacingAttr,
  isBoxSpacingKind,
  normalizeBlockWidth,
  normalizeBoxSpacing,
} from './spacing-box';

const strong = schema.marks.strong!;
const em = schema.marks.em!;
const underline = schema.marks.underline!;
const strikethrough = schema.marks.strikethrough!;
const code = schema.marks.code!;
const superscript = schema.marks.superscript!;
const subscript = schema.marks.subscript!;
const textColor = schema.marks.textColor!;
const highlight = schema.marks.highlight!;
const link = schema.marks.link!;

export const toggleBold: Command = toggleMark(strong);
export const toggleItalic: Command = toggleMark(em);
export const toggleUnderline: Command = toggleMark(underline);
export const toggleStrikethrough: Command = toggleMark(strikethrough);
export const toggleCode: Command = toggleMark(code);
export const toggleSuperscript: Command = toggleMark(superscript);
export const toggleSubscript: Command = toggleMark(subscript);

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

/**
 * Wraps the selection in a task list, converts a bullet/ordered list in place, or unwraps an
 * existing task list. Conversion keeps the item content and starts every item unchecked.
 */
export const toggleTaskList: Command = (state, dispatch, view) => {
  const taskList = schema.nodes.task_list!;
  const taskItem = schema.nodes.task_item!;
  const { $from } = state.selection;

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);

    if (node.type === taskList) {
      return toggleList(taskList, taskItem)(state, dispatch, view);
    }

    if (node.type === schema.nodes.bullet_list || node.type === schema.nodes.ordered_list) {
      if (!dispatch) return true;

      const items: PMNode[] = [];
      node.forEach((item) => {
        if (item.type !== schema.nodes.list_item) return;
        items.push(taskItem.create({ checked: false }, item.content));
      });

      if (items.length === 0) return false;

      const tr = state.tr.replaceWith(
        $from.before(depth),
        $from.after(depth),
        taskList.create(null, items),
      );
      tr.setSelection(
        TextSelection.near(
          tr.doc.resolve(Math.min(tr.mapping.map($from.pos), tr.doc.content.size)),
        ),
      );
      dispatch(tr.scrollIntoView());
      return true;
    }
  }

  return wrapInList(taskList)(state, dispatch, view);
};

/** Toggles the checked state of the task item at the cursor. */
export function setTaskChecked(checked?: boolean): Command {
  return (state, dispatch) => {
    const taskItem = schema.nodes.task_item!;
    const { $from } = state.selection;

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.type !== taskItem) continue;

      const next = checked ?? !node.attrs.checked;
      if (node.attrs.checked === next) return false;

      if (dispatch) {
        dispatch(
          state.tr.setNodeMarkup($from.before(depth), undefined, {
            ...node.attrs,
            checked: next,
          }),
        );
      }

      return true;
    }

    return false;
  };
}

/** Removes marks from the selection and turns headings or code blocks back into paragraphs. */
export const clearFormatting: Command = (state, dispatch) => {
  if (!dispatch) return true;

  const { from, to, $from } = state.selection;
  const paragraph = schema.nodes.paragraph!;
  const heading = schema.nodes.heading!;
  const codeBlock = schema.nodes.code_block!;
  const tr = state.tr.removeMark(from, to).setStoredMarks([]);
  const positions: number[] = [];

  if (from === to) {
    const node = $from.parent;
    if (node.type === heading || node.type === codeBlock) positions.push($from.before($from.depth));
  } else {
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type === heading || node.type === codeBlock) positions.push(pos);
    });
  }

  for (const pos of positions) {
    const node = state.doc.nodeAt(pos);
    if (!node) continue;

    tr.setNodeMarkup(pos, paragraph, {
      spacing: node.attrs.spacing ?? null,
      alignment: node.attrs.alignment ?? null,
    });
  }

  dispatch(tr);
  return true;
};

export const splitListItemCommand: Command = splitListItem([
  schema.nodes.list_item!,
  schema.nodes.task_item!,
]);
export const liftListItemCommand: Command = liftListItem([
  schema.nodes.list_item!,
  schema.nodes.task_item!,
]);
export const sinkListItemCommand: Command = sinkListItem([
  schema.nodes.list_item!,
  schema.nodes.task_item!,
]);

export const insertHardBreak: Command = (state, dispatch) => {
  dispatch?.(state.tr.replaceSelectionWith(schema.nodes.hard_break!.create()).scrollIntoView());
  return true;
};

/**
 * Sets a spacing token on every selected block, or on the block at the cursor.
 * Spacing is stored on the node and serialized as `data-td-spacing`.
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

/** Returns the box-model margin and padding of the textblock at the cursor. */
export function getBoxSpacing(
  state: EditorState,
  breakpoint: BreakpointKey | null = null,
): BoxSpacingState {
  const { $from } = state.selection;
  const marginKey = boxSpacingAttr('margin', breakpoint);
  const paddingKey = boxSpacingAttr('padding', breakpoint);

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (!('margin' in node.attrs)) continue;

    return {
      margin: normalizeBoxSpacing(node.attrs[marginKey]),
      padding: normalizeBoxSpacing(node.attrs[paddingKey], { allowNegative: false }),
    };
  }

  return { margin: null, padding: null };
}

/** Returns the block width token or length at the cursor, if any. */
export function getBlockWidth(state: EditorState): string | null {
  const { $from } = state.selection;

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (!('width' in node.attrs)) continue;

    return normalizeBlockWidth(node.attrs.width);
  }

  return null;
}

/** Sets the maximum block width on every selected block, or on the block at the cursor. */
export function setBlockWidth(value: string | null): Command {
  const normalized = normalizeBlockWidth(value);
  if (value !== null && normalized === null) return () => false;

  return (state, dispatch) => {
    const { from, to, $from } = state.selection;
    const positions: number[] = [];

    if (from === to) {
      let depth = $from.depth;
      while (depth > 0 && !('width' in $from.node(depth).attrs)) depth -= 1;
      if (depth === 0) return false;

      const node = $from.node(depth);
      if (normalizeBlockWidth(node.attrs.width) === normalized) return false;

      positions.push($from.before(depth));
    } else {
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (node.isTextblock && 'width' in node.attrs) positions.push(pos);
      });
    }

    if (positions.length === 0) return false;

    if (dispatch) {
      const tr = state.tr;

      for (const pos of positions) {
        const node = state.doc.nodeAt(pos);
        if (!node) continue;
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, width: normalized });
      }

      dispatch(tr);
    }

    return true;
  };
}

/**
 * Sets margin or padding on every selected block, or on the block at the cursor. Values use logical
 * shorthand order (block-start, inline-end, block-end, inline-start). A breakpoint writes only that
 * breakpoint's override; `null` clears it.
 */
export function setBoxSpacing(
  kind: 'margin' | 'padding',
  value: string | null,
  breakpoint: BreakpointKey | null = null,
): Command {
  if (!isBoxSpacingKind(kind)) return () => false;

  const normalized = normalizeBoxSpacing(value, { allowNegative: kind === 'margin' });
  if (value !== null && normalized === null) return () => false;

  const key = boxSpacingAttr(kind, breakpoint);

  return (state, dispatch) => {
    const { from, to, $from } = state.selection;
    const positions: number[] = [];

    if (from === to) {
      let depth = $from.depth;
      while (depth > 0 && !('margin' in $from.node(depth).attrs)) depth -= 1;
      if (depth === 0) return false;

      positions.push($from.before(depth));
    } else {
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (node.isTextblock && 'margin' in node.attrs) positions.push(pos);
      });
    }

    if (positions.length === 0) return false;

    if (dispatch) {
      const tr = state.tr;

      for (const pos of positions) {
        const node = state.doc.nodeAt(pos);
        if (!node) continue;
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, [key]: normalized });
      }

      dispatch(tr);
    }

    return true;
  };
}

/** Sets horizontal alignment on every selected block, or on the block at the cursor. */
export function setAlignment(alignment: AlignmentValue | null): Command {
  return (state, dispatch) => {
    if (alignment != null && !isAlignmentValue(alignment)) return false;

    const { from, to, $from } = state.selection;

    if (from === to) {
      let depth = $from.depth;
      while (depth > 0 && !('alignment' in $from.node(depth).attrs)) depth -= 1;
      if (depth === 0) return false;

      const node = $from.node(depth);
      if (node.attrs.alignment === alignment) return false;

      if (dispatch) {
        dispatch(
          state.tr.setNodeMarkup($from.before(depth), undefined, { ...node.attrs, alignment }),
        );
      }

      return true;
    }

    const positions: number[] = [];

    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.isTextblock && 'alignment' in node.attrs) positions.push(pos);
    });

    if (positions.length === 0) return false;

    if (dispatch) {
      const tr = state.tr;

      for (const pos of positions) {
        const node = state.doc.nodeAt(pos);
        if (!node) continue;
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, alignment });
      }

      dispatch(tr);
    }

    return true;
  };
}

/** Returns the alignment of the textblock at the cursor, if any. */
export function getAlignment(state: EditorState): AlignmentValue | null {
  const { $from } = state.selection;

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (!('alignment' in node.attrs)) continue;

    return isAlignmentValue(node.attrs.alignment) ? node.attrs.alignment : null;
  }

  return null;
}

function markColor(state: EditorState, markType: MarkType): TextColorValue | null {
  const { empty, $from } = state.selection;
  const mark = markType.isInSet(empty ? (state.storedMarks ?? $from.marks()) : $from.marks());

  return mark ? normalizeTextColor(mark.attrs.color) : null;
}

function setColorMark(markType: MarkType, color: TextColorValue | null): Command {
  const normalized = color == null ? null : normalizeTextColor(color);
  if (color != null && normalized == null) return () => false;

  return (state, dispatch) => {
    if (dispatch) {
      const { from, to } = state.selection;
      const tr = state.tr;

      if (normalized == null) {
        tr.removeMark(from, to, markType).removeStoredMark(markType);
      } else {
        const mark = markType.create({ color: normalized });
        tr.addMark(from, to, mark).removeStoredMark(markType);
        if (from === to) tr.addStoredMark(mark);
      }

      dispatch(tr);
    }

    return true;
  };
}

/** Applies a named or hex text color, or removes the mark when passed `null`. */
export const setTextColor = (color: TextColorValue | null): Command =>
  setColorMark(textColor, color);

/** Applies a named or hex highlight color, or removes the mark when passed `null`. */
export const setHighlight = (color: TextColorValue | null): Command =>
  setColorMark(highlight, color);

export function getTextColor(state: EditorState): TextColorValue | null {
  return markColor(state, textColor);
}

export function getHighlight(state: EditorState): TextColorValue | null {
  return markColor(state, highlight);
}

export interface LinkOptions {
  href: string;
  title?: string | null;
  target?: string | null;
  rel?: string | null;
  /** Text inserted when the selection is empty. Defaults to the URL. */
  text?: string | null;
}

export interface LinkAttrs {
  href: string;
  title: string | null;
  target: string | null;
  rel: string | null;
}

function linkAttrsFrom(options: LinkOptions): Record<string, unknown> {
  return {
    href: options.href,
    title: options.title ?? null,
    target: options.target ?? null,
    rel: options.rel ?? null,
  };
}

/** Adds or replaces a link on the selection. Unsafe URLs are rejected. */
export function setLink(options: LinkOptions): Command {
  return (state, dispatch) => {
    if (!isSafeUrl(options.href)) return false;

    const { from, to, empty } = state.selection;
    const attrs = linkAttrsFrom(options);

    if (empty) {
      const text = options.text?.trim();
      if (!text) {
        if (dispatch) dispatch(state.tr.addStoredMark(link.create(attrs)));
        return true;
      }

      if (dispatch) {
        const tr = state.tr.insertText(text, from, to);
        tr.addMark(from, from + text.length, link.create(attrs));
        tr.removeStoredMark(link);
        dispatch(tr.scrollIntoView());
      }

      return true;
    }

    if (dispatch) dispatch(state.tr.addMark(from, to, link.create(attrs)).removeStoredMark(link));

    return true;
  };
}

/** Removes the link mark from the selection or from the cursor. */
export const removeLink: Command = (state, dispatch) => {
  const { from, to } = state.selection;

  if (dispatch) {
    dispatch(state.tr.removeMark(from, to, link).removeStoredMark(link));
  }

  return true;
};

function linkAttrs(mark: Mark): LinkAttrs {
  return {
    href: String(mark.attrs.href),
    title: mark.attrs.title,
    target: mark.attrs.target,
    rel: mark.attrs.rel,
  };
}

/** Returns the link at the cursor or selection, if any. */
export function getLink(state: EditorState): LinkAttrs | null {
  const { empty, from, to, $from } = state.selection;

  if (!empty) {
    let found: Mark | null = null;

    state.doc.nodesBetween(from, to, (node) => {
      if (found || !node.isInline) return;
      found = link.isInSet(node.marks) ?? null;
      return found ? false : undefined;
    });

    if (found) return linkAttrs(found);
  }

  const adjacent = $from.nodeAfter ?? $from.nodeBefore;
  const adjacentMark = adjacent ? link.isInSet(adjacent.marks) : null;
  if (adjacentMark) return linkAttrs(adjacentMark);

  const mark = link.isInSet(state.storedMarks ?? $from.marks());
  return mark ? linkAttrs(mark) : null;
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

export interface InsertTableFromCsvOptions extends CsvParseOptions {
  /** Render the first record as a header row. Defaults to true. */
  withHeaderRow?: boolean;
}

function cellFromText(schema: Schema, text: string): PMNode {
  const paragraph = schema.nodes.paragraph!;
  const lines = text.split(/\r\n|\r|\n/);

  return schema.nodes.table_cell!.create(
    undefined,
    lines.map((line) =>
      line ? paragraph.create(undefined, schema.text(line)) : paragraph.createAndFill()!,
    ),
  );
}

function headerCellFromText(schema: Schema, text: string): PMNode {
  const paragraph = schema.nodes.paragraph!;
  const lines = text.split(/\r\n|\r|\n/);

  return schema.nodes.table_header!.create(
    undefined,
    lines.map((line) =>
      line ? paragraph.create(undefined, schema.text(line)) : paragraph.createAndFill()!,
    ),
  );
}

/** Builds a table node from parsed CSV rows, padding short records to the widest row. */
export function createTableFromCsv(
  schema: Schema,
  csv: string,
  options: InsertTableFromCsvOptions = {},
): PMNode | null {
  const { delimiter, withHeaderRow = true } = options;
  const rows = parseCsv(csv, { delimiter });
  if (rows.length === 0) return null;

  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (width === 0) return null;

  const rowType = schema.nodes.table_row!;
  const rowNodes = rows.map((record, rowIndex) => {
    const cells: PMNode[] = [];

    for (let column = 0; column < width; column += 1) {
      const text = record[column] ?? '';
      cells.push(
        withHeaderRow && rowIndex === 0
          ? headerCellFromText(schema, text)
          : cellFromText(schema, text),
      );
    }

    return rowType.create(undefined, cells);
  });

  return schema.nodes.table!.create(undefined, rowNodes);
}

/** Inserts a table built from CSV (or semicolon/tab-separated) text. */
export function insertTableFromCsv(csv: string, options: InsertTableFromCsvOptions = {}): Command {
  return (state, dispatch) => {
    let node: PMNode | null;

    try {
      node = createTableFromCsv(state.schema, csv, options);
    } catch {
      return false;
    }

    if (!node) return false;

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
  alignment?: ImageAlignment | null;
  float?: ImageFloat | null;
  srcset?: string | null;
  sizes?: string | null;
  loading?: ImageLoading | null;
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
    alignment: isImageAlignment(options.alignment) ? options.alignment : null,
    float: isImageFloat(options.float) ? options.float : null,
    srcset: optionalText(options.srcset),
    sizes: optionalText(options.sizes),
    loading: isImageLoading(options.loading) ? options.loading : null,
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
  if (attrs.alignment !== undefined) {
    patch.alignment = isImageAlignment(attrs.alignment) ? attrs.alignment : null;
  }
  if (attrs.float !== undefined) {
    patch.float = isImageFloat(attrs.float) ? attrs.float : null;
  }
  if (attrs.srcset !== undefined) patch.srcset = optionalText(attrs.srcset);
  if (attrs.sizes !== undefined) patch.sizes = optionalText(attrs.sizes);
  if (attrs.loading !== undefined) {
    patch.loading = isImageLoading(attrs.loading) ? attrs.loading : null;
  }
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
    const src = normalizeImageUrl(options.src);
    if (!src) return false;

    const imageType = state.schema.nodes.image;
    if (!imageType) return false;

    if (dispatch) {
      const node = imageType.create(imageAttrsFrom({ ...options, src }));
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
    let normalized = attrs;
    if (attrs.src !== undefined) {
      const src = normalizeImageUrl(attrs.src);
      if (!src) return false;
      normalized = { ...attrs, src };
    }

    const found = findImage(state, uploadId);
    if (!found) return false;

    if (dispatch) {
      const patch = imagePatchFrom(normalized);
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

interface ImageFigureContext {
  pos: number;
  node: PMNode;
  $pos: ReturnType<EditorState['doc']['resolve']>;
  figure: PMNode | null;
  figureDepth: number;
}

function imageFigureContext(state: EditorState): ImageFigureContext | null {
  const found = findImage(state);
  if (!found) return null;

  const $pos = state.doc.resolve(found.pos);
  let figureDepth = -1;

  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if ($pos.node(depth).type.name === 'figure') {
      figureDepth = depth;
      break;
    }
  }

  return {
    ...found,
    $pos,
    figure: figureDepth > 0 ? $pos.node(figureDepth) : null,
    figureDepth,
  };
}

function figureCaption(figure: PMNode): { node: PMNode; offset: number } | null {
  let caption: { node: PMNode; offset: number } | null = null;

  figure.forEach((child, offset) => {
    if (!caption && child.type.name === 'figcaption') caption = { node: child, offset };
  });

  return caption;
}

/** Wraps the selected image in a `<figure>` with an editable `<figcaption>`. */
export function wrapImageInFigure(caption = ''): Command {
  return (state, dispatch) => {
    const context = imageFigureContext(state);
    if (!context || context.figure) return false;

    const { node, $pos } = context;
    const paragraph = $pos.parent;
    const figureType = state.schema.nodes.figure;
    const captionType = state.schema.nodes.figcaption;
    if (paragraph.type.name !== 'paragraph' || !figureType || !captionType) return false;

    const offset = $pos.parentOffset;
    const before = paragraph.content.cut(0, offset);
    const after = paragraph.content.cut(offset + node.nodeSize);
    const paragraphStart = $pos.before($pos.depth);
    const paragraphEnd = $pos.after($pos.depth);
    const blocks: PMNode[] = [];

    if (before.size) blocks.push(paragraph.type.create(paragraph.attrs, before));

    const captioned = node.attrs.float ? node.type.create({ ...node.attrs, float: null }) : node;
    const imageParagraph = paragraph.type.create(paragraph.attrs, captioned);
    const captionNode = captionType.create(null, caption ? state.schema.text(caption) : undefined);
    blocks.push(figureType.create(null, [imageParagraph, captionNode]));

    if (after.size) blocks.push(paragraph.type.create(paragraph.attrs, after));

    if (dispatch) {
      const tr = state.tr.replaceWith(paragraphStart, paragraphEnd, blocks);
      const figureStart = paragraphStart + (before.size ? before.size + 2 : 0);
      const captionStart = figureStart + 1 + imageParagraph.nodeSize + 1;
      tr.setSelection(TextSelection.near(tr.doc.resolve(captionStart)));
      dispatch(tr.scrollIntoView());
    }

    return true;
  };
}

/** Removes the `<figure>` wrapper and turns the caption into a normal paragraph. */
export function unwrapImageFigure(): Command {
  return (state, dispatch) => {
    const context = imageFigureContext(state);
    if (!context?.figure || context.figureDepth < 1) return false;

    const { figure, figureDepth, $pos, pos } = context;
    const paragraphType = state.schema.nodes.paragraph;
    if (!paragraphType) return false;

    const figureStart = $pos.before(figureDepth);
    const figureEnd = $pos.after(figureDepth);
    const blocks: PMNode[] = [];
    const caption = figureCaption(figure);

    figure.forEach((child) => {
      if (child.type.name !== 'figcaption') blocks.push(child);
    });

    if (caption && caption.node.content.size > 0) {
      blocks.push(paragraphType.create(null, caption.node.content));
    }
    if (blocks.length === 0) blocks.push(paragraphType.create());

    if (dispatch) {
      const tr = state.tr.replaceWith(figureStart, figureEnd, blocks);
      tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(pos))));
      dispatch(tr);
    }

    return true;
  };
}

/** Adds or removes the figure caption on the selected image. */
export const toggleImageCaption: Command = (state, dispatch, view) =>
  imageFigureContext(state)?.figure
    ? unwrapImageFigure()(state, dispatch, view)
    : wrapImageInFigure()(state, dispatch, view);

/** Sets the selected image's caption, wrapping it in a figure when needed. */
export function setImageCaption(caption: string): Command {
  return (state, dispatch) => {
    const context = imageFigureContext(state);
    if (!context) return false;
    if (!context.figure) return wrapImageInFigure(caption)(state, dispatch);

    const captionType = state.schema.nodes.figcaption;
    if (!captionType) return false;

    const { figure, figureDepth, $pos } = context;
    const existing = figureCaption(figure);
    const figureStart = $pos.before(figureDepth);
    const figureEnd = $pos.after(figureDepth);
    const content = caption ? state.schema.text(caption) : undefined;

    if (dispatch) {
      const tr = state.tr;

      if (existing) {
        const captionStart = figureStart + 1 + existing.offset;
        tr.replaceWith(captionStart + 1, captionStart + existing.node.nodeSize - 1, content ?? []);
      } else {
        tr.insert(figureEnd - 1, captionType.create(null, content));
      }

      dispatch(tr.scrollIntoView());
    }

    return true;
  };
}

/** Returns the caption of the selected image, or `null` when it has no figure. */
export function getImageCaption(state: EditorState): string | null {
  const context = imageFigureContext(state);
  if (!context?.figure) return null;

  return figureCaption(context.figure)?.node.textContent ?? '';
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
export const tableToggleHeaderColumn: Command = toggleHeaderColumn;
export const tableToggleHeaderCell: Command = toggleHeaderCell;

/** Sets the horizontal alignment of every cell in the current selection. */
export function setTableCellAlignment(value: CellAlign | null): Command {
  if (value !== null && !isCellAlign(value)) return () => false;
  return setCellAttr('horizontalAlign', value);
}

/** Sets the vertical alignment of every cell in the current selection. */
export function setTableCellVerticalAlignment(value: CellVAlign | null): Command {
  if (value !== null && !isCellVAlign(value)) return () => false;
  return setCellAttr('verticalAlign', value);
}

/** Sets a named background color on every cell in the current selection. */
export function setTableCellBackground(value: ColorValue | null): Command {
  if (value !== null && !isColorValue(value)) return () => false;
  return setCellAttr('background', value);
}

/** Sets the border emphasis of every cell in the current selection. */
export function setTableCellBorder(value: CellBorder | null): Command {
  if (value !== null && !isCellBorder(value)) return () => false;
  return setCellAttr('border', value);
}

export interface TableStyleOptions {
  bordered?: boolean;
  striped?: boolean;
  compact?: boolean;
}

export type TableStyleFlag = 'bordered' | 'striped' | 'compact';

/** Applies the named table presentation flags to the table at the cursor. */
export function setTableStyle(options: TableStyleOptions): Command {
  return (state, dispatch) => {
    const found = findTable(state.selection.$from);
    if (!found) return false;

    const patch: Record<string, boolean> = {};
    if (typeof options.bordered === 'boolean') patch.bordered = options.bordered;
    if (typeof options.striped === 'boolean') patch.striped = options.striped;
    if (typeof options.compact === 'boolean') patch.compact = options.compact;
    if (Object.keys(patch).length === 0) return false;

    if (dispatch) {
      dispatch(state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, ...patch }));
    }

    return true;
  };
}

/** Flips one table presentation flag such as `striped`. */
export function toggleTableStyle(flag: TableStyleFlag): Command {
  return (state, dispatch) => {
    const found = findTable(state.selection.$from);
    if (!found) return false;

    const next = !found.node.attrs[flag];
    if (dispatch) {
      dispatch(state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, [flag]: next }));
    }

    return true;
  };
}

/** Returns the caption of the table at the cursor, or null. */
export function getTableCaption(state: EditorState): string | null {
  const found = findTable(state.selection.$from);
  const caption = found?.node.attrs.caption;

  return typeof caption === 'string' && caption.trim() ? caption : null;
}

/** Sets or clears the plain-text caption of the table at the cursor. */
export function setTableCaption(caption: string | null): Command {
  return (state, dispatch) => {
    const found = findTable(state.selection.$from);
    if (!found) return false;

    const next = typeof caption === 'string' && caption.trim() ? caption.trim() : null;
    if (found.node.attrs.caption === next) return false;

    if (dispatch) {
      dispatch(
        state.tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, caption: next }),
      );
    }

    return true;
  };
}

/** Gives every column the same width, preserving the table's total width. */
export const tableDistributeColumns: Command = (state, dispatch) => {
  const found = findTable(state.selection.$from);
  if (!found) return false;

  const table = found.node;
  const map = TableMap.get(table);
  if (map.width === 0) return false;

  let total = 0;
  for (let column = 0; column < map.width; column += 1) {
    let widest = 0;

    for (let row = 0; row < map.height; row += 1) {
      const cell = table.nodeAt(map.map[row * map.width + column]);
      const colwidth = cell?.attrs.colwidth;

      if (Array.isArray(colwidth)) {
        widest = Math.max(
          widest,
          colwidth.reduce((sum, width) => sum + width, 0),
        );
      }
    }

    total += widest;
  }

  const width = Math.max(24, Math.round((total || map.width * 120) / map.width));
  const transaction = state.tr;

  table.forEach((row, rowOffset) => {
    row.forEach((cell, cellOffset) => {
      const colspan = typeof cell.attrs.colspan === 'number' ? cell.attrs.colspan : 1;
      transaction.setNodeMarkup(found.start + rowOffset + 1 + cellOffset, undefined, {
        ...cell.attrs,
        colwidth: Array.from({ length: colspan }, () => width),
      });
    });
  });

  if (dispatch) dispatch(transaction);
  return true;
};

export { isInTable as isSelectionInTable };

export const undoCommand: Command = undo;
export const redoCommand: Command = redo;
