# @tedditor/i18n

Locale catalogs, lazy loading and translation helpers for
[Tedditor](https://github.com/lukavache/tedditor).

## Install

```sh
npm install @tedditor/i18n@beta
```

## Usage

```ts
import { createTranslator, en, registerLocale } from '@tedditor/i18n';

registerLocale('de', {
  label: 'Deutsch',
  messages: {
    'toolbar.ariaLabel': 'Formatierung',
    'command.bold': 'Fett',
  },
});

const t = createTranslator({ locale: 'de' });
t.t('command.bold'); // "Fett"
t.dir; // "ltr"
```

`loadLocale()` imports a locale catalog on demand. Right-to-left locales are detected from the
language tag, and `dir` can be forced when a host app knows better.

Pass `i18n: { locale, messages }` to `createEditor()` to localize one editor, or use
`registerLocale()` for app-wide catalogs.

## Links

- [i18n guide](https://github.com/lukavache/tedditor/blob/main/docs/i18n.md)

MIT licensed.
