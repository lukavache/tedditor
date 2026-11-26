import { type BoxSpacingSide, formatBoxSpacing, parseBoxSpacing } from '@edit2/core';
import type { Edit2Editor } from './editor';

export interface SpacingPopoverHandle {
  element: HTMLElement;
  open(anchor: HTMLElement): void;
  close(): void;
  destroy(): void;
}

const SIDES: Array<{ side: BoxSpacingSide; label: string; area: string }> = [
  { side: 'blockStart', label: 'Top', area: 'top' },
  { side: 'inlineEnd', label: 'Right', area: 'right' },
  { side: 'blockEnd', label: 'Bottom', area: 'bottom' },
  { side: 'inlineStart', label: 'Left', area: 'left' },
];

const SUGGESTIONS = ['0', '4px', '8px', '12px', '16px', '24px', '32px', '1rem', '2rem'];

let panelCounter = 0;

/**
 * A box-model editor for per-block margin and padding. Values are validated by the core spacing
 * helpers, so only lengths in px, rem, em or % reach the document. Empty inputs mean zero.
 */
export function createSpacingPopover(editor: Edit2Editor, root: HTMLElement): SpacingPopoverHandle {
  const element = document.createElement('div');
  element.className = 'e2-spacing-panel';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Margin and padding');

  const title = document.createElement('p');
  title.className = 'e2-spacing-panel__title';
  title.textContent = 'Spacing';

  const linkButton = document.createElement('button');
  linkButton.type = 'button';
  linkButton.className = 'e2-button e2-spacing-panel__link';
  linkButton.textContent = '⛓';
  linkButton.title = 'Link all sides';
  linkButton.setAttribute('aria-label', 'Link all sides');
  linkButton.setAttribute('aria-pressed', 'false');
  linkButton.addEventListener('click', () => {
    linked = !linked;
    linkButton.setAttribute('aria-pressed', String(linked));
    linkButton.classList.toggle('e2-spacing-panel__link--active', linked);
  });
  title.append(linkButton);
  element.append(title);

  panelCounter += 1;
  const listId = `e2-spacing-values-${panelCounter}`;
  const datalist = document.createElement('datalist');
  datalist.id = listId;
  for (const value of SUGGESTIONS) {
    const option = document.createElement('option');
    option.value = value;
    datalist.append(option);
  }
  element.append(datalist);

  const inputs = new Map<string, HTMLInputElement>();
  let anchor: HTMLElement | null = null;
  let destroyed = false;
  let linked = false;

  function read(kind: 'margin' | 'padding'): Partial<Record<BoxSpacingSide, string>> {
    const values: Partial<Record<BoxSpacingSide, string>> = {};

    for (const { side } of SIDES) {
      const input = inputs.get(`${kind}.${side}`);
      const value = input?.value.trim() ?? '';
      if (value) values[side] = value;
    }

    return values;
  }

  function syncInputs(): void {
    const current = editor.getBoxSpacing();

    for (const kind of ['margin', 'padding'] as const) {
      const sides = parseBoxSpacing(current[kind]);
      const shorthand = sides ? Object.values(sides) : null;
      const uniform = shorthand?.every((value) => value === shorthand[0]);

      for (const { side } of SIDES) {
        const input = inputs.get(`${kind}.${side}`);
        if (!input) continue;

        const value = sides?.[side] ?? '';
        input.value = uniform && value === '0' ? '' : value;
        input.removeAttribute('aria-invalid');
      }
    }
  }

  function apply(kind: 'margin' | 'padding', changed?: BoxSpacingSide): void {
    const active = document.activeElement;

    if (linked && changed) {
      const source = inputs.get(`${kind}.${changed}`)?.value.trim() ?? '';
      for (const { side } of SIDES) {
        const input = inputs.get(`${kind}.${side}`);
        if (input) input.value = source;
      }
    }

    const values = read(kind);

    if (Object.keys(values).length === 0) {
      if (editor.setBoxSpacing(kind, null)) syncInputs();
      return;
    }

    const shorthand = formatBoxSpacing(values);
    const handled = shorthand ? editor.setBoxSpacing(kind, shorthand) : false;

    for (const { side } of SIDES) {
      const input = inputs.get(`${kind}.${side}`);
      if (!input) continue;
      if (handled) {
        input.removeAttribute('aria-invalid');
      } else {
        input.setAttribute('aria-invalid', 'true');
      }
    }

    if (handled) syncInputs();
    // setBoxSpacing focuses the editor for host-driven calls; keep focus in the panel while open.
    if (active instanceof HTMLElement && element.contains(active)) active.focus();
  }

  for (const kind of ['margin', 'padding'] as const) {
    const section = document.createElement('fieldset');
    section.className = 'e2-spacing-panel__section';

    const legend = document.createElement('legend');
    legend.className = 'e2-spacing-panel__legend';
    legend.append(kind === 'margin' ? 'Margin' : 'Padding');

    const preset = document.createElement('select');
    preset.className = 'e2-spacing-panel__preset';
    preset.dataset.kind = kind;
    preset.setAttribute('aria-label', `${kind === 'margin' ? 'Margin' : 'Padding'} preset`);
    for (const [value, label] of [
      ['', 'Preset'],
      ['4px', 'S'],
      ['8px', 'M'],
      ['16px', 'L'],
      ['32px', 'XL'],
    ] as const) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      preset.append(option);
    }
    preset.addEventListener('change', () => {
      for (const { side } of SIDES) {
        const input = inputs.get(`${kind}.${side}`);
        if (input) input.value = preset.value;
      }

      apply(kind);
      preset.value = '';
    });
    legend.append(' ', preset);
    section.append(legend);

    const grid = document.createElement('div');
    grid.className = 'e2-spacing-panel__grid';

    for (const { side, label, area } of SIDES) {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'e2-spacing-panel__input';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.placeholder = '0';
      input.title = `${kind === 'margin' ? 'Margin' : 'Padding'} ${label.toLowerCase()}`;
      input.setAttribute(
        'aria-label',
        `${kind === 'margin' ? 'Margin' : 'Padding'} ${label.toLowerCase()}`,
      );
      input.setAttribute('list', listId);
      input.dataset.kind = kind;
      input.dataset.side = side;
      input.style.gridArea = area;
      input.addEventListener('change', () => apply(kind, side));
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          apply(kind, side);
        }
      });

      inputs.set(`${kind}.${side}`, input);
      grid.append(input);
    }

    const center = document.createElement('span');
    center.className = 'e2-spacing-panel__center';
    center.textContent = kind === 'margin' ? 'margin' : 'padding';
    center.setAttribute('aria-hidden', 'true');
    center.style.gridArea = 'center';
    grid.append(center);

    section.append(grid);
    element.append(section);
  }

  const footer = document.createElement('div');
  footer.className = 'e2-spacing-panel__footer';

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'e2-button';
  reset.textContent = 'Reset';
  reset.title = 'Remove margin and padding';
  reset.addEventListener('click', () => {
    editor.setBoxSpacing('margin', null);
    editor.setBoxSpacing('padding', null);
    syncInputs();
    reset.focus();
  });

  footer.append(reset);
  element.append(footer);

  element.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      anchor?.focus();
    }
  });

  function handleOutside(event: PointerEvent): void {
    const target = event.target as Node | null;
    if (!target || element.contains(target) || anchor?.contains(target)) return;
    close();
  }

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

  function open(target: HTMLElement): void {
    if (destroyed) return;
    if (!element.hidden && anchor === target) {
      close();
      return;
    }

    anchor = target;
    element.hidden = false;
    position(target);
    syncInputs();
    inputs.get('margin.blockStart')?.focus();
    document.addEventListener('pointerdown', handleOutside, true);
  }

  function destroy(): void {
    destroyed = true;
    close();
    element.remove();
  }

  return { element, open, close, destroy };
}
