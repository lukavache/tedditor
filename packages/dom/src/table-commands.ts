import { commands } from '@tadditor/core';

/** Table commands shared by the floating toolbar and the right-click menu. */
export const TABLE_COMMANDS = {
  addRowBefore: commands.tableAddRowBefore,
  addRowAfter: commands.tableAddRowAfter,
  deleteRow: commands.tableDeleteRow,
  addColumnBefore: commands.tableAddColumnBefore,
  addColumnAfter: commands.tableAddColumnAfter,
  deleteColumn: commands.tableDeleteColumn,
  mergeCells: commands.tableMergeCells,
  splitCell: commands.tableSplitCell,
  toggleHeaderRow: commands.tableToggleHeaderRow,
  distributeColumns: commands.tableDistributeColumns,
  deleteTable: commands.tableDelete,
} as const;

export type TableCommandName = keyof typeof TABLE_COMMANDS;

export function isTableCommandName(value: string): value is TableCommandName {
  return value in TABLE_COMMANDS;
}

export interface TableMenuItem {
  command: TableCommandName;
  label: string;
}

export interface TableMenuGroup {
  label: string;
  items: TableMenuItem[];
}

/** Items shown by the floating toolbar and the right-click menu, grouped for display. */
export const TABLE_MENU_GROUPS: readonly TableMenuGroup[] = [
  {
    label: 'Rows',
    items: [
      { command: 'addRowBefore', label: 'Insert row above' },
      { command: 'addRowAfter', label: 'Insert row below' },
      { command: 'deleteRow', label: 'Delete row' },
    ],
  },
  {
    label: 'Columns',
    items: [
      { command: 'addColumnBefore', label: 'Insert column left' },
      { command: 'addColumnAfter', label: 'Insert column right' },
      { command: 'deleteColumn', label: 'Delete column' },
    ],
  },
  {
    label: 'Cells',
    items: [
      { command: 'mergeCells', label: 'Merge selected cells' },
      { command: 'splitCell', label: 'Split merged cell' },
    ],
  },
  {
    label: 'Table',
    items: [
      { command: 'toggleHeaderRow', label: 'Toggle header row' },
      { command: 'distributeColumns', label: 'Distribute column widths' },
      { command: 'deleteTable', label: 'Delete table' },
    ],
  },
];
