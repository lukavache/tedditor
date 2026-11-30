---

"@tadditor/core": minor
"@tadditor/dom": minor
"@tadditor/file-manager": minor
"tadditor": minor
---

Add responsive images and native lazy loading.

Image nodes now carry optional `srcset`, `sizes` and `loading` attributes that round-trip through
HTML. `FileItem` gained `srcset`/`sizes`, so a media library can return responsive candidates and the
editor copies them onto the inserted image.

Images inserted through the toolbar, drag/drop, paste or `insertImage()` default to
`loading="lazy"`. Configure the policy with `imageLoading: "lazy" | "eager" | false` or the
`image-loading` element attribute. Unknown `loading` values are dropped on parse.
