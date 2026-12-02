import { definePlugin } from '@tedditor/core';
import type { TedditorDomPlugin } from './config';
import type { StatusBarHandle } from './statusbar';

export { codeHighlight, highlightCode } from './code-highlight';
export { type EmojiItem, type EmojiOptions, emoji } from './emoji';
export {
  type FindReplaceApi,
  type FindReplaceOptions,
  type FindReplacePlugin,
  findReplace,
} from './find-replace';
export { type MentionItem, type MentionsOptions, mentions } from './mentions';

export interface WordCountOptions {
  /** Show the word count. Defaults to true. */
  words?: boolean;
  /** Show the character count. Defaults to true. */
  characters?: boolean;
}

function countWords(text: string): number {
  const matches = text.trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

/**
 * Reference plugin: renders a live word and character count in the status bar.
 *
 * ```ts
 * createEditor({ target: '#editor', plugins: [wordCount()] });
 * ```
 */
export function wordCount(overrides: WordCountOptions = {}): TedditorDomPlugin<WordCountOptions> {
  const options: Required<WordCountOptions> = {
    words: true,
    characters: true,
    ...overrides,
  };

  return definePlugin({
    name: 'word-count',
    options,
    statusBar: [
      (editor) => {
        const element = document.createElement('span');
        element.className = 'td-statusbar__item td-statusbar__word-count';

        const handle: StatusBarHandle = {
          element,
          update() {
            const text = editor.getText();
            const words = countWords(text);
            const characters = text.replace(/\s/g, '').length;

            if (options.words && options.characters) {
              element.textContent = editor.t('status.wordsAndCharacters', { words, characters });
            } else if (options.words) {
              element.textContent = editor.t('status.words', { count: words });
            } else {
              element.textContent = editor.t('status.characters', { count: characters });
            }
          },
        };

        handle.update?.();
        return handle;
      },
    ],
  });
}

export interface AutosaveOptions {
  /** Debounce window in milliseconds. Defaults to 800. */
  delay?: number;
  /** Called with the latest HTML after the user pauses. */
  onSave(html: string): void | Promise<void>;
}

/**
 * Reference plugin: calls `onSave` with the current HTML after edits settle.
 *
 * ```ts
 * createEditor({
 *   target: '#editor',
 *   plugins: [autosave({ delay: 1000, onSave: (html) => save(html) })],
 * });
 * ```
 */
export function autosave(options: AutosaveOptions): TedditorDomPlugin<AutosaveOptions> {
  if (typeof options?.onSave !== 'function') {
    throw new TypeError('Tedditor: autosave() needs an onSave function.');
  }

  return definePlugin({
    name: 'autosave',
    options,
    setup({ editor }, resolved) {
      const delay = Math.max(0, resolved.delay ?? 800);
      let timer: ReturnType<typeof setTimeout> | null = null;
      let last = editor.getHTML();

      const unsubscribe = editor.on('change', ({ html }) => {
        if (html === last) return;
        if (timer) clearTimeout(timer);

        timer = setTimeout(() => {
          timer = null;
          last = editor.getHTML();
          void resolved.onSave(last);
        }, delay);
      });

      return () => {
        if (timer) clearTimeout(timer);
        unsubscribe();
      };
    },
  });
}
