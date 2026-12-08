---

"@tedditor/dom": minor
"tedditor": minor
---

Add upload cancellation and retry.

`insertImageFile()` and `replaceImageFile()` now pass an `AbortSignal` to the adapter and track
in-flight uploads by `uploadId`. `cancelUpload(uploadId)` aborts one upload, removes its preview
or restores the previous image, and emits `tedditor:upload-cancel` instead of an error.
`retryUpload(uploadId)` retries a failed upload (or replacement) and `getActiveUploads()` lists
uploads that are still running. Aborting on `destroy()` prevents callbacks from touching a disposed
view.
