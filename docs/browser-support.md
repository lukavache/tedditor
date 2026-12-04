# Browser support

Tedditor targets the current and previous major versions of the browsers below. The cross-browser
smoke suite runs on every pull request.

| Browser        | Version     | Desktop | Mobile | Automated coverage         |
| -------------- | ----------- | ------- | ------ | -------------------------- |
| Chrome / Edge  | Current - 1 | Yes     | Yes    | Chromium + Pixel 7 profile |
| Firefox        | Current - 1 | Yes     | —      | Firefox project            |
| Safari         | Current - 1 | Yes     | —      | WebKit project             |
| iOS Safari     | Current - 1 | —       | Yes    | iPhone 14 profile (WebKit) |
| Android Chrome | Current - 1 | —       | Yes    | Pixel 7 profile (Chromium) |

The full end-to-end suite runs on Chromium. Firefox and WebKit run `e2e/browser-matrix.spec.ts`
(render, edit, format, history, tables and paste sanitization). Mobile profiles run
`e2e/mobile.spec.ts` (collapsed toolbar, touch targets, sticky toolbar, CJK/emoji input and wide
tables) plus the IME suite.

## What the automated suite does not cover

- Real virtual keyboards on iOS and Android.
- VoiceOver and NVDA flows (see [accessibility.md](./accessibility.md)).
- Browser-specific IME behaviour beyond Chromium's CDP composition API.
- Safari reader mode, print-to-PDF differences and OS-level high contrast.

Run a manual pass in the target browser before a release:

1. Open `pnpm dev` on the playground and type, select, paste and undo.
2. Open the link, image, spacing, table and source-mode surfaces.
3. Resize to 390 px and check the toolbar overflow, touch targets and table scrolling.
4. Focus the editor on a real phone and confirm the virtual keyboard does not hide the caret or the
   toolbar.
5. Run the checklist in [accessibility.md](./accessibility.md).

## Known constraints

- `container-type: inline-size` powers responsive spacing. Browsers without container queries use
  the viewport media-query fallback.
- The toolbar is `position: sticky`. A host ancestor with `overflow: hidden`, `auto` or `clip` becomes
  the sticky containing block, so the toolbar cannot escape that box and scrolls away with the
  page. Keep wrapper overflow visible if the toolbar should pin to the viewport while the page
  scrolls. The playground card does this explicitly.
- The editor no longer clips its own overflow; the toolbar and statusbar inherit the editor radius,
  and the content area scrolls internally when a host caps the editor height.
- The source-mode preview requires iframe `sandbox` support.
