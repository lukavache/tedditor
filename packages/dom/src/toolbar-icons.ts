import type { ToolbarCommand } from './toolbar';

const NS = 'http://www.w3.org/2000/svg';

const paths = {
  undo: 'M9 5 4 10l5 5 M4 10h10a5 5 0 0 1 0 10h-2',
  redo: 'm15 5 5 5-5 5 M20 10H10a5 5 0 0 0 0 10h2',
  paragraph: 'M18 4h-7a4 4 0 0 0 0 8h3 M14 4v16 M18 4v16',
  code: 'm8 6-6 6 6 6 m8-12 6 6-6 6',
  link: 'm10 13 4-4 M9 15l-2 2a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0 M15 9l2-2a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0',
  bulletList: 'M9 5h12 M9 12h12 M9 19h12 M4 5h.01 M4 12h.01 M4 19h.01',
  orderedList: 'M10 5h11 M10 12h11 M10 19h11 M3 3l2-1v6 M3 8h4 M3 12a2 2 0 0 1 4 0c0 2-4 3-4 5h4',
  taskList: 'm2 5 2 2 4-4 M11 5h10 M3 11h4v4H3z M11 13h10 M3 18h4v4H3z M11 20h10',
  blockquote: 'M10 6H4v6h5c0 3-2 5-4 6 M20 6h-6v6h5c0 3-2 5-4 6',
  image:
    'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M8.5 8.5h.01 M3 17l5-5 4 4 4-5 5 5',
  table:
    'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z M3 9h18 M3 14h18 M9 4v16 M15 4v16',
} satisfies Partial<Record<ToolbarCommand, string>>;

function hasIcon(command: ToolbarCommand): command is keyof typeof paths {
  return Object.hasOwn(paths, command);
}

/** Decorative vector icons inherit the button's theme color; its label names the command. */
export function createToolbarIcon(
  document: Document,
  command: ToolbarCommand,
): SVGSVGElement | null {
  if (!hasIcon(command)) return null;

  const icon = document.createElementNS(NS, 'svg');
  icon.classList.add('td-toolbar-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('width', '18');
  icon.setAttribute('height', '18');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');

  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', paths[command]);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  icon.append(path);
  return icon;
}
