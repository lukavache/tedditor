# Migration guides

Tedditor is framework-agnostic and stores clean HTML, so most migrations are a configuration port
plus a pass over stored content. Pick the guide for your current editor:

- [From Jodit](./from-jodit.md)
- [From TinyMCE](./from-tinymce.md)
- [From CKEditor 5](./from-ckeditor5.md)
- [From Tiptap](./from-tiptap.md)

## Common steps

1. Install `tedditor` and its stylesheet.
2. Replace the old editor constructor with `createEditor()` or a framework wrapper.
3. Map toolbar, height, read-only, upload and change-handler options.
4. Convert stored HTML with `parseHtml()`/`serializeHtml()` and re-save it.
5. Re-check plugins: file manager, mentions, emoji, find/replace and word count ship as reference
   plugins or adapter contracts.
6. Run the browser, paste and accessibility checklists in the repository before switching traffic.

If a feature has no equivalent, open a discussion with the stored HTML sample. Tedditor prefers a
small core plus plugins over baking vendor-specific markup into the schema.
