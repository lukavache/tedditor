import { commands, schema } from '@edit2/core';
import type { EditorState } from 'prosemirror-state';
import type { Edit2Editor } from './editor';

export type ToolbarCommand =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'code'
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bulletList'
  | 'orderedList'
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

export type ToolbarItem = ToolbarCommand | '|';

export const toolbarPresets = {
  minimal: ['undo', 'redo', '|', 'bold', 'italic', '|', 'h1', 'h2', 'paragraph'],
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
    '|',
    'bulletList',
    'orderedList',
    'blockquote',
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
  paragraph: { label: 'P', title: 'Paragraph' },
  h1: { label: 'H1', title: 'Heading 1', shortcut: 'Mod+Alt+1' },
  h2: { label: 'H2', title: 'Heading 2', shortcut: 'Mod+Alt+2' },
  h3: { label: 'H3', title: 'Heading 3', shortcut: 'Mod+Alt+3' },
  bulletList: { label: '•', title: 'Bullet list', shortcut: 'Mod+Shift+8' },
  orderedList: { label: '1.', title: 'Ordered list', shortcut: 'Mod+Shift+7' },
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
    case 'source':
    case 'undo':
    case 'redo':
      return false;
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

  for (const item of items) {
    if (item === '|') {
      const separator = document.createElement('span');
      separator.className = 'e2-toolbar-separator';
      separator.setAttribute('aria-hidden', 'true');
      element.append(separator);
      continue;
    }

    const config = BUTTONS[item];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'e2-button';
    button.dataset.command = item;
    button.title = config.title;
    button.setAttribute('aria-label', config.title);
    button.textContent = config.label;
    if (config.shortcut) button.setAttribute('aria-keyshortcuts', config.shortcut);

    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    button.addEventListener('click', () => {
      editor.run(item);
    });

    buttons.push({ button, command: item });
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
  };

  return {
    element,
    update,
    destroy: () => {
      element.remove();
    },
  };
}
