import {
  type BoxSpacingSide,
  BREAKPOINT_KEYS,
  type BreakpointKey,
  formatBoxSpacing,
  parseBoxSpacing,
} from '@tadditor/core';
import type { TadditorEditor } from './editor';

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

const KINDS = ['margin', 'padding'] as const;

let panelCounter = 0;

/**
 * A box-model editor for per-block margin, padding and maximum width. Values are validated by the
 * core spacing helpers, so only lengths in px, rem, em or % reach the document. Breakpoint tabs edit
 * per-editor-width overrides; untouched sides inherit the base value.
 */
export function createSpacingPopover(
  editor: TadditorEditor,
  root: HTMLElement,
): SpacingPopoverHandle {
  const element = document.createElement('div');
  element.className = 'td-spacing-panel';
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Margin and padding');

  const title = document.createElement('p');
  title.className = 'td-spacing-panel__title';
  title.textContent = 'Spacing';

  const linkButton = document.createElement('button');
  linkButton.type = 'button';
  linkButton.className = 'td-button td-spacing-panel__link';
  linkButton.textContent = '⛓';
  linkButton.title = 'Link all sides';
  linkButton.setAttribute('aria-label', 'Link all sides');
  linkButton.setAttribute('aria-pressed', 'false');
  linkButton.addEventListener('click', () => {
    linked = !linked;
    linkButton.setAttribute('aria-pressed', String(linked));
    linkButton.classList.toggle('td-spacing-panel__link--active', linked);
  });
  title.append(linkButton);
  element.append(title);

  const breakpointSelect = document.createElement('select');
  breakpointSelect.className = 'td-spacing-panel__breakpoint';
  breakpointSelect.dataset.breakpoint = '';
  breakpointSelect.setAttribute('aria-label', 'Breakpoint');
  for (const [value, label] of [
    ['', 'All widths'],
    ...BREAKPOINT_KEYS.map((key) => [key, `${key.toUpperCase()} ≥ ${editor.breakpoints[key]}px`]),
  ] as const) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    breakpointSelect.append(option);
  }
  breakpointSelect.addEventListener('change', () => {
    breakpoint = breakpointSelect.value ? (breakpointSelect.value as BreakpointKey) : null;
    syncInputs();
  });
  element.append(breakpointSelect);

  panelCounter += 1;
  const listId = `td-spacing-values-${panelCounter}`;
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
  let breakpoint: BreakpointKey | null = null;

  function read(kind: 'margin' | 'padding'): Partial<Record<BoxSpacingSide, string>> {
    const values: Partial<Record<BoxSpacingSide, string>> = {};
    const base = editor.getBoxSpacing(null);
    const override = breakpoint ? editor.getBoxSpacing(breakpoint)[kind] : base[kind];
    const fallback = breakpoint && !override ? parseBoxSpacing(base[kind]) : null;

    for (const { side } of SIDES) {
      const input = inputs.get(`${kind}.${side}`);
      const value = input?.value.trim() || fallback?.[side] || '';
      if (value) values[side] = value;
    }

    return values;
  }

  function syncInputs(): void {
    const base = editor.getBoxSpacing(null);
    const current = breakpoint ? editor.getBoxSpacing(breakpoint) : base;

    for (const kind of KINDS) {
      const override = current[kind];
      const source = override ?? base[kind];
      const sides = parseBoxSpacing(source);
      const overrideSides = override ? parseBoxSpacing(override) : null;
      const values = sides ? Object.values(sides) : null;
      const uniform = values?.every((value) => value === values[0]);

      for (const { side } of SIDES) {
        const input = inputs.get(`${kind}.${side}`);
        if (!input) continue;

        const value = overrideSides?.[side] ?? '';
        input.value = uniform && value === '0' ? '' : value;
        input.placeholder = sides?.[side] ?? '0';
        input.dataset.inherited = String(!override);
        input.removeAttribute('aria-invalid');
      }
    }

    breakpointSelect.value = breakpoint ?? '';
    widthSelect.value = editor.getBlockWidth() ?? '';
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
      if (editor.setBoxSpacing(kind, null, breakpoint)) syncInputs();
      return;
    }

    const shorthand = formatBoxSpacing(values);
    const handled = shorthand ? editor.setBoxSpacing(kind, shorthand, breakpoint) : false;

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

  for (const kind of KINDS) {
    const section = document.createElement('fieldset');
    section.className = 'td-spacing-panel__section';

    const legend = document.createElement('legend');
    legend.className = 'td-spacing-panel__legend';
    legend.append(kind === 'margin' ? 'Margin' : 'Padding');

    const preset = document.createElement('select');
    preset.className = 'td-spacing-panel__preset';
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
    grid.className = 'td-spacing-panel__grid';

    for (const { side, label, area } of SIDES) {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'td-spacing-panel__input';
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
    center.className = 'td-spacing-panel__center';
    center.textContent = kind;
    center.setAttribute('aria-hidden', 'true');
    center.style.gridArea = 'center';
    grid.append(center);

    section.append(grid);
    element.append(section);
  }

  const widthRow = document.createElement('label');
  widthRow.className = 'td-spacing-panel__width';
  widthRow.append('Width');

  const widthSelect = document.createElement('select');
  widthSelect.className = 'td-spacing-panel__width-select';
  widthSelect.dataset.width = '';
  for (const [value, label] of [
    ['', 'Auto'],
    ['narrow', 'Narrow'],
    ['wide', 'Wide'],
    ['full', 'Full'],
  ] as const) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    widthSelect.append(option);
  }
  widthSelect.addEventListener('change', () => {
    editor.setBlockWidth(widthSelect.value || null);
    syncInputs();
    widthSelect.focus();
  });
  widthRow.append(widthSelect);
  element.append(widthRow);

  const footer = document.createElement('div');
  footer.className = 'td-spacing-panel__footer';

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'td-button';
  reset.textContent = 'Reset';
  reset.title = 'Remove spacing';
  reset.addEventListener('click', () => {
    if (breakpoint) {
      editor.setBoxSpacing('margin', null, breakpoint);
      editor.setBoxSpacing('padding', null, breakpoint);
    } else {
      for (const target of [null, ...BREAKPOINT_KEYS] as const) {
        editor.setBoxSpacing('margin', null, target);
        editor.setBoxSpacing('padding', null, target);
      }
      editor.setBlockWidth(null);
    }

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
    breakpoint = null;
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
