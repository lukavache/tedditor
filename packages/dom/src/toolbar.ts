import { type AlignmentValue, COLOR_VALUES, type ColorValue, commands, schema } from '@edit2/core';
import type { EditorState } from 'prosemirror-state';
import type { Edit2Editor } from './editor';

export type ToolbarCommand =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'code'
  | 'link'
  | 'superscript'
  | 'subscript'
  | 'clearFormatting'
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'blockquote'
  | 'image'
  | 'table'
  | 'addRow'
  | 'addColumn'
  | 'deleteRow'
  | 'deleteColumn'
  | 'mergeCells'
  | 'deleteTable'
  | 'source'
  | 'undo'
  | 'redo';

export type ToolbarSelectName = 'align' | 'color' | 'highlight';

const SELECT_NAMES: readonly ToolbarSelectName[] = ['align', 'color', 'highlight'];

function isSelectName(value: string): value is ToolbarSelectName {
  return (SELECT_NAMES as readonly string[]).includes(value);
}

export interface ToolbarSelectItem {
  type: 'select';
  name: ToolbarSelectName;
}

/** Select tokens may be passed either as a string (`'align'`) or as an object. */
export type ToolbarItem = ToolbarCommand | ToolbarSelectName | '|' | ToolbarSelectItem;

export const toolbarPresets = {
  minimal: ['undo', 'redo', '|', 'bold', 'italic', '|', 'link', '|', 'h1', 'h2', 'paragraph'],
  full: [
    'undo',
    'redo',
    '|',
    'paragraph',
    'h1',
    'h2',
    'h3',
    '|',
    'bold',
    'italic',
    'underline',
    'strike',
    'code',
    'superscript',
    'subscript',
    '|',
    'link',
    'bulletList',
    'orderedList',
    'taskList',
    'blockquote',
    '|',
    { type: 'select', name: 'align' },
    { type: 'select', name: 'color' },
    { type: 'select', name: 'highlight' },
    'clearFormatting',
    '|',
    'image',
    'table',
    'addRow',
    'addColumn',
    'deleteRow',
    'deleteColumn',
    'mergeCells',
    'deleteTable',
    '|',
    'source',
  ],
} satisfies Record<string, ToolbarItem[]>;

/** Commands that only make sense while the cursor is inside a table. */
const TABLE_COMMANDS = new Set<ToolbarCommand>([
  'addRow',
  'addColumn',
  'deleteRow',
  'deleteColumn',
  'mergeCells',
  'deleteTable',
]);

interface ButtonConfig {
  label: string;
  title: string;
  shortcut?: string;
}

const BUTTONS: Record<ToolbarCommand, ButtonConfig> = {
  bold: { label: 'B', title: 'Bold', shortcut: 'Mod+B' },
  italic: { label: 'I', title: 'Italic', shortcut: 'Mod+I' },
  underline: { label: 'U', title: 'Underline', shortcut: 'Mod+U' },
  strike: { label: 'S', title: 'Strikethrough' },
  code: { label: '</>', title: 'Inline code' },
  link: { label: 'Link', title: 'Insert or edit link' },
  superscript: { label: 'x²', title: 'Superscript', shortcut: 'Mod+Shift+.' },
  subscript: { label: 'x₂', title: 'Subscript', shortcut: 'Mod+Shift+,' },
  clearFormatting: { label: 'Clear', title: 'Clear formatting' },
  paragraph: { label: 'P', title: 'Paragraph' },
  h1: { label: 'H1', title: 'Heading 1', shortcut: 'Mod+Alt+1' },
  h2: { label: 'H2', title: 'Heading 2', shortcut: 'Mod+Alt+2' },
  h3: { label: 'H3', title: 'Heading 3', shortcut: 'Mod+Alt+3' },
  bulletList: { label: '•', title: 'Bullet list', shortcut: 'Mod+Shift+8' },
  orderedList: { label: '1.', title: 'Ordered list', shortcut: 'Mod+Shift+7' },
  taskList: { label: '☑', title: 'Task list' },
  blockquote: { label: 'Quote', title: 'Blockquote', shortcut: 'Mod+Shift+9' },
  image: { label: '▧', title: 'Insert image' },
  table: { label: '▦', title: 'Insert table' },
  addRow: { label: '+ Row', title: 'Add row below' },
  addColumn: { label: '+ Col', title: 'Add column right' },
  deleteRow: { label: '− Row', title: 'Delete row' },
  deleteColumn: { label: '− Col', title: 'Delete column' },
  mergeCells: { label: 'Merge', title: 'Merge selected cells' },
  deleteTable: { label: 'Delete table', title: 'Delete table' },
  source: { label: 'HTML', title: 'HTML source' },
  undo: { label: '↶', title: 'Undo', shortcut: 'Mod+Z' },
  redo: { label: '↷', title: 'Redo', shortcut: 'Mod+Shift+Z' },
};

interface SelectConfig {
  label: string;
  options: Array<{ value: string; label: string }>;
}

const colorOptions = [
  { value: '', label: 'Default' },
  ...COLOR_VALUES.map((color) => ({
    value: color,
    label: color[0]!.toUpperCase() + color.slice(1),
  })),
];

const SELECTS: Record<ToolbarSelectName, SelectConfig> = {
  align: {
    label: 'Alignment',
    options: [
      { value: '', label: 'Default alignment' },
      { value: 'left', label: 'Align left' },
      { value: 'center', label: 'Align center' },
      { value: 'right', label: 'Align right' },
      { value: 'justify', label: 'Justify' },
    ],
  },
  color: { label: 'Text color', options: colorOptions },
  highlight: { label: 'Highlight', options: colorOptions },
};

function markActive(state: EditorState, markName: string): boolean {
  const mark = schema.marks[markName];
  if (!mark) return false;

  const { from, to, empty, $from } = state.selection;
  if (empty) return Boolean(mark.isInSet(state.storedMarks ?? $from.marks()));
  return state.doc.rangeHasMark(from, to, mark);
}

function ancestorActive(state: EditorState, nodeName: string): boolean {
  const { $from } = state.selection;

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type === schema.nodes[nodeName]) return true;
  }

  return false;
}

function blockActive(state: EditorState, nodeName: string, attrs?: Record<string, unknown>) {
  const { $from } = state.selection;
  const node = $from.parent;

  if (node.type !== schema.nodes[nodeName]) return false;
  if (!attrs) return true;

  return Object.entries(attrs).every(([key, value]) => node.attrs[key] === value);
}

function isActive(state: EditorState, command: ToolbarCommand): boolean {
  switch (command) {
    case 'bold':
      return markActive(state, 'strong');
    case 'italic':
      return markActive(state, 'em');
    case 'underline':
      return markActive(state, 'underline');
    case 'strike':
      return markActive(state, 'strikethrough');
    case 'code':
      return markActive(state, 'code');
    case 'link':
      return markActive(state, 'link');
    case 'superscript':
      return markActive(state, 'superscript');
    case 'subscript':
      return markActive(state, 'subscript');
    case 'paragraph':
      return blockActive(state, 'paragraph');
    case 'h1':
      return blockActive(state, 'heading', { level: 1 });
    case 'h2':
      return blockActive(state, 'heading', { level: 2 });
    case 'h3':
      return blockActive(state, 'heading', { level: 3 });
    case 'bulletList':
      return ancestorActive(state, 'bullet_list');
    case 'orderedList':
      return ancestorActive(state, 'ordered_list');
    case 'taskList':
      return ancestorActive(state, 'task_list');
    case 'blockquote':
      return ancestorActive(state, 'blockquote');
    case 'image':
    case 'table':
    case 'addRow':
    case 'addColumn':
    case 'deleteRow':
    case 'deleteColumn':
    case 'mergeCells':
    case 'deleteTable':
    case 'clearFormatting':
    case 'source':
    case 'undo':
    case 'redo':
      return false;
  }
}

function applySelect(editor: Edit2Editor, name: ToolbarSelectName, value: string): void {
  switch (name) {
    case 'align':
      editor.setAlignment(value ? (value as AlignmentValue) : null);
      break;
    case 'color':
      editor.setColor(value ? (value as ColorValue) : null);
      break;
    case 'highlight':
      editor.setHighlight(value ? (value as ColorValue) : null);
      break;
  }
}

function selectValue(editor: Edit2Editor, name: ToolbarSelectName): string {
  switch (name) {
    case 'align':
      return editor.getAlignment() ?? '';
    case 'color':
      return editor.getColor() ?? '';
    case 'highlight':
      return editor.getHighlight() ?? '';
  }
}

export interface Toolbar {
  element: HTMLElement;
  /** Updates pressed/disabled/hidden states. `sourceActive` reflects source mode. */
  update(sourceActive?: boolean): void;
  destroy(): void;
}

export function createToolbar(editor: Edit2Editor, items: ToolbarItem[]): Toolbar {
  const element = document.createElement('div');
  element.className = 'e2-toolbar';
  element.setAttribute('role', 'toolbar');
  element.setAttribute('aria-label', 'Formatting');

  const buttons: Array<{ button: HTMLButtonElement; command: ToolbarCommand }> = [];
  const selects: Array<{ select: HTMLSelectElement; name: ToolbarSelectName }> = [];

  for (const item of items) {
    if (item === '|') {
      const separator = document.createElement('span');
      separator.className = 'e2-toolbar-separator';
      separator.setAttribute('aria-hidden', 'true');
      element.append(separator);
      continue;
    }

    const normalized: Exclude<ToolbarItem, string> | ToolbarCommand =
      typeof item === 'string' && isSelectName(item) ? { type: 'select', name: item } : item;

    if (typeof normalized === 'object') {
      const config = SELECTS[normalized.name];
      const select = document.createElement('select');
      select.className = 'e2-select';
      select.dataset.select = normalized.name;
      select.setAttribute('aria-label', config.label);
      select.title = config.label;

      for (const option of config.options) {
        const elementOption = document.createElement('option');
        elementOption.value = option.value;
        elementOption.textContent = option.label;
        select.append(elementOption);
      }

      select.addEventListener('change', () => {
        applySelect(editor, normalized.name, select.value);
      });

      selects.push({ select, name: normalized.name });
      element.append(select);
      continue;
    }

    const config = BUTTONS[normalized];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'e2-button';
    button.dataset.command = normalized;
    button.title = config.title;
    button.setAttribute('aria-label', config.title);
    button.textContent = config.label;
    if (config.shortcut) button.setAttribute('aria-keyshortcuts', config.shortcut);

    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    button.addEventListener('click', () => {
      editor.run(normalized);
    });

    buttons.push({ button, command: normalized });
    element.append(button);
  }

  const update = (sourceActive = false) => {
    const inTable = commands.isSelectionInTable(editor.state);

    for (const { button, command } of buttons) {
      const pressed = command === 'source' ? sourceActive : isActive(editor.state, command);

      button.setAttribute('aria-pressed', String(pressed));
      if (TABLE_COMMANDS.has(command)) button.hidden = !inTable;
      button.disabled = sourceActive && command !== 'source';
    }

    for (const { select, name } of selects) {
      select.value = selectValue(editor, name);
      select.disabled = sourceActive;
    }
  };

  return {
    element,
    update,
    destroy: () => {
      element.remove();
    },
  };
}
