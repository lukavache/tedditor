import {
  type AlignmentValue,
  COLOR_VALUES,
  commands,
  normalizeTextColor,
  schema,
} from '@tedditor/core';
import type { EditorState } from 'prosemirror-state';
import type { TedditorEditor } from './editor';
import { createSpacingPopover, type SpacingPopoverHandle } from './spacing-popover';
import { createTablePicker, type TablePickerHandle } from './table-picker';
import { createToolbarIcon } from './toolbar-icons';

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
  | 'splitCell'
  | 'headerRow'
  | 'headerColumn'
  | 'distributeColumns'
  | 'striped'
  | 'bordered'
  | 'compact'
  | 'deleteTable'
  | 'spacing'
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

/**
 * A plugin-contributed toolbar button. `isActive` drives `aria-pressed`, `isEnabled` drives the
 * disabled state, and `run` executes against the live editor.
 */
export interface ToolbarButtonItem {
  type: 'button';
  /** Stable identifier, also exposed as `data-command`. */
  name: string;
  /** Accessible label and tooltip. */
  title: string;
  /** Visible text. Defaults to `title`. */
  label?: string;
  isActive?(state: EditorState): boolean;
  isEnabled?(state: EditorState): boolean;
  run(editor: TedditorEditor): void;
}

/** A DOM-first toolbar slot for controls the built-in item model cannot express. */
export interface ToolbarRenderItem {
  type: 'render';
  name: string;
  render(editor: TedditorEditor): HTMLElement;
}

/** Select tokens may be passed either as a string (`'align'`) or as an object. */
export type ToolbarItem =
  | ToolbarCommand
  | ToolbarSelectName
  | '|'
  | ToolbarSelectItem
  | ToolbarButtonItem
  | ToolbarRenderItem;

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
    'spacing',
    '|',
    'image',
    'table',
    'addRow',
    'addColumn',
    'deleteRow',
    'deleteColumn',
    'mergeCells',
    'splitCell',
    'headerRow',
    'headerColumn',
    'distributeColumns',
    'striped',
    'bordered',
    'compact',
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
  'splitCell',
  'headerRow',
  'headerColumn',
  'distributeColumns',
  'striped',
  'bordered',
  'compact',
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
  deleteRow: { label: '- Row', title: 'Delete row' },
  deleteColumn: { label: '- Col', title: 'Delete column' },
  mergeCells: { label: 'Merge', title: 'Merge selected cells' },
  splitCell: { label: 'Split', title: 'Split the merged cell' },
  headerRow: { label: 'Header row', title: 'Toggle header row' },
  headerColumn: { label: 'Header col', title: 'Toggle header column' },
  distributeColumns: { label: 'Even cols', title: 'Distribute column widths evenly' },
  striped: { label: 'Striped', title: 'Toggle striped rows' },
  bordered: { label: 'Bordered', title: 'Toggle a stronger outer border' },
  compact: { label: 'Compact', title: 'Toggle compact cell padding' },
  deleteTable: { label: 'Delete table', title: 'Delete table' },
  spacing: { label: 'Spacing', title: 'Margin and padding' },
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

function tableFlagActive(state: EditorState, flag: string): boolean {
  const { $from } = state.selection;

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === 'table') return Boolean(node.attrs[flag]);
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

/** All tokens accepted in a toolbar array, used by config validation. */
const TOOLBAR_TOKENS = new Set<string>([...Object.keys(BUTTONS), ...SELECT_NAMES, '|']);

export function isToolbarItem(value: unknown): value is ToolbarItem {
  if (typeof value === 'string') return TOOLBAR_TOKENS.has(value);
  if (!value || typeof value !== 'object') return false;

  const item = value as Record<string, unknown>;

  if (item.type === 'select') {
    return typeof item.name === 'string' && isSelectName(item.name);
  }

  if (item.type === 'button') {
    return (
      typeof item.name === 'string' &&
      item.name.trim().length > 0 &&
      typeof item.title === 'string' &&
      (item.label === undefined || typeof item.label === 'string') &&
      typeof item.run === 'function' &&
      (item.isActive === undefined || typeof item.isActive === 'function') &&
      (item.isEnabled === undefined || typeof item.isEnabled === 'function')
    );
  }

  if (item.type === 'render') {
    return (
      typeof item.name === 'string' &&
      item.name.trim().length > 0 &&
      typeof item.render === 'function'
    );
  }

  return false;
}

export function isCommandActive(state: EditorState, command: ToolbarCommand): boolean {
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
    case 'splitCell':
    case 'headerRow':
    case 'headerColumn':
    case 'distributeColumns':
      return false;
    case 'striped':
      return tableFlagActive(state, 'striped');
    case 'bordered':
      return tableFlagActive(state, 'bordered');
    case 'compact':
      return tableFlagActive(state, 'compact');
    case 'deleteTable':
    case 'clearFormatting':
    case 'spacing':
    case 'source':
    case 'undo':
    case 'redo':
      return false;
  }
}

function applySelect(editor: TedditorEditor, name: ToolbarSelectName, value: string): void {
  switch (name) {
    case 'align':
      editor.setAlignment(value ? (value as AlignmentValue) : null);
      break;
    case 'color':
      editor.setColor(normalizeTextColor(value));
      break;
    case 'highlight':
      editor.setHighlight(normalizeTextColor(value));
      break;
  }
}

/**
 * Applies a live color-picker value without focusing the editor. Focusing on every `input` event can
 * dismiss the native color dialog before the user finishes picking.
 */
function applyCustomColor(
  editor: TedditorEditor,
  name: 'color' | 'highlight',
  value: string,
): void {
  const color = normalizeTextColor(value);
  const command = name === 'color' ? commands.setTextColor(color) : commands.setHighlight(color);
  command(editor.state, editor.view.dispatch, editor.view);
}

function selectValue(editor: TedditorEditor, name: ToolbarSelectName): string {
  switch (name) {
    case 'align':
      return editor.getAlignment() ?? '';
    case 'color':
      return editor.getColor() ?? '';
    case 'highlight':
      return editor.getHighlight() ?? '';
  }
}

/** Expands a hex color to the six-digit form `<input type="color">` expects. */
function inputHex(value: string): string | null {
  if (!/^#[0-9a-f]{3,8}$/i.test(value)) return null;

  const hex = value.slice(1).toLowerCase();
  if (hex.length === 3 || hex.length === 4) {
    return `#${[...hex.slice(0, 3)].map((character) => character + character).join('')}`;
  }

  return `#${hex.slice(0, 6)}`;
}

function colorInputValue(
  editor: TedditorEditor,
  name: 'color' | 'highlight',
  value: string,
): string {
  const direct = value ? inputHex(value) : null;
  if (direct) return direct;

  if (value && typeof getComputedStyle === 'function') {
    const property = name === 'color' ? `--td-color-${value}` : `--td-highlight-${value}`;
    const resolved = inputHex(getComputedStyle(editor.root).getPropertyValue(property).trim());
    if (resolved) return resolved;
  }

  return name === 'color' ? '#000000' : '#ffff00';
}

function syncSelectValue(select: HTMLSelectElement, value: string, customLabel: string): void {
  for (const option of select.querySelectorAll<HTMLOptionElement>('option[data-custom]')) {
    option.remove();
  }

  if (value.startsWith('#')) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = customLabel;
    option.dataset.custom = '';
    select.append(option);
  }

  select.value = value;
}

export interface Toolbar {
  element: HTMLElement;
  /** Updates pressed/disabled/hidden states. `sourceActive` reflects source mode. */
  update(sourceActive?: boolean): void;
  destroy(): void;
}

/** Below this width the toolbar collapses trailing items into a More menu. */
const COLLAPSE_WIDTH = 560;

const FOCUSABLE = 'button, select, input';

export function createToolbar(editor: TedditorEditor, items: ToolbarItem[]): Toolbar {
  const element = document.createElement('div');
  element.className = 'td-toolbar';
  element.setAttribute('role', 'toolbar');
  element.setAttribute('aria-label', editor.t('toolbar.ariaLabel'));

  const row = document.createElement('div');
  row.className = 'td-toolbar-row';
  element.append(row);

  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'td-button td-toolbar-more';
  const moreGlyph = document.createElement('span');
  moreGlyph.setAttribute('aria-hidden', 'true');
  moreGlyph.textContent = '⋯';
  more.append(moreGlyph);
  more.title = editor.t('toolbar.more');
  more.setAttribute('aria-label', editor.t('toolbar.more'));
  more.setAttribute('aria-haspopup', 'true');
  more.setAttribute('aria-expanded', 'false');
  more.hidden = true;
  element.append(more);

  const overflow = document.createElement('div');
  overflow.className = 'td-toolbar-overflow';
  overflow.setAttribute('role', 'group');
  overflow.setAttribute('aria-label', editor.t('toolbar.more'));
  overflow.hidden = true;
  element.append(overflow);

  const buttons: Array<{ button: HTMLButtonElement; command: ToolbarCommand }> = [];
  const customButtons: Array<{ button: HTMLButtonElement; item: ToolbarButtonItem }> = [];
  const selects: Array<{ select: HTMLSelectElement; name: ToolbarSelectName }> = [];
  const colorInputs: Array<{ input: HTMLInputElement; name: 'color' | 'highlight' }> = [];
  const entries: Array<{ element: HTMLElement; separator: boolean }> = [];
  let tablePicker: TablePickerHandle | null = null;
  let spacingPopover: SpacingPopoverHandle | null = null;

  for (const item of items) {
    if (item === '|') {
      const separator = document.createElement('span');
      separator.className = 'td-toolbar-separator';
      separator.setAttribute('aria-hidden', 'true');
      row.append(separator);
      entries.push({ element: separator, separator: true });
      continue;
    }

    const normalized: Exclude<ToolbarItem, string> | ToolbarCommand =
      typeof item === 'string' && isSelectName(item) ? { type: 'select', name: item } : item;

    if (typeof normalized === 'object' && normalized.type === 'render') {
      const rendered = normalized.render(editor);
      rendered.dataset.slot = normalized.name;
      row.append(rendered);
      entries.push({ element: rendered, separator: false });
      continue;
    }

    if (typeof normalized === 'object' && normalized.type === 'button') {
      const custom = normalized;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-button';
      button.dataset.command = custom.name;
      button.title = custom.title;

      const visible = custom.label ?? custom.title;
      button.setAttribute(
        'aria-label',
        visible === custom.title ? custom.title : `${visible} — ${custom.title}`,
      );
      button.textContent = visible;

      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
      });
      button.addEventListener('click', () => {
        closeOverflow();
        custom.run(editor);
      });

      customButtons.push({ button, item: custom });
      row.append(button);
      entries.push({ element: button, separator: false });
      continue;
    }

    if (typeof normalized === 'object') {
      const config = SELECTS[normalized.name];
      const wrapper = document.createElement('span');
      wrapper.className = 'td-color-control';
      wrapper.dataset.selectControl = normalized.name;

      const select = document.createElement('select');
      select.className = 'td-select';
      select.dataset.select = normalized.name;
      select.setAttribute('aria-label', editor.t(`select.${normalized.name}`));
      select.title = editor.t(`select.${normalized.name}`);

      for (const option of config.options) {
        const elementOption = document.createElement('option');
        elementOption.value = option.value;
        elementOption.textContent =
          normalized.name === 'align'
            ? editor.t(`select.align.${option.value || 'default'}`)
            : option.value
              ? editor.t(`color.${option.value}`)
              : editor.t('option.default');
        select.append(elementOption);
      }

      select.addEventListener('change', () => {
        applySelect(editor, normalized.name, select.value);
      });

      wrapper.append(select);

      if (normalized.name === 'color' || normalized.name === 'highlight') {
        const colorName = normalized.name;
        const input = document.createElement('input');
        input.type = 'color';
        input.className = 'td-color-input';
        input.dataset.colorInput = colorName;
        input.setAttribute(
          'aria-label',
          editor.t('option.customColorLabel', {
            name: editor.t(`select.${normalized.name}`).toLowerCase(),
          }),
        );
        input.title = input.getAttribute('aria-label') ?? '';
        input.addEventListener('input', () => {
          applyCustomColor(editor, colorName, input.value);
        });

        wrapper.append(input);
        colorInputs.push({ input, name: colorName });
      }

      selects.push({ select, name: normalized.name });
      row.append(wrapper);
      entries.push({ element: wrapper, separator: false });
      continue;
    }

    const config = BUTTONS[normalized];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'td-button';
    button.dataset.command = normalized;
    const name = editor.t(`command.${normalized}`);
    button.title = name;
    const icon = createToolbarIcon(button.ownerDocument, normalized);
    if (icon) {
      button.setAttribute('aria-label', name);
      button.append(icon);
    } else {
      // Keep any visible text in the accessible name (WCAG 2.5.3).
      button.setAttribute('aria-label', config.label === name ? name : `${config.label} — ${name}`);
      button.textContent = config.label;
    }
    if (config.shortcut) button.setAttribute('aria-keyshortcuts', config.shortcut);

    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    button.addEventListener('click', () => {
      closeOverflow();

      if (normalized === 'table') {
        if (!tablePicker) {
          tablePicker = createTablePicker({
            root: editor.root,
            onSelect: (rows, cols) => {
              editor.insertTable({ rows, cols });
            },
            onImportCsv: (text) => {
              editor.insertTableFromCsv(text);
            },
          });
          editor.root.append(tablePicker.element);
        }

        tablePicker.open(button);
        return;
      }

      if (normalized === 'spacing') {
        if (!spacingPopover) {
          spacingPopover = createSpacingPopover(editor, editor.root);
          editor.root.append(spacingPopover.element);
        }

        spacingPopover.open(button);
        return;
      }

      editor.run(normalized);
    });

    buttons.push({ button, command: normalized });
    row.append(button);
    entries.push({ element: button, separator: false });
  }

  let overflowOpen = false;
  let layoutFrame: number | null = null;

  function focusables(): HTMLElement[] {
    const scope = overflowOpen ? [row, overflow] : [row];
    const elements = scope.flatMap((scopeElement) => [
      ...scopeElement.querySelectorAll<HTMLElement>(FOCUSABLE),
    ]);

    return elements.filter(
      (control) =>
        !control.hidden &&
        !(control as HTMLButtonElement).disabled &&
        control.getAttribute('aria-hidden') !== 'true',
    );
  }

  function updateRoving(active?: HTMLElement): void {
    const available = focusables();
    const first = available[0];
    const selected = active && available.includes(active) ? active : first;

    for (const control of row.querySelectorAll<HTMLElement>(FOCUSABLE)) {
      control.tabIndex = -1;
    }
    for (const control of overflow.querySelectorAll<HTMLElement>(FOCUSABLE)) {
      control.tabIndex = -1;
    }

    if (selected) selected.tabIndex = 0;
  }

  function closeOverflow(): void {
    if (!overflowOpen) return;
    overflowOpen = false;
    overflow.hidden = true;
    more.setAttribute('aria-expanded', 'false');
    updateRoving();
  }

  function openOverflow(): void {
    if (overflowOpen || overflow.childElementCount === 0) return;
    overflowOpen = true;
    overflow.hidden = false;
    more.setAttribute('aria-expanded', 'true');
    updateRoving();
    overflow.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }

  function layout(): void {
    layoutFrame = null;
    if (row.clientWidth === 0) return;

    for (const entry of entries) row.append(entry.element);

    const collapsed = row.clientWidth < COLLAPSE_WIDTH;
    element.classList.toggle('td-toolbar--collapsed', collapsed);

    if (!collapsed) {
      closeOverflow();
      more.hidden = true;
      updateRoving();
      return;
    }

    let index = entries.length;

    while (index > 1 && row.scrollWidth > row.clientWidth + 1) {
      index -= 1;
      const entry = entries[index];
      if (!entry) break;
      overflow.prepend(entry.element);
    }

    const hasOverflow = overflow.childElementCount > 0;
    more.hidden = !hasOverflow;
    if (!hasOverflow) closeOverflow();
    updateRoving();
  }

  function queueLayout(): void {
    if (layoutFrame !== null) return;

    if (typeof requestAnimationFrame === 'function') {
      layoutFrame = requestAnimationFrame(layout);
    } else {
      layout();
    }
  }

  more.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });
  more.addEventListener('click', () => {
    if (overflowOpen) {
      closeOverflow();
    } else {
      openOverflow();
    }
  });

  element.addEventListener('keydown', (event) => {
    const control = (event.target as HTMLElement | null)?.closest<HTMLElement>(FOCUSABLE);
    if (!control) return;

    if (event.key === 'Escape' && overflowOpen) {
      event.preventDefault();
      closeOverflow();
      more.focus();
      return;
    }

    // Keep vertical navigation and selection keys native to the dropdown.
    if (control instanceof HTMLSelectElement && !['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      return;
    }

    const available = focusables();
    const current = available.indexOf(control);
    if (current === -1) return;

    let next: HTMLElement | undefined;
    if (event.key === 'ArrowRight') next = available[(current + 1) % available.length];
    if (event.key === 'ArrowLeft')
      next = available[(current - 1 + available.length) % available.length];
    if (event.key === 'Home') next = available[0];
    if (event.key === 'End') next = available[available.length - 1];

    if (next) {
      event.preventDefault();
      updateRoving(next);
      next.focus();
    }
  });

  element.addEventListener('focusin', (event) => {
    const control = (event.target as HTMLElement | null)?.closest<HTMLElement>(FOCUSABLE);
    if (control) updateRoving(control);
  });

  const onDocumentPointerDown = (event: Event) => {
    if (!overflowOpen) return;
    if (event.target instanceof Node && element.contains(event.target)) return;
    closeOverflow();
  };
  document.addEventListener('pointerdown', onDocumentPointerDown);

  const onWindowResize = () => queueLayout();
  window.addEventListener('resize', onWindowResize);

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => queueLayout());
    observer.observe(element);
  }

  const update = (sourceActive = false) => {
    const inTable = commands.isSelectionInTable(editor.state);

    for (const { button, command } of buttons) {
      const pressed = command === 'source' ? sourceActive : isCommandActive(editor.state, command);

      button.setAttribute('aria-pressed', String(pressed));
      if (TABLE_COMMANDS.has(command)) button.hidden = !inTable;
      button.disabled = command !== 'source' && (sourceActive || editor.isReadOnly);
    }

    for (const { button, item } of customButtons) {
      const pressed = item.isActive?.(editor.state) ?? false;
      const enabled = item.isEnabled?.(editor.state) ?? true;

      button.setAttribute('aria-pressed', String(pressed));
      button.disabled = !enabled || sourceActive || editor.isReadOnly;
    }

    for (const { select, name } of selects) {
      const value = selectValue(editor, name);
      syncSelectValue(select, value, editor.t('option.customColor', { value }));
      select.disabled = sourceActive || editor.isReadOnly;
    }

    for (const { input, name } of colorInputs) {
      input.value = colorInputValue(editor, name, selectValue(editor, name));
      input.disabled = sourceActive || editor.isReadOnly;
    }

    // Table commands appear and disappear, which changes how much fits in the row.
    if (layoutFrame === null) queueLayout();
  };

  updateRoving();

  return {
    element,
    update,
    destroy: () => {
      if (layoutFrame !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(layoutFrame);
      }
      observer?.disconnect();
      window.removeEventListener('resize', onWindowResize);
      document.removeEventListener('pointerdown', onDocumentPointerDown);
      tablePicker?.destroy();
      spacingPopover?.destroy();
      element.remove();
    },
  };
}
