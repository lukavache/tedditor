---

'@tedditor/core': minor
'@tedditor/dom': minor
'@tedditor/i18n': minor
'tedditor': minor
---

Add the Phase 6 extensibility surface.

Plugins can declare typed options and defaults, run a `setup()` lifecycle hook with cleanup, add
toolbar start/end items, custom buttons and DOM render slots, contribute status-bar entries, and are
validated for duplicate names and commands. `wordCount()` and `autosave()` ship as reference
plugins. Editors gain `setOptions()`, `getText()`, `setContent()` and `insertContent()`, plus a
`shortcuts` keymap override.

Add `@tedditor/i18n` with English catalogs, locale registration, lazy loading, RTL inference and
`createTranslator()`. The editor routes toolbar, status-bar, source-mode and accessibility strings
through the configured locale, applies `dir="rtl"` when needed, and ships a high-contrast theme,
print styles, per-instance `classNames`, reduced-motion and forced-colors rules.

Dialog focus is trapped and restored, source-mode changes and plugin messages use a polite live
region, toolbar names satisfy WCAG 2.5.3, and an axe Playwright suite checks the editor shell and an
open dialog.
