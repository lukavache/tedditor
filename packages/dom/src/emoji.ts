import { definePlugin } from '@tedditor/core';
import type { TedditorDomPlugin } from './config';
import type { TedditorEditor } from './editor';
import { restoreFocus, trapTabKey } from './focus';

export interface EmojiItem {
  emoji: string;
  name: string;
}

export interface EmojiOptions {
  /** Override the built-in palette. */
  items?: EmojiItem[];
}

const DEFAULT_EMOJIS: EmojiItem[] = [
  { emoji: '😀', name: 'Grinning face' },
  { emoji: '😄', name: 'Smiling face' },
  { emoji: '😉', name: 'Winking face' },
  { emoji: '😍', name: 'Heart eyes' },
  { emoji: '🤔', name: 'Thinking face' },
  { emoji: '😎', name: 'Cool face' },
  { emoji: '😢', name: 'Crying face' },
  { emoji: '😡', name: 'Angry face' },
  { emoji: '👍', name: 'Thumbs up' },
  { emoji: '👎', name: 'Thumbs down' },
  { emoji: '👏', name: 'Clapping hands' },
  { emoji: '🙏', name: 'Folded hands' },
  { emoji: '💪', name: 'Flexed biceps' },
  { emoji: '🎉', name: 'Party popper' },
  { emoji: '🔥', name: 'Fire' },
  { emoji: '✨', name: 'Sparkles' },
  { emoji: '⭐', name: 'Star' },
  { emoji: '✅', name: 'Check mark' },
  { emoji: '❌', name: 'Cross mark' },
  { emoji: '⚠️', name: 'Warning' },
  { emoji: '💡', name: 'Light bulb' },
  { emoji: '📌', name: 'Pushpin' },
  { emoji: '🚀', name: 'Rocket' },
  { emoji: '🎯', name: 'Bullseye' },
  { emoji: '📝', name: 'Memo' },
  { emoji: '📅', name: 'Calendar' },
  { emoji: '⏰', name: 'Alarm clock' },
  { emoji: '❤️', name: 'Red heart' },
  { emoji: '💬', name: 'Speech balloon' },
  { emoji: '👀', name: 'Eyes' },
];

/**
 * Reference plugin: a compact emoji picker in the toolbar. Emojis are plain text, so they survive
 * the HTML contract without schema changes.
 */
export function emoji(options: EmojiOptions = {}): TedditorDomPlugin {
  const items = options.items ?? DEFAULT_EMOJIS;
  let toggle: (() => void) | null = null;

  return definePlugin({
    name: 'emoji',
    toolbarStart: [
      {
        type: 'button',
        name: 'emoji',
        title: 'Insert emoji',
        label: '☺',
        run: () => toggle?.(),
      },
    ],
    setup({ editor }) {
      const element = document.createElement('div');
      element.className = 'td-emoji-popover';
      element.setAttribute('role', 'dialog');
      element.setAttribute('aria-label', editor.t('emoji.ariaLabel'));
      element.hidden = true;

      const grid = document.createElement('div');
      grid.className = 'td-emoji-grid';
      grid.setAttribute('role', 'list');

      let previous: HTMLElement | null = null;

      for (const item of items) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'td-emoji-button';
        button.setAttribute('role', 'listitem');
        button.title = item.name;
        button.setAttribute('aria-label', item.name);
        button.textContent = item.emoji;

        button.addEventListener('click', () => {
          insert(editor, item.emoji);
          close();
        });

        grid.append(button);
      }

      element.append(grid);
      editor.root.append(element);

      const close = () => {
        if (element.hidden) return;
        element.hidden = true;
        restoreFocus(previous);
        editor.focus();
      };

      const onPointerDown = (event: PointerEvent) => {
        if (element.hidden) return;
        if (event.target instanceof Node && element.contains(event.target)) return;
        close();
      };

      const onKeyDown = (event: KeyboardEvent) => {
        trapTabKey(event, element);

        if (event.key === 'Escape' && !element.hidden) {
          event.preventDefault();
          close();
        }
      };

      document.addEventListener('pointerdown', onPointerDown, true);
      element.addEventListener('keydown', onKeyDown);

      const open = () => {
        if (editor.isReadOnly || editor.isSourceMode) return;

        if (element.hidden) {
          previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          element.hidden = false;
          grid.querySelector<HTMLButtonElement>('button')?.focus();
        } else {
          close();
        }
      };

      toggle = open;

      return () => {
        document.removeEventListener('pointerdown', onPointerDown, true);
        toggle = null;
        element.remove();
      };
    },
  });
}

function insert(editor: TedditorEditor, emoji: string): void {
  const { state, view } = editor;
  view.dispatch(state.tr.insertText(emoji).scrollIntoView());
  editor.focus();
}
