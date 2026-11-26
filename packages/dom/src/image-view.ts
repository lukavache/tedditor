import { isImageAlignment, isImageFloat, isImageLoading } from '@edit2/core';
import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';

const MIN_SIZE = 24;

export const IMAGE_CORNERS = ['nw', 'ne', 'sw', 'se'] as const;

export type ImageCorner = (typeof IMAGE_CORNERS)[number];

const CURSORS: Record<ImageCorner, string> = {
  nw: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  se: 'nwse-resize',
};

export interface ResizeInput {
  startWidth: number;
  startHeight: number;
  deltaX: number;
  deltaY: number;
  corner: ImageCorner;
  /** Upper bound in CSS pixels, usually the editable surface width. */
  maxWidth?: number;
}

/**
 * Projects the pointer movement onto the corner diagonal so the image scales from the opposite
 * corner while keeping its aspect ratio.
 */
export function resizedImageSize({
  startWidth,
  startHeight,
  deltaX,
  deltaY,
  corner,
  maxWidth,
}: ResizeInput): { width: number; height: number } {
  const width = Math.max(startWidth, MIN_SIZE);
  const height = Math.max(startHeight, MIN_SIZE);
  const directionX = corner === 'ne' || corner === 'se' ? 1 : -1;
  const directionY = corner === 'sw' || corner === 'se' ? 1 : -1;
  const diagonal = width * width + height * height;
  const delta = (deltaX * directionX * width + deltaY * directionY * height) / diagonal;
  const minScale = Math.max(MIN_SIZE / width, MIN_SIZE / height);
  const maxScale =
    maxWidth && maxWidth > 0 ? Math.max(minScale, maxWidth / width) : Number.POSITIVE_INFINITY;
  const scale = Math.min(Math.max(1 + delta, minScale), maxScale);

  return {
    width: Math.max(MIN_SIZE, Math.round(width * scale)),
    height: Math.max(MIN_SIZE, Math.round(height * scale)),
  };
}

export interface ImageNodeViewOptions {
  /** Called when a drag starts on the image body, with the node position at that moment. */
  onDragStart?: (pos: number) => void;
  onDragEnd?: () => void;
  /** Called when the alt-text warning is activated. */
  onRequestAlt?: (pos: number) => void;
}

function readSize(node: PMNode): { width: number | null; height: number | null } {
  return {
    width: typeof node.attrs.width === 'number' ? node.attrs.width : null,
    height: typeof node.attrs.height === 'number' ? node.attrs.height : null,
  };
}

function clampSize(value: number | null | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Renders an image with four resize handles and keeps previews and stored sizes in sync. The
 * wrapper is the node view DOM, so ProseMirror adds `ProseMirror-selectednode` and the drag
 * attributes to it rather than to the raw `<img>`.
 */
export function createImageNodeView(
  node: PMNode,
  view: EditorView,
  getPos: () => number | undefined,
  options: ImageNodeViewOptions = {},
): NodeView {
  let currentNode = node;

  const wrapper = document.createElement('span');
  wrapper.className = 'e2-image';

  const img = document.createElement('img');
  img.className = 'e2-image__img';
  wrapper.append(img);

  const badge = document.createElement('span');
  badge.className = 'e2-image__badge';
  badge.setAttribute('aria-hidden', 'true');
  wrapper.append(badge);

  const altWarning = document.createElement('button');
  altWarning.type = 'button';
  altWarning.className = 'e2-image__alt-warning';
  altWarning.textContent = 'Add alt text';
  altWarning.title = 'Add alternative text for accessibility';
  altWarning.setAttribute('aria-label', 'Add alternative text for accessibility');
  altWarning.addEventListener('mousedown', (event) => event.preventDefault());
  altWarning.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();

    const pos = getPos();
    if (typeof pos === 'number') options.onRequestAlt?.(pos);
  });
  wrapper.append(altWarning);

  const handles = new Map<ImageCorner, HTMLSpanElement>();
  for (const corner of IMAGE_CORNERS) {
    const handle = document.createElement('span');
    handle.className = `e2-image__handle e2-image__handle--${corner}`;
    handle.style.cursor = CURSORS[corner];
    handle.setAttribute('aria-hidden', 'true');
    wrapper.append(handle);
    handles.set(corner, handle);
  }

  let finishResize: ((commit: boolean) => void) | null = null;

  function updateBadge(): void {
    const stored = readSize(currentNode);
    const width = stored.width ?? img.naturalWidth;
    const height = stored.height ?? img.naturalHeight;
    badge.textContent = width && height ? `${width} × ${height}` : '';
  }

  function sync(): void {
    const src = String(currentNode.attrs.src ?? '');
    if (img.getAttribute('src') !== src) img.src = src;

    const alt = currentNode.attrs.alt == null ? '' : String(currentNode.attrs.alt);
    if (img.alt !== alt) img.alt = alt;
    altWarning.hidden = alt.trim() !== '';

    const alignment = isImageAlignment(currentNode.attrs.alignment)
      ? currentNode.attrs.alignment
      : null;
    if (alignment) wrapper.dataset.e2Align = alignment;
    else delete wrapper.dataset.e2Align;

    const float = isImageFloat(currentNode.attrs.float) ? currentNode.attrs.float : null;
    if (float) wrapper.dataset.e2Float = float;
    else delete wrapper.dataset.e2Float;

    const title = currentNode.attrs.title == null ? '' : String(currentNode.attrs.title);
    if (title) img.title = title;
    else img.removeAttribute('title');

    for (const name of ['srcset', 'sizes'] as const) {
      const value = currentNode.attrs[name];
      if (typeof value === 'string' && value.trim() !== '') img.setAttribute(name, value);
      else img.removeAttribute(name);
    }

    const loading = isImageLoading(currentNode.attrs.loading) ? currentNode.attrs.loading : null;
    if (loading) img.setAttribute('loading', loading);
    else img.removeAttribute('loading');

    const { width } = readSize(currentNode);
    if (width) {
      img.style.width = `${width}px`;
      img.style.height = 'auto';
    } else {
      img.style.removeProperty('width');
      img.style.removeProperty('height');
    }

    updateBadge();
  }

  function startResize(corner: ImageCorner, event: PointerEvent): void {
    if (event.button !== 0 || finishResize) return;

    event.preventDefault();
    event.stopPropagation();

    const pos = getPos();
    const rect = img.getBoundingClientRect();
    const stored = readSize(currentNode);
    const startWidth = clampSize(
      rect.width || stored.width || img.naturalWidth,
      stored.width ?? 160,
    );
    const startHeight = clampSize(
      rect.height || stored.height || img.naturalHeight,
      stored.height ?? Math.round(startWidth),
    );
    const maxWidth = view.dom.clientWidth > 0 ? view.dom.clientWidth : undefined;
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    let latest = { width: Math.round(startWidth), height: Math.round(startHeight) };

    const handle = handles.get(corner) as HTMLSpanElement;

    try {
      handle.setPointerCapture(pointerId);
    } catch {
      // Pointer capture is best-effort; window listeners still track the drag.
    }

    wrapper.classList.add('e2-image--resizing');
    document.documentElement.classList.add('e2-image-resizing');
    document.documentElement.style.setProperty('--e2-image-resize-cursor', CURSORS[corner]);

    const move = (moveEvent: PointerEvent): void => {
      if (
        typeof pointerId === 'number' &&
        typeof moveEvent.pointerId === 'number' &&
        moveEvent.pointerId !== pointerId
      ) {
        return;
      }

      latest = resizedImageSize({
        startWidth,
        startHeight,
        deltaX: moveEvent.clientX - startX,
        deltaY: moveEvent.clientY - startY,
        corner,
        maxWidth,
      });

      img.style.width = `${latest.width}px`;
      img.style.height = 'auto';
      badge.textContent = `${latest.width} × ${latest.height}`;
      moveEvent.preventDefault();
    };

    const cleanup = (): void => {
      finishResize = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      wrapper.classList.remove('e2-image--resizing');
      document.documentElement.classList.remove('e2-image-resizing');
      document.documentElement.style.removeProperty('--e2-image-resize-cursor');

      try {
        handle.releasePointerCapture(pointerId);
      } catch {
        // Ignore; capture may already be released.
      }
    };

    const commit = (): void => {
      cleanup();

      const currentPos = getPos();
      if (typeof currentPos !== 'number' || typeof pos !== 'number') {
        sync();
        return;
      }

      const current = view.state.doc.nodeAt(currentPos);
      if (!current || current.type !== currentNode.type) {
        sync();
        return;
      }

      view.dispatch(
        view.state.tr
          .setNodeMarkup(currentPos, undefined, {
            ...current.attrs,
            width: latest.width,
            height: latest.height,
          })
          .scrollIntoView(),
      );
      view.focus();
    };

    const up = (upEvent: PointerEvent): void => {
      if (
        typeof pointerId === 'number' &&
        typeof upEvent.pointerId === 'number' &&
        upEvent.pointerId !== pointerId
      ) {
        return;
      }
      commit();
    };

    const cancel = (): void => {
      cleanup();
      sync();
    };

    finishResize = (commitChange: boolean) => {
      if (commitChange) commit();
      else cancel();
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  }

  const onHandlePointerDown = (corner: ImageCorner) => (event: PointerEvent) => {
    startResize(corner, event);
  };

  for (const corner of IMAGE_CORNERS) {
    const handle = handles.get(corner) as HTMLSpanElement;
    handle.addEventListener('pointerdown', onHandlePointerDown(corner));
  }

  const handleDragStart = (event: DragEvent): void => {
    if (wrapper.classList.contains('e2-image--resizing')) {
      event.preventDefault();
      return;
    }

    const pos = getPos();
    if (typeof pos !== 'number') return;

    wrapper.classList.add('e2-image--dragging');
    options.onDragStart?.(pos);
  };

  const handleDragEnd = (): void => {
    wrapper.classList.remove('e2-image--dragging');
    options.onDragEnd?.();
  };

  wrapper.addEventListener('dragstart', handleDragStart);
  wrapper.addEventListener('dragend', handleDragEnd);
  img.addEventListener('load', updateBadge);

  sync();

  return {
    dom: wrapper,
    update(nextNode) {
      if (nextNode.type !== currentNode.type) return false;
      currentNode = nextNode;
      sync();
      return true;
    },
    selectNode() {
      wrapper.classList.add('ProseMirror-selectednode');
    },
    deselectNode() {
      wrapper.classList.remove('ProseMirror-selectednode');
    },
    stopEvent(event) {
      const target = event.target;
      return (
        target instanceof HTMLElement &&
        (target.classList.contains('e2-image__handle') ||
          target === altWarning ||
          altWarning.contains(target))
      );
    },
    ignoreMutation() {
      return true;
    },
    destroy() {
      finishResize?.(false);
      img.removeEventListener('load', updateBadge);
      wrapper.removeEventListener('dragstart', handleDragStart);
      wrapper.removeEventListener('dragend', handleDragEnd);
    },
  };
}
