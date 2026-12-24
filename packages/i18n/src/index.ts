/** Writing direction supported by the editor shell. */
export type Direction = 'ltr' | 'rtl';

export interface LocaleCatalog {
  /** Human-readable locale name, e.g. "English". */
  label?: string;
  /** Writing direction. Defaults to `rtl` for right-to-left locales. */
  dir?: Direction;
  /** Flat key/value message catalog. `{name}` placeholders are interpolated by `t()`. */
  messages: Record<string, string>;
}

export interface I18nOptions {
  /** BCP 47 locale such as `en`, `de` or `ar-EG`. Defaults to `en`. */
  locale?: string;
  /** Host overrides merged over the selected catalog. */
  messages?: Record<string, string>;
  /** Force the writing direction instead of inferring it from the locale. */
  dir?: Direction;
}

export interface Translator {
  readonly locale: string;
  readonly dir: Direction;
  /** Translates a key, falling back to English and then to the key itself. */
  t(key: string, vars?: Record<string, string | number>): string;
  /** Whether the active catalog or overrides define the key. */
  has(key: string): boolean;
}

const RTL_LOCALES = new Set([
  'ar',
  'arc',
  'ckb',
  'dv',
  'fa',
  'he',
  'khw',
  'ks',
  'ku',
  'ps',
  'sd',
  'ur',
  'yi',
]);

/** Infers the writing direction from a locale tag (`ar-EG` → `rtl`). */
export function localeDirection(locale: string): Direction {
  const language = locale.toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LOCALES.has(language) ? 'rtl' : 'ltr';
}

export const en: LocaleCatalog = {
  label: 'English',
  dir: 'ltr',
  messages: {
    'editor.ariaLabel': 'Rich text editor',
    'editor.sourceModeOn': 'Source mode on',
    'editor.sourceModeOff': 'Source mode off',
    'editor.formattingOn': '{command} on',
    'editor.formattingOff': '{command} off',
    'editor.blockApplied': '{command} applied',
    'editor.blockRemoved': '{command} removed',
    'editor.undoDone': 'Change undone',
    'editor.redoDone': 'Change redone',
    'editor.clearFormattingDone': 'Formatting cleared',
    'editor.task': 'Task',
    'editor.taskChecked': 'Task checked',
    'editor.taskUnchecked': 'Task unchecked',
    'source.ariaLabel': '{name} — HTML source',
    'toolbar.ariaLabel': 'Formatting',
    'toolbar.more': 'More formatting',
    'toolbar.moreItem': 'More formatting',

    'command.bold': 'Bold',
    'command.italic': 'Italic',
    'command.underline': 'Underline',
    'command.strike': 'Strikethrough',
    'command.code': 'Inline code',
    'command.link': 'Insert or edit link',
    'command.superscript': 'Superscript',
    'command.subscript': 'Subscript',
    'command.clearFormatting': 'Clear formatting',
    'command.paragraph': 'Paragraph',
    'command.h1': 'Heading 1',
    'command.h2': 'Heading 2',
    'command.h3': 'Heading 3',
    'command.bulletList': 'Bullet list',
    'command.orderedList': 'Ordered list',
    'command.taskList': 'Task list',
    'command.blockquote': 'Blockquote',
    'command.image': 'Insert image',
    'command.table': 'Insert table',
    'command.addRow': 'Add row below',
    'command.addColumn': 'Add column right',
    'command.deleteRow': 'Delete row',
    'command.deleteColumn': 'Delete column',
    'command.mergeCells': 'Merge selected cells',
    'command.splitCell': 'Split the merged cell',
    'command.headerRow': 'Toggle header row',
    'command.headerColumn': 'Toggle header column',
    'command.distributeColumns': 'Distribute column widths evenly',
    'command.striped': 'Toggle striped rows',
    'command.bordered': 'Toggle a stronger outer border',
    'command.compact': 'Toggle compact cell padding',
    'command.deleteTable': 'Delete table',
    'command.spacing': 'Margin and padding',
    'command.source': 'HTML source',
    'command.undo': 'Undo',
    'command.redo': 'Redo',

    'select.align': 'Alignment',
    'select.color': 'Text color',
    'select.highlight': 'Highlight',
    'select.align.default': 'Default alignment',
    'select.align.left': 'Align left',
    'select.align.center': 'Align center',
    'select.align.right': 'Align right',
    'select.align.justify': 'Justify',
    'option.default': 'Default',
    'option.customColor': 'Custom {value}',
    'option.customColorLabel': 'Custom {name}',
    'color.red': 'Red',
    'color.orange': 'Orange',
    'color.yellow': 'Yellow',
    'color.green': 'Green',
    'color.blue': 'Blue',
    'color.purple': 'Purple',
    'color.gray': 'Gray',

    'status.words': '{count} words',
    'status.characters': '{count} characters',
    'status.wordsAndCharacters': '{words} words · {characters} characters',
    'statusbar.label': 'Editor status',

    'dialog.link.label': 'Link',
    'dialog.link.url': 'URL',
    'dialog.link.text': 'Text',
    'dialog.link.textPlaceholder': 'Link text',
    'dialog.link.title': 'Title',
    'dialog.link.titlePlaceholder': 'Optional tooltip',
    'dialog.link.newTab': 'Open in a new tab',
    'dialog.link.apply': 'Apply',
    'dialog.link.remove': 'Remove',
    'dialog.link.cancel': 'Cancel',
    'dialog.link.browse': 'Browse…',
    'dialog.link.invalid': 'Enter a valid http(s), mailto: or tel: URL.',
    'dialog.close': 'Close',

    'bubble.ariaLabel': 'Text formatting',
    'image.ariaLabel': 'Image actions',
    'table.ariaLabel': 'Table actions',
    'table.resize': 'Resize table. Use arrow keys to adjust width or height.',

    'slash.ariaLabel': 'Insert block',
    'slash.group.blocks': 'Blocks',
    'slash.group.insert': 'Insert',
    'slash.empty': 'No matching commands',

    'find.ariaLabel': 'Find and replace',
    'find.placeholder': 'Find',
    'find.previous': 'Previous match',
    'find.next': 'Next match',
    'find.replacePlaceholder': 'Replace with',
    'find.replace': 'Replace',
    'find.replaceAll': 'Replace all',
    'find.noResults': 'No results',
    'find.count': '{total} matches',

    'emoji.ariaLabel': 'Insert emoji',
    'mentions.ariaLabel': 'Mention suggestions',
    'mentions.loading': 'Searching…',
    'mentions.empty': 'No matches',
  },
};

const catalogs = new Map<string, LocaleCatalog>([['en', en]]);
const pending = new Map<string, Promise<LocaleCatalog>>();

function baseLanguage(locale: string): string {
  return locale.toLowerCase().split(/[-_]/)[0] ?? '';
}

function findCatalog(locale: string): LocaleCatalog | undefined {
  const normalized = locale.replace('_', '-').toLowerCase();
  return catalogs.get(normalized) ?? catalogs.get(baseLanguage(normalized));
}

/** Registers or replaces a locale catalog. */
export function registerLocale(locale: string, catalog: LocaleCatalog): void {
  if (!locale.trim()) throw new TypeError('Tedditor: locale names must be non-empty strings.');
  if (!catalog || typeof catalog.messages !== 'object' || catalog.messages === null) {
    throw new TypeError(`Tedditor: locale "${locale}" needs a messages object.`);
  }

  catalogs.set(locale.replace('_', '-').toLowerCase(), catalog);
}

/** Async variant for locales that should load on demand. The result is cached. */
export function loadLocale(
  locale: string,
  loader: () => Promise<LocaleCatalog>,
): Promise<LocaleCatalog> {
  const existing = findCatalog(locale);
  if (existing) return Promise.resolve(existing);

  const key = locale.replace('_', '-').toLowerCase();
  const inFlight = pending.get(key);
  if (inFlight) return inFlight;

  const promise = loader().then((catalog) => {
    registerLocale(locale, catalog);
    pending.delete(key);
    return catalog;
  });

  pending.set(key, promise);
  return promise;
}

/** Locale identifiers that currently have a registered catalog. */
export function availableLocales(): string[] {
  return [...catalogs.keys()].sort();
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/**
 * Builds a translator for a locale. Unknown keys fall back to English, then to the key itself, so a
 * partial community translation never renders blank UI.
 */
export function createTranslator(options: I18nOptions = {}): Translator {
  const locale = (options.locale ?? 'en').replace('_', '-');
  const catalog = findCatalog(locale);
  const messages = { ...(catalog?.messages ?? en.messages), ...(options.messages ?? {}) };
  const dir = options.dir ?? catalog?.dir ?? localeDirection(locale);

  const translate = (key: string, vars?: Record<string, string | number>): string => {
    const template = messages[key] ?? en.messages[key];
    return interpolate(template ?? key, vars);
  };

  return {
    locale,
    dir,
    t: translate,
    has: (key: string) => key in messages || key in en.messages,
  };
}

/** Resets the registry to English only. Intended for tests. */
export function resetLocales(): void {
  catalogs.clear();
  catalogs.set('en', en);
  pending.clear();
}
