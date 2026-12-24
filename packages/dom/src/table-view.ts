import type { Node as PMNode } from 'prosemirror-model';
import { TableMap, TableView } from 'prosemirror-tables';
import type { EditorView, ViewMutationRecord } from 'prosemirror-view';

const MIN_COLUMN_WIDTH = 64;
const MIN_TABLE_HEIGHT = 32;

export const DEFAULT_TABLE_COLUMN_WIDTH = 100;

export function applyTableHeight(table: HTMLTableElement, node: PMNode): void {
  const height = node.attrs.height;
  table.style.height = Number.isSafeInteger(height) && height > 0 ? `${height}px` : '';
}

function scaleColumns(widths: number[], delta: number): number[] {
  const total = widths.reduce((sum, width) => sum + width, 0);
  const scale = Math.max(0, total + delta) / total;
  return widths.map((width) => Math.max(MIN_COLUMN_WIDTH, Math.round(width * scale)));
}

export class ResizableTableView extends TableView {
  private readonly handle: HTMLButtonElement;
  private readonly observer: ResizeObserver | undefined;
  private drag?: {
    pointer: number;
    node: PMNode;
    x: number;
    y: number;
    widths: number[];
    height: number;
  };

  constructor(
    node: PMNode,
    private readonly view: EditorView,
    private readonly getPos: () => number | undefined,
    label: string,
  ) {
    super(node, DEFAULT_TABLE_COLUMN_WIDTH);
    this.dom.classList.add('td-resizable-table');
    this.handle = this.dom.appendChild(view.dom.ownerDocument.createElement('button'));
    this.handle.type = 'button';
    this.handle.className = 'td-table-resize-handle';
    this.handle.contentEditable = 'false';
    this.handle.setAttribute('aria-label', label);
    this.handle.title = label;
    this.handle.addEventListener('pointerdown', this.startDrag);
    this.handle.addEventListener('pointermove', this.moveDrag);
    this.handle.addEventListener('pointerup', this.finishDrag);
    this.handle.addEventListener('lostpointercapture', this.cancelDrag);
    this.handle.addEventListener('keydown', this.resizeWithKeys);
    if (typeof ResizeObserver === 'function') {
      this.observer = new ResizeObserver(this.positionHandle);
      this.observer.observe(this.table);
      this.observer.observe(this.dom);
    }
    this.updatePresentation();
  }

  update(node: PMNode): boolean {
    if (!super.update(node)) return false;
    this.updatePresentation();
    return true;
  }

  stopEvent(event: Event): boolean {
    return event.target === this.handle;
  }

  ignoreMutation(record: ViewMutationRecord): boolean {
    if (record.type === 'selection') return false;
    return !this.contentDOM.contains(record.target) || super.ignoreMutation(record);
  }

  destroy(): void {
    this.observer?.disconnect();
  }

  private updatePresentation(): void {
    for (const flag of ['bordered', 'striped', 'compact']) {
      if (this.node.attrs[flag]) this.table.setAttribute(`data-td-${flag}`, 'true');
      else this.table.removeAttribute(`data-td-${flag}`);
    }
    const caption = this.node.attrs.caption;
    if (caption) {
      const element = this.table.createCaption();
      // The column-resize plugin looks for the colgroup as the table's first child.
      if (this.table.firstChild !== this.colgroup) this.colgroup.after(element);
      element.contentEditable = 'false';
      if (element.textContent !== caption) element.textContent = caption;
    } else {
      this.table.deleteCaption();
    }
    applyTableHeight(this.table, this.node);
    this.positionHandle();
  }

  private get direction(): number {
    return getComputedStyle(this.table).direction === 'rtl' ? -1 : 1;
  }

  private positionHandle = (): void => {
    const rtl = this.direction === -1;
    const rightEdge = this.table.offsetWidth - this.handle.offsetWidth;
    this.handle.style.left = `${this.table.offsetLeft + (rtl ? 0 : rightEdge)}px`;
    this.handle.style.top = `${this.table.offsetTop + this.table.offsetHeight - this.handle.offsetHeight}px`;
    this.handle.classList.toggle('td-table-resize-handle--rtl', rtl);
  };

  private measureColumns(): number[] {
    return Array.from(this.colgroup.children, (col) => col.getBoundingClientRect().width);
  }

  private startDrag = (event: PointerEvent): void => {
    if (!this.view.editable || this.drag || event.button !== 0) return;
    event.preventDefault();
    this.drag = {
      pointer: event.pointerId,
      node: this.node,
      x: event.clientX,
      y: event.clientY,
      widths: this.measureColumns(),
      height: this.table.getBoundingClientRect().height,
    };
    this.handle.setPointerCapture(event.pointerId);
    this.dom.classList.add('td-resizable-table--dragging');
  };

  private moveDrag = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId || drag.node !== this.node) return;
    const x = Math.round((event.clientX - drag.x) * this.direction);
    const y = Math.round(event.clientY - drag.y);
    if (x) {
      const widths = scaleColumns(drag.widths, x);
      for (const [index, width] of widths.entries()) {
        (this.colgroup.children[index] as HTMLElement).style.width = `${width}px`;
      }
      this.table.style.width = `${widths.reduce((sum, width) => sum + width, 0)}px`;
      this.table.style.minWidth = '';
    } else {
      super.update(this.node);
    }
    if (y) this.table.style.height = `${Math.max(MIN_TABLE_HEIGHT, drag.height + y)}px`;
    else applyTableHeight(this.table, this.node);
    this.positionHandle();
  };

  private finishDrag = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    this.cancelDrag();
    if (!this.view.editable || drag.node !== this.node) return;
    const x = Math.round((event.clientX - drag.x) * this.direction);
    const y = Math.round(event.clientY - drag.y);
    this.commitSize(x ? scaleColumns(drag.widths, x) : null, y ? drag.height + y : null);
  };

  private cancelDrag = (): void => {
    if (!this.drag) return;
    this.drag = undefined;
    this.dom.classList.remove('td-resizable-table--dragging');
    this.update(this.node);
  };

  private resizeWithKeys = (event: KeyboardEvent): void => {
    if (!this.view.editable || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? 32 : 8;
    const x = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
    const y = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
    if (!x && !y) return;
    event.preventDefault();
    this.commitSize(
      x ? scaleColumns(this.measureColumns(), x * this.direction) : null,
      y ? this.table.getBoundingClientRect().height + y : null,
    );
  };

  private commitSize(widths: number[] | null, height: number | null): void {
    const pos = this.getPos();
    if (pos === undefined || this.view.state.doc.nodeAt(pos) !== this.node) return;
    const transaction = this.view.state.tr;
    if (height !== null) {
      transaction.setNodeMarkup(pos, undefined, {
        ...this.node.attrs,
        height: Math.max(MIN_TABLE_HEIGHT, Math.round(height)),
      });
    }

    if (widths) {
      const map = TableMap.get(this.node);
      const columns = new Map<number, number>();
      map.map.forEach((cell, index) => {
        if (!columns.has(cell)) columns.set(cell, index % map.width);
      });
      for (const [offset, column] of columns) {
        const cell = this.node.nodeAt(offset);
        if (!cell) continue;
        transaction.setNodeMarkup(pos + 1 + offset, undefined, {
          ...cell.attrs,
          colwidth: widths.slice(column, column + cell.attrs.colspan),
        });
      }
    }

    if (transaction.docChanged) this.view.dispatch(transaction);
  }
}
