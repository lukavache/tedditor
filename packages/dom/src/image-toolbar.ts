import type { ImageAlignment, ImageFloat } from '@tedditor/core';
import type { Node as PMNode } from 'prosemirror-model';
import { NodeSelection, Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { TedditorEditor } from './editor';
import { createMenuItems, type MenuItem, type MenuItemsHandle } from './menu';

export interface ImageTarget {
  pos: number;
  node: PMNode;
}

export interface ImageToolbarOptions {
  root: HTMLElement;
  /** Live editor, used for translations and plugin-contributed items. */
  editor: TedditorEditor;
  /** Items appended after the built-in image actions. */
  items?: readonly MenuItem[];
  isEnabled: () => boolean;
  onAlign(target: ImageTarget, alignment: ImageAlignment): void;
  onFloat(target: ImageTarget, float: ImageFloat | null): void;
  onAlt(target: ImageTarget): void;
  onCaption(target: ImageTarget): void;
  onLink(target: ImageTarget): void;
  onReplace(target: ImageTarget): void;
  onDelete(target: ImageTarget): void;
}

const TEMPLATE = `
  <span class="td-image-toolbar__group" role="group" aria-label="Alignment">
    <button type="button" class="td-button td-image-toolbar__button" data-image-align="left" title="Align left" aria-label="Align left">L</button>
    <button type="button" class="td-button td-image-toolbar__button" data-image-align="center" title="Align center" aria-label="Align center">C</button>
    <button type="button" class="td-button td-image-toolbar__button" data-image-align="right" title="Align right" aria-label="Align right">R</button>
  </span>
  <span class="td-image-toolbar__group" role="group" aria-label="Text wrapping">
    <button type="button" class="td-button td-image-toolbar__button" data-image-float="left" title="Float left" aria-label="Float left" aria-pressed="false">Float L</button>
    <button type="button" class="td-button td-image-toolbar__button" data-image-float="right" title="Float right" aria-label="Float right" aria-pressed="false">Float R</button>
  </span>
  <span class="td-image-toolbar__group" role="group" aria-label="Image actions">
    <button type="button" class="td-button td-image-toolbar__button" data-image-action="alt" title="Edit image details" aria-label="Edit image details">Edit</button>
    <button type="button" class="td-button td-image-toolbar__button" data-image-action="caption" title="Toggle caption" aria-pressed="false">Caption</button>
    <button type="button" class="td-button td-image-toolbar__button" data-image-action="link" title="Edit image link">Link</button>
    <button type="button" class="td-button td-image-toolbar__button" data-image-action="replace" title="Replace image">Replace</button>
    <button type="button" class="td-button td-image-toolbar__button td-image-toolbar__button--danger" data-image-action="delete" title="Delete image">Delete</button>
  </span>
`;

class ImageToolbarView {
  private readonly element: HTMLElement;
  private readonly menuItems: MenuItemsHandle | null;
  private target: ImageTarget | null = null;

  constructor(
    private readonly view: EditorView,
    private readonly options: ImageToolbarOptions,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'td-image-toolbar';
    this.element.setAttribute('role', 'toolbar');
    this.element.setAttribute('aria-label', options.editor.t('image.ariaLabel'));
    this.element.hidden = true;
    this.element.innerHTML = TEMPLATE;

    this.menuItems =
      options.items && options.items.length > 0
        ? createMenuItems(options.editor, options.items, {
            isDisabled: () => !options.isEnabled(),
          })
        : null;
    if (this.menuItems) this.element.append(this.menuItems.element);

    this.element.addEventListener('mousedown', (event) => event.preventDefault());
    this.element.addEventListener('click', this.handleClick);
    this.element.addEventListener('keydown', this.handleKeydown);

    options.root.append(this.element);
    this.update(view);
  }

  update(view: EditorView): void {
    const target = this.findTarget(view);

    if (!target || !this.options.isEnabled()) {
      this.target = null;
      this.element.hidden = true;
      return;
    }

    this.target = target;
    this.element.hidden = false;
    this.updateButtons(target);
    this.menuItems?.update(view.state);
    this.position(view, target);
  }

  destroy(): void {
    this.element.removeEventListener('click', this.handleClick);
    this.element.removeEventListener('keydown', this.handleKeydown);
    this.menuItems?.destroy();
    this.element.remove();
  }

  private findTarget(view: EditorView): ImageTarget | null {
    const { selection } = view.state;

    if (!(selection instanceof NodeSelection)) return null;
    if (selection.node.type !== view.state.schema.nodes.image) return null;

    const uploadId = selection.node.attrs.uploadId;
    if (typeof uploadId === 'string' && uploadId !== '') return null;

    return { pos: selection.from, node: selection.node };
  }

  private updateButtons(target: ImageTarget): void {
    const alignment = target.node.attrs.alignment as ImageAlignment | null;

    for (const button of this.element.querySelectorAll<HTMLButtonElement>('[data-image-align]')) {
      button.setAttribute('aria-pressed', String(button.dataset.imageAlign === alignment));
    }

    const captionButton = this.element.querySelector<HTMLButtonElement>(
      '[data-image-action="caption"]',
    );
    const hasCaption = this.hasFigureAncestor(target.pos);
    captionButton?.setAttribute('aria-pressed', String(hasCaption));
    captionButton?.setAttribute('title', hasCaption ? 'Remove caption' : 'Add caption');

    const float = target.node.attrs.float as ImageFloat | null;
    for (const button of this.element.querySelectorAll<HTMLButtonElement>('[data-image-float]')) {
      button.setAttribute('aria-pressed', String(button.dataset.imageFloat === float));
      button.disabled = hasCaption;
      button.title = hasCaption
        ? 'Remove the caption before floating'
        : `Float ${button.dataset.imageFloat}`;
    }

    const altButton = this.element.querySelector<HTMLButtonElement>('[data-image-action="alt"]');
    const hasAlt = typeof target.node.attrs.alt === 'string' && target.node.attrs.alt.trim() !== '';
    altButton?.classList.toggle('td-image-toolbar__button--warning', !hasAlt);
    altButton?.setAttribute(
      'aria-label',
      hasAlt ? 'Edit image details' : 'Edit image details (alt text is missing)',
    );
    altButton?.setAttribute('title', hasAlt ? 'Edit image details' : 'Alt text is missing');
  }

  private hasFigureAncestor(pos: number): boolean {
    const $pos = this.view.state.doc.resolve(pos);

    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      if ($pos.node(depth).type.name === 'figure') return true;
    }

    return false;
  }

  private position(view: EditorView, target: ImageTarget): void {
    const dom = view.nodeDOM(target.pos);
    if (!(dom instanceof HTMLElement)) return;

    const rect = dom.getBoundingClientRect();
    const rootRect = this.options.root.getBoundingClientRect();
    const toolbarWidth = this.element.offsetWidth || 260;
    const toolbarHeight = this.element.offsetHeight || 34;
    const center = rect.left - rootRect.left + rect.width / 2;
    const above = rect.top - rootRect.top - toolbarHeight - 8;
    const top = above >= 4 ? above : rect.bottom - rootRect.top + 8;
    const half = toolbarWidth / 2;
    const min = half + 4;
    const max = Math.max(min, rootRect.width - half - 4);

    this.element.style.left = `${Math.min(Math.max(center, min), max)}px`;
    this.element.style.top = `${top}px`;
  }

  private handleClick = (event: MouseEvent): void => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!button || !this.target) return;

    const alignment = button.dataset.imageAlign as ImageAlignment | undefined;
    if (alignment) {
      this.options.onAlign(this.target, alignment);
      return;
    }

    const float = button.dataset.imageFloat as ImageFloat | undefined;
    if (float) {
      const current = this.target.node.attrs.float as ImageFloat | null;
      this.options.onFloat(this.target, current === float ? null : float);
      return;
    }

    switch (button.dataset.imageAction) {
      case 'alt':
        this.options.onAlt(this.target);
        break;
      case 'caption':
        this.options.onCaption(this.target);
        break;
      case 'link':
        this.options.onLink(this.target);
        break;
      case 'replace':
        this.options.onReplace(this.target);
        break;
      case 'delete':
        this.options.onDelete(this.target);
        break;
      default:
        break;
    }
  };

  private handleKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;

    this.element.hidden = true;
    this.view.focus();
  };
}

/** Floating actions for the selected image. */
export function createImageToolbarPlugin(options: ImageToolbarOptions): Plugin {
  return new Plugin({
    view: (view) => new ImageToolbarView(view, options),
  });
}
