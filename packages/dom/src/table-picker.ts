const MAX_ROWS = 8;
const MAX_COLUMNS = 8;

export interface TablePickerOptions {
  root: HTMLElement;
  /** Called with the chosen size; the picker closes before the callback runs. */
  onSelect: (rows: number, columns: number) => void;
  /** Called with the text of a chosen CSV file. When omitted, the import button is hidden. */
  onImportCsv?: (text: string, file: File) => void;
}

export interface TablePickerHandle {
  element: HTMLElement;
  open(anchor: HTMLElement): void;
  close(): void;
  destroy(): void;
}

/**
 * A hover-to-size grid for inserting tables, in the style of word processors. Rows and columns are
 * highlighted as the pointer or keyboard focus moves, and the label announces the current size.
 */
export function createTablePicker({
  root,
  onSelect,
  onImportCsv,
}: TablePickerOptions): TablePickerHandle {
  const element = document.createElement('div');
  element.className = 'e2-table-picker';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Insert table');

  const label = document.createElement('p');
  label.className = 'e2-table-picker__label';
  label.textContent = 'Insert table';
  element.append(label);

  const grid = document.createElement('div');
  grid.className = 'e2-table-picker__grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Table size');
  element.append(grid);

  const cells: HTMLButtonElement[] = [];
  let anchor: HTMLElement | null = null;
  let destroyed = false;

  function highlight(rows: number, columns: number): void {
    for (const cell of cells) {
      const row = Number(cell.dataset.row);
      const column = Number(cell.dataset.column);
      const active = row <= rows && column <= columns;
      cell.classList.toggle('e2-table-picker__cell--active', active);
      cell.setAttribute('aria-pressed', String(active));
    }

    label.textContent = rows > 0 && columns > 0 ? `${rows} × ${columns} table` : 'Insert table';
  }

  function pick(rows: number, columns: number): void {
    close();
    onSelect(rows, columns);
  }

  for (let row = 1; row <= MAX_ROWS; row += 1) {
    for (let column = 1; column <= MAX_COLUMNS; column += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'e2-table-picker__cell';
      cell.dataset.row = String(row);
      cell.dataset.column = String(column);
      cell.setAttribute(
        'aria-label',
        `${row} row${row === 1 ? '' : 's'} by ${column} column${column === 1 ? '' : 's'}`,
      );
      cell.addEventListener('pointerenter', () => highlight(row, column));
      cell.addEventListener('focus', () => highlight(row, column));
      cell.addEventListener('click', () => pick(row, column));
      cells.push(cell);
      grid.append(cell);
    }
  }

  element.addEventListener('pointerleave', () => highlight(0, 0));

  let importInput: HTMLInputElement | null = null;

  if (onImportCsv) {
    const footer = document.createElement('div');
    footer.className = 'e2-table-picker__footer';

    const importButton = document.createElement('button');
    importButton.type = 'button';
    importButton.className = 'e2-button e2-table-picker__import';
    importButton.textContent = 'Import CSV';
    importButton.title = 'Insert a table from a CSV file';

    importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.accept = '.csv,text/csv';
    importInput.className = 'e2-file-input';
    importInput.addEventListener('change', () => {
      const file = importInput?.files?.[0];
      importInput!.value = '';

      if (!file) return;

      void file
        .text()
        .then((text) => {
          close();
          onImportCsv(text, file);
        })
        .catch(() => {
          // Unreadable file: leave the picker open so the user can retry.
        });
    });

    importButton.addEventListener('click', () => importInput?.click());
    footer.append(importButton, importInput);
    element.append(footer);
  }

  element.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target?.classList.contains('e2-table-picker__cell')) {
      if (event.key === 'Escape') close();
      return;
    }

    const row = Number(target.dataset.row);
    const column = Number(target.dataset.column);
    let nextRow = row;
    let nextColumn = column;

    switch (event.key) {
      case 'ArrowRight':
        nextColumn = Math.min(MAX_COLUMNS, column + 1);
        break;
      case 'ArrowLeft':
        nextColumn = Math.max(1, column - 1);
        break;
      case 'ArrowDown':
        nextRow = Math.min(MAX_ROWS, row + 1);
        break;
      case 'ArrowUp':
        nextRow = Math.max(1, row - 1);
        break;
      case 'Home':
        nextColumn = 1;
        break;
      case 'End':
        nextColumn = MAX_COLUMNS;
        break;
      case 'Escape':
        event.preventDefault();
        close();
        anchor?.focus();
        return;
      default:
        return;
    }

    event.preventDefault();
    const next = cells[(nextRow - 1) * MAX_COLUMNS + (nextColumn - 1)];
    next?.focus();
    highlight(nextRow, nextColumn);
  });

  function position(target: HTMLElement): void {
    const rootRect = root.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    element.style.left = `${Math.max(0, rect.left - rootRect.left)}px`;
    element.style.top = `${rect.bottom - rootRect.top + 4}px`;
  }

  function close(): void {
    element.hidden = true;
    anchor = null;
    document.removeEventListener('pointerdown', handleOutside, true);
  }

  function handleOutside(event: PointerEvent): void {
    const target = event.target as Node | null;
    if (!target || element.contains(target) || anchor?.contains(target)) return;
    close();
  }

  function open(target: HTMLElement): void {
    if (destroyed) return;
    if (!element.hidden && anchor === target) {
      close();
      return;
    }

    anchor = target;
    element.hidden = false;
    position(target);
    highlight(0, 0);
    // The picker is a popover: the first cell receives focus so arrow keys work immediately.
    cells[0]?.focus();
    document.addEventListener('pointerdown', handleOutside, true);
  }

  function destroy(): void {
    destroyed = true;
    close();
    element.remove();
  }

  return { element, open, close, destroy };
}
