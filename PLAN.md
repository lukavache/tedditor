# Tedditor — Step-by-Step Build Plan

**Status:** Phase 0 in progress · **Date:** 2026-11-25 · **Owner:** Luka

**Goal:** An MIT-licensed, framework-agnostic, npm-published rich text editor that is easier to set up than Jodit/TinyMCE/CKEditor, and noticeably better at images, tables, spacing, file management, and source editing.

---

## 0. One-Page Summary

- **Engine:** ProseMirror (MIT) as the internal editing engine, wrapped by Tedditor's own stable API.
- **UI:** Vanilla TypeScript + Web Components. No React/Vue dependency in the host app.
- **Source mode:** CodeMirror 6 + VS Code HTML/CSS language services for Monaco-like completion, linting and formatting. Monaco is an optional adapter.
- **Audience:** CMS/admin panels first (P0), then docs/wiki, LMS and general-purpose (P1), with email builder as a dedicated preset after v1.0 (P2).
- **Packages:** Headless core, DOM/UI layer, feature packages, framework wrappers, presets. Published as `tedditor` and `@tedditor/*`.
- **License:** MIT. No open-core paywall.
- **Timeline:** at ~40 h/week, MVP/alpha in ~6–9 weeks and `1.0.0` in ~20 weeks. At 20 h/week, roughly 9–10 months; at 10 h/week, roughly 18–20 months.
- **Main differentiators:** first-class file-manager adapters, IDE-grade source mode, responsive spacing/breakpoints, clean stable HTML, typed plugin API, framework-native wrappers without lock-in.
- **Name availability:** `tedditor`, `tedditor-editor`, `@tedditor/core` were unclaimed on npm when checked on 2026-11-19. Reserve early.

---

## 1. Product Definition

### 1.1 Vision

> **The editor you can actually own.**
> MIT-licensed, framework-agnostic, batteries included, and designed around the things real products need: media libraries, tables, responsive layout, and source-level control.

### 1.2 Target Users (Priority Order)

**P0 — Primary: CMS & admin panels**

- Product teams building content management, internal tools, dashboards and form-heavy apps.
- Agencies and freelancers who need self-hosted editing without per-seat licensing.
- Teams with existing file storage (S3, Cloudinary, Supabase, Laravel, Django, custom) that must be reused.
- Requirements: clean HTML, forms/validation, roles/permissions, sanitization, tables, images, responsive content and SSR.

**P1 — Secondary: docs/wiki, LMS, general-purpose**

- Docs/wiki teams that need headings/TOC, anchors, code blocks, Markdown, slash menu and paste from docs.
- LMS teams that need media embeds, accessible content, custom blocks (quiz, callout) and mobile support.
- General apps that need a dependable all-round editor.
- Developers who occasionally need to fix markup, CSS or embedded content directly.

**P2 — Specialized: email builder**

- Marketing teams building email templates with table layouts, inline CSS and client-compatible HTML.
- Important: email is a constrained rendering target, not just "rich text". It gets a dedicated preset and export pipeline after v1.0 (see 1.6 and Phase 10).

### 1.3 Jobs To Be Done

1. Drop an editor into any framework in under 10 minutes.
2. Upload, browse and reuse images/attachments from existing storage.
3. Build and edit tables without fighting the browser.
4. Control spacing and layout responsively, not with hand-written CSS.
5. Fix or inspect generated markup in an IDE-quality source view.
6. Extend the editor without forking it.
7. Self-host everything with no license keys or seat counts.

### 1.4 Non-Goals For v1.0

- Real-time collaboration, comments and track changes (plugin territory later).
- Full page builder or website builder.
- DOCX/PDF export, email-builder preset.
- AI writing features.
- Native mobile apps.
- A paid plugin marketplace or open-core model.
- Being a CMS or file-storage service.
- IE11 or older evergreen browsers.
- Pixel-perfect Microsoft Word fidelity.
- Server-side rendering of the editable surface itself (SSR of the host page is supported).

### 1.5 Success Criteria For v1.0

- `npm i tedditor` → working editor in under 10 lines of code.
- React, Vue, Angular and vanilla examples pass CI.
- Core bundle ≤ 100 KB gzip; full preset ≤ 200 KB gzip; source mode lazy-loaded.
- WCAG 2.2 AA target, zero critical `axe` violations.
- HTML in → HTML out is stable and idempotent.
- File-manager adapter demoed with at least three backends.
- Source mode supports format, lint, completion and breakpoint helpers.
- Documentation covers setup, API, plugins, theming, file managers and migration.
- No paid features, no telemetry, no required cloud service.

### 1.6 Audience Fit & Presets

One core, several presets:

| Audience                    | Preset                          | Additional needs                                                                        |
| --------------------------- | ------------------------------- | --------------------------------------------------------------------------------------- |
| CMS/admin (P0)              | Default (`tedditor`)            | Forms, validation, RBAC/audit docs, file manager, tables, sanitization, SSR             |
| General-purpose (P1)        | Default                         | —                                                                                       |
| Docs/wiki (P1)              | `@tedditor/preset-docs` (v1.1)  | TOC, anchors, code highlighting, Markdown, slash menu, footnotes                        |
| LMS (P2)                    | Default + custom nodes          | Quiz/callout/video nodes, accessibility, mobile                                         |
| Email builder (specialized) | `@tedditor/preset-email` (v1.2) | Table layout blocks, inline CSS, constrained schema, client-compat lint, export/preview |

**Why email is separate:** email clients (Outlook, Gmail, Apple Mail) do not support the full web feature set. A normal rich-text document with flexbox, `<style>` blocks or JavaScript will break in many clients. An email preset needs:

- A constrained schema: tables, images, text, buttons, spacers, columns.
- Table-based layout and inline CSS.
- A compatibility linter (unsupported CSS, missing `alt`, width overflow, dark-mode issues).
- An exporter that produces client-safe HTML and plain text.
- Preview/testing integrations and a link/UTM helper.

That is a different product surface, so it should not block the core editor's v1.0. It can share `@tedditor/core` and the serializer, but it needs its own schema, UI blocks and export pipeline.

---

## 2. Product Principles & Differentiators

1. **Own your stack.** MIT, fully self-hostable, no open-core traps, no vendor lock-in.
2. **File manager as a first-class port.** Not just an upload URL — browse, upload, resolve URLs, metadata and custom UI.
3. **IDE-grade source mode without Monaco's weight.** CodeMirror 6 + VS Code language services, with Monaco as an opt-in adapter.
4. **Responsive by default.** Per-block spacing, widths and breakpoints using container queries, with RTL support.
5. **Clean, stable HTML.** Semantic output, deterministic serializer, no vendor class soup.
6. **Framework-native, framework-agnostic.** One custom element + thin wrappers for React, Vue and Angular.
7. **Typed plugin API with UI slots.** Extend commands, nodes, toolbar, menus, dialogs and options.
8. **Accessibility and mobile are requirements,** not afterthoughts.
9. **Predictable bundle.** Core is lean; heavy features load on demand.
10. **Documentation that respects your time.** Copy-paste examples, live playground, honest comparisons.

---

## 3. Key Technical Decisions

| Area          | Recommendation                                                                  | Alternatives Considered                 | Why                                                                     |
| ------------- | ------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------- |
| Editor engine | **ProseMirror**                                                                 | Lexical, Tiptap, custom contenteditable | Mature schema, transactions, IME, tables, undo, collaboration path; MIT |
| UI layer      | **Vanilla TS + Web Components**                                                 | React/Preact internally, Svelte         | No framework in host apps; small; `<tedditor-editor>` for CDN/vanilla   |
| Source mode   | **CodeMirror 6 + `vscode-html-languageservice` / `vscode-css-languageservice`** | Monaco only, Ace, custom                | Monaco-like completion/lint at a fraction of the size; lazy-loaded      |
| Styling       | **CSS custom properties + `@layer` + container queries**                        | Tailwind, CSS-in-JS                     | Easy overrides, no build coupling, responsive layout                    |
| Public API    | **Typed command bus + plugin registry**                                         | Raw ProseMirror API, event-only API     | Stable surface; escape hatch to engine internals                        |
| Build         | **pnpm + Turborepo + tsup + Vite**                                              | Nx, unbuild, plain Rollup               | ESM + CJS + types, fast, simple                                         |
| Docs          | **Astro Starlight + TypeDoc**                                                   | VitePress, Docusaurus                   | Strong OSS docs, search, versioning                                     |
| Tests         | **Vitest + Playwright + axe + size-limit**                                      | Jest, Cypress                           | Real-browser coverage plus fast unit tests                              |
| License       | **MIT**                                                                         | Apache-2.0, MPL-2.0                     | Maximum adoption; simple                                                |
| Package names | **`tedditor` + `@tedditor/*`**                                                  | `tedditor-editor`                       | Checked available 2026-11-19; reserve early                             |

### 3.1 Why ProseMirror

**ProseMirror is not a ready-made editor like Jodit, TinyMCE or CKEditor.** It is an editor _toolkit/engine_: a document model and schema, state and transactions, a contenteditable view, undo, input rules, and building blocks for tables and collaboration. It deliberately does not ship a toolbar, dialogs, file manager, themes or source mode. Tiptap is a product built on top of ProseMirror; Tedditor would be another, with its own UI, API and feature set.

- Handles the hard contenteditable problems: composition/IME, selection, clipboard, undo, input rules.
- A schema guarantees clean, valid HTML rather than browser-generated markup.
- `prosemirror-tables` is mature; `y-prosemirror` gives a future collaboration path.
- Framework-agnostic by design; MIT licensed.
- **Trade-off:** steep learning curve. We keep ProseMirror internal and expose Tedditor's own API; advanced users get `editor.engine` as an escape hatch.

#### Does ProseMirror limit us?

For the CMS/admin scope, no. The constraints it imposes are the ones we want. The table below lists the usual concerns and how they are handled:

| Concern                                   | Impact                                                                         | Mitigation                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Schema-based model rejects arbitrary HTML | Cannot store any wild markup in the WYSIWYG document                           | Extend the schema; add a sanitized raw-HTML block; use source mode for edge cases |
| No built-in UI                            | Toolbar, dialogs, menus and file manager must be built                         | That is Tedditor's product layer, not an engine gap                               |
| Tables                                    | `prosemirror-tables` covers standard tables; complex layouts need custom nodes | Use it, add custom table UI; email layout is a separate preset                    |
| Pagination/page breaks                    | Not built in                                                                   | Add a custom node/plugin if a CMS needs print pagination                          |
| Arbitrary inline styles                   | Schema constrains them                                                         | Allowlisted style attributes only; this improves security and output quality      |
| Email HTML                                | Not a good fit for full email-client compatibility                             | Dedicated `@tedditor/preset-email` with table layout and inline-CSS exporter      |
| Very large documents                      | Needs measurement                                                              | Benchmark, lazy-load features, optimize; ProseMirror powers large editors         |
| Collaboration                             | Not built in                                                                   | `y-prosemirror` plugin path                                                       |
| Bundle size                               | Engine has a cost                                                              | Tree-shake, lazy-load features, enforce budgets                                   |

**Decision:** use ProseMirror. Revisit only if a required feature cannot be expressed as a schema extension or a custom node/view after a time-boxed spike. A from-scratch engine would cost months before matching ProseMirror's IME, undo, paste and table behavior.

**Why not a custom contenteditable engine:** it is a multi-year project before it matches ProseMirror's edge-case coverage, and browser quirks are not the product differentiator.

**Why not Tiptap:** excellent DX, but it adds another abstraction and some extensions are commercial. We want our own UI, API and licensing story. Revisit only if schedule pressure demands it.

**Why not Lexical:** strong engine, but a more React-centric ecosystem and less mature vanilla/multi-framework story for this scope.

### 3.2 Why Vanilla UI + Web Components

- Host apps should not ship a second React/Vue runtime because of the editor.
- A custom element gives CDN users and non-framework users a first-class path.
- The same DOM/UI layer powers all framework wrappers, reducing drift.
- Complex widgets use small focused primitives (popover, dialog, menu) rather than a full UI framework.

### 3.3 Why CodeMirror 6 + VS Code Language Services

- CodeMirror 6 is modular, mobile-friendly and far smaller than Monaco.
- `vscode-html-languageservice` and `vscode-css-languageservice` provide real completion, hover, diagnostics and document symbols — the same engines Monaco uses.
- Emmet support is available via `@emmetio/codemirror-plugin`.
- Formatting runs in a Web Worker to avoid blocking typing.
- Monaco remains available through `@tedditor/monaco` for teams that want the full IDE.

### 3.4 Styling Strategy

- Prefix all runtime classes with `td-`.
- CSS layers: `@layer td.tokens, td.base, td.components, td.theme;` so host styles win predictably.
- Theme tokens as CSS variables (`--td-color-primary`, `--td-radius-md`, etc.).
- Light, dark, auto and high-contrast themes.
- Logical properties (`margin-inline-start`, etc.) for RTL.
- Container queries for editor-width breakpoints, not just viewport breakpoints.
- No CSS reset leakage: everything is scoped under `.td-editor`.

### 3.5 Public API Principles

- One config object per editor; no hundred-prop explosion.
- Everything the UI can do is a command; the UI is just a consumer of the public API.
- Typed events with payloads; no DOM event soup.
- Declarative wrappers, imperative escape hatches.
- Stable HTML contract, versioned serializer.
- Plugin-first for non-core features.

### 3.6 Tooling Baseline

- Node 20/22 LTS, pnpm workspaces, Turborepo.
- TypeScript strict, ESM-first, dual ESM/CJS builds + `.d.ts`.
- `tsup` for packages; Vite for playground/docs; Lightning CSS for CSS processing.
- ESLint + Prettier (or Biome as an alternative), Conventional Commits, Changesets.
- GitHub Actions: typecheck, lint, unit, build, Playwright, size-limit, `publint`, `attw`, CodeQL.
- `pkg.pr.new` preview packages for pull requests.

### 3.7 License, Naming & Legal

- **Code:** MIT. Use DCO sign-off, not a CLA, to keep contributions frictionless.
- **Dependencies:** ProseMirror (MIT), CodeMirror (MIT), Floating UI (MIT), DOMPurify (Apache-2.0/MPL-2.0), VS Code language services (MIT). Add a license audit in CI.
- **Avoid:** GPL/commercial-only editor dependencies.
- **Name:** check trademark before launch; reserve `tedditor` on npm, the `@tedditor` scope, a GitHub org and a domain.
- **Third-party notices:** generate `THIRD_PARTY_NOTICES.md` and an SBOM per release.

## 4. Architecture

### 4.1 Layers

```
Host app (React / Vue / Angular / vanilla / CDN)
        │
        ├── @tedditor/react / @tedditor/vue / @tedditor/angular   (thin wrappers)
        │                     │
        └──────────────► <tedditor-editor>  (custom element)
                              │
                        @tedditor/dom  (UI shell, toolbar, dialogs, theming)
                              │
        ┌───────────────┬─────┴─────────┬────────────────┐
   @tedditor/table    @tedditor/image   @tedditor/source-code  @tedditor/i18n
        └───────────────┴─────┬─────────┴────────────────┘
                              │
                        @tedditor/core
           (schema, state, commands, plugins, serializer)
                              │
                        ProseMirror (MIT)

  @tedditor/preset-full = dom + table + image + file-manager + source-code + i18n
```

### 4.2 Data Flow

```
config ──► createEditor ──► plugin registry ──► schema ──► EditorState
                                                              │
toolbar click ──► command ──► transaction ──► new state ──► view update
                                                              │
                                        serializer ◄──────────┘
                                            │
                                      change event ──► host app
external value ──► setContent (no emit) ──► transaction ──► view
source mode ──► serialize ──► CodeMirror ──► sanitize/parse ──► setContent
file manager ──► browse/upload ──► insert image or link
```

### 4.3 Package Map

| Package                  | Purpose                                                                                                               | Depends on        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `@tedditor/core`         | Headless engine: schema builder, commands, history, input/paste rules, serializer, sanitizer, plugin registry, events | ProseMirror       |
| `@tedditor/dom`          | Mounting, contenteditable view, toolbar, menus, dialogs, tooltips, theming runtime, `<tedditor-editor>`               | core              |
| `@tedditor/table`        | Table schema, commands, toolbar and context menu UI                                                                   | core, dom         |
| `@tedditor/image`        | Image node, upload pipeline, resize handles, caption, file-manager picker                                             | core, dom         |
| `@tedditor/file-manager` | Adapter types, default upload adapter, browse modal, URL helpers                                                      | core, dom         |
| `@tedditor/source-code`  | Source mode with CodeMirror 6, HTML/CSS services, formatting, lint                                                    | core, dom         |
| `@tedditor/monaco`       | Optional Monaco adapter for source mode                                                                               | core, source-code |
| `@tedditor/themes`       | Light/dark/high-contrast themes, tokens, print styles                                                                 | none              |
| `@tedditor/i18n`         | Message catalogs, locale registration, RTL helpers                                                                    | core              |
| `@tedditor/preset-full`  | Bundles core + dom + table + image + file-manager + source-code + i18n                                                | all               |
| `@tedditor/react`        | React wrapper                                                                                                         | dom               |
| `@tedditor/vue`          | Vue 3 wrapper                                                                                                         | dom               |
| `@tedditor/angular`      | Angular standalone component + ControlValueAccessor                                                                   | dom               |
| `tedditor`               | Meta package: full preset + styles + `define` entry                                                                   | preset-full       |

Internal, unpublished: `@tedditor/shared` (utils), `@tedditor/test-utils`, config packages.

**Planned presets:** `@tedditor/preset-docs` (v1.1) and `@tedditor/preset-email` (v1.2). The default `tedditor` preset is optimized for CMS/admin and general-purpose use. See 1.6.

### 4.4 HTML Output Contract

- Semantic tags only: `<p>`, `<h1>`–`<h6>`, `<ul>`, `<ol>`, `<blockquote>`, `<pre><code>`, `<table>`, `<figure>`, `<img>`, `<a>`.
- Runtime classes use the `td-` namespace and are not part of the content contract.
- Stable attribute order for snapshot tests.
- Captioned images use `<figure><img …><figcaption>…</figcaption></figure>`.
- Table column widths use `<colgroup><col style="width: …">`.
- Links default to safe `rel` values when `target="_blank"`.
- Plugin state uses `data-td-*` attributes, documented per plugin.
- The serializer must be idempotent: `parse(serialize(doc))` produces an equivalent doc.
- Layout styles are the only inline styles allowed, and only after value validation; a CSP-safe mode emits scoped styles instead.

### 4.5 Responsive Spacing & Breakpoints

**Data model**

```ts
type SpacingUnit = 'px' | 'rem' | 'em' | '%';
type SpacingValue = { value: number; unit: SpacingUnit } | 'auto';

interface BoxSpacing {
  blockStart?: SpacingValue;
  blockEnd?: SpacingValue;
  inlineStart?: SpacingValue;
  inlineEnd?: SpacingValue;
}

interface ResponsiveSpacing {
  base: BoxSpacing;
  sm?: Partial<BoxSpacing>;
  md?: Partial<BoxSpacing>;
  lg?: Partial<BoxSpacing>;
  xl?: Partial<BoxSpacing>;
}
```

**Phase 0 spike (shipped subset)**

The first implementation uses a token model instead of arbitrary values; see
`docs/adr/0006-token-based-spacing.md`:

- `spacing` is `none | xs | sm | md | lg | xl | null` on `paragraph` and `heading`.
- Serialized as `data-td-spacing`; unknown values are dropped on parse and rejected by commands.
- CSS sets `--td-block-gap` per block, and a container query scales tokens for narrow editors.
- Public API: `editor.setSpacing(token | null)` / `editor.getSpacing()`.

**Rendering (full model)**

- Node attrs store `spacing`, `blockWidth`, `align` and optional per-breakpoint overrides.
- A per-editor stylesheet is generated and scoped by editor instance ID.
- Values become CSS custom properties; container queries switch breakpoints based on **editor width**, not viewport width.
- Static fallback uses viewport media queries when container queries are unavailable.
- RTL works automatically because logical properties are used.
- CSP mode: generated stylesheet with a nonce instead of inline `style` attributes.

**UI**

- Box-model editor with linked/unlinked sides.
- Units, presets, reset, arrow-key nudging.
- Breakpoint tabs with "inherits from base" indicators.
- Live preview inside the canvas and a read-only preview toggle.

### 4.6 File Manager Contract

The file manager is a port, not a fixed upload form.

```ts
export interface FileItem {
  id: string;
  name: string;
  url: string;
  mime: string;
  size?: number;
  width?: number;
  height?: number;
  alt?: string;
  metadata?: Record<string, unknown>;
}

export interface FileManagerAdapter {
  browse?(ctx: BrowseContext): Promise<FileItem | FileItem[] | null>;
  upload?(file: File, ctx: UploadContext): Promise<FileItem>;
  list?(query: ListQuery): Promise<FileItem[]>;
  remove?(item: FileItem): Promise<void>;
  resolveUrl?(item: FileItem, variant?: UrlVariant): string;
  getMetadata?(item: FileItem): Promise<FileMetadata>;
}
```

- `browse` lets the host open its own modal and resolve with a selection.
- The built-in browser modal is optional and adapter-driven.
- `resolveUrl` supports thumbnails, transformed variants and responsive `srcset`.
- Upload supports progress, cancel, retry, MIME/size hints and error events.
- The same adapter powers image insertion and attachment/link picking.
- Default adapter: configurable upload endpoint with request/response mapping.

### 4.7 Source Mode Model

**Phase 0 spike (shipped subset)**

See `docs/adr/0003-source-mode-codemirror.md` for results and measurements.

- `@tedditor/source-code` wraps CodeMirror 6 behind a `SourceEditor` interface.
- `@tedditor/dom` lazy-loads it with `import()`; the initial editor bundle grows by ~1 KB gzip.
- Toggle from the toolbar (`HTML` button) or `editor.toggleSourceMode()`.
- HTML is formatted on entry; `Mod-Enter` applies, `Escape` exits.
- Completion/hover for HTML and for CSS inside `<style>`; CSS validation mapped to the document.
- HTML tag-balance diagnostics are local because the language service ships no diagnostics.
- Open: Emmet, worker formatting, split preview, lossy warning, Monaco adapter, bundle trimming.

**Full model**

- Toggle between WYSIWYG and source without losing undo history where possible.
- **Enter source mode:** serialize current document to formatted HTML.
- **Edit:** CodeMirror 6 with syntax highlighting, bracket matching, search, Emmet, completion and lint.
- **HTML intelligence:** `vscode-html-languageservice` for tags, attributes, hover and diagnostics.
- **CSS intelligence:** `vscode-css-languageservice` for properties, values and breakpoint blocks.
- **Format document:** Prettier standalone or `js-beautify` in a Web Worker (size-aware).
- **Live preview:** optional split pane; scripts never execute in preview.
- **Apply:** parse → sanitize → validate → replace document in a transaction; show a lossy-content warning when unsupported markup is dropped.
- **Advanced escape hatch:** a sanitized "raw HTML" block for markup the schema cannot represent.
- **Monaco adapter:** same interface, opt-in package.

### 4.8 Plugin Model

```ts
export interface TedditorPlugin<O = unknown> {
  name: string;
  nodes?: Record<string, NodeSpec>;
  marks?: Record<string, MarkSpec>;
  commands?: Record<string, Command>;
  toolbar?: ToolbarContribution[];
  menus?: MenuContribution[];
  keymap?: KeyBinding[];
  inputRules?: InputRule[];
  pasteRules?: PasteRule[];
  options?: OptionSchema<O>;
  setup?(ctx: PluginContext, options: O): void | Cleanup;
}
```

- `definePlugin()` helper for inference and docs generation.
- UI slots: toolbar start/end, bubble menu, slash menu, status bar, image toolbar, table menu, dialogs, source-mode header.
- Conflict detection for duplicate names and overlapping keymaps.
- Escape hatch: `enginePlugins` for raw ProseMirror plugins.
- Every non-essential feature ships as a plugin, including tables, images and source mode.

### 4.9 Public API Sketches

**Vanilla**

```ts
import { createEditor } from 'tedditor';
import 'tedditor/style.css';

const editor = createEditor({
  target: '#editor',
  content: '<p>Hello <strong>world</strong></p>',
  toolbar: 'full',
  fileManager: {
    upload: async (file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      url: await upload(file),
      mime: file.type,
    }),
  },
  image: { resize: true, caption: true },
  spacing: { enabled: true },
  sourceCode: { enabled: true },
  onChange: ({ html }) => console.log(html),
});

editor.commands.toggleBold();
editor.getHTML();
editor.destroy();
```

**Custom element**

```html
<tedditor-editor name="body" placeholder="Start writing…"></tedditor-editor>
<script type="module">
  import 'tedditor/define';
  import 'tedditor/style.css';
  const el = document.querySelector('tedditor-editor');
  el.config = { toolbar: 'full' };
  el.addEventListener('tedditor:change', (e) => console.log(e.detail.html));
</script>
```

**React**

```tsx
import { Tedditor } from '@tedditor/react';
import '@tedditor/themes/light.css';

<Tedditor value={html} onChange={setHtml} config={{ toolbar: 'full' }} />;
```

**Vue**

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Tedditor } from '@tedditor/vue';
const html = ref('<p>Hello</p>');
</script>

<template>
  <Tedditor v-model="html" :config="{ toolbar: 'full' }" />
</template>
```

**Angular**

```ts
@Component({
  standalone: true,
  imports: [TedditorComponent],
  template: `<tedditor-editor formControlName="body" [config]="config" />`,
})
export class ArticleForm {}
```

**Config shape (abridged)**

```ts
interface TedditorConfig {
  content?: string | JSONContent;
  target?: Element | string;
  toolbar?: ToolbarItem[] | 'full' | 'minimal' | false;
  bubbleMenu?: boolean | ToolbarItem[];
  slashMenu?: boolean;
  plugins?: TedditorPlugin[];
  fileManager?: FileManagerAdapter | FileManagerConfig;
  image?: ImageConfig;
  table?: TableConfig;
  link?: LinkConfig;
  spacing?: SpacingConfig;
  breakpoints?: Breakpoint[];
  sourceCode?: SourceCodeConfig | false;
  theme?: 'light' | 'dark' | 'auto' | ThemeConfig;
  i18n?: { locale: string; messages?: Record<string, string> };
  readOnly?: boolean;
  placeholder?: string;
  name?: string;
  required?: boolean;
  sanitize?: SanitizeConfig;
  shortcuts?: Record<string, string | false>;
  classNames?: Partial<Record<SlotName, string>>;
  onChange?: (payload: ChangePayload) => void;
  onReady?: (editor: TedditorEditor) => void;
  onError?: (error: TedditorError) => void;
}
```

### 4.10 Repository Layout

```
tedditor/
├─ package.json                 # private root
├─ pnpm-workspace.yaml
├─ turbo.json
├─ tsconfig.base.json
├─ .changeset/
├─ packages/
│  ├─ core/
│  ├─ dom/
│  ├─ table/
│  ├─ image/
│  ├─ file-manager/
│  ├─ source-code/
│  ├─ monaco/
│  ├─ themes/
│  ├─ i18n/
│  ├─ preset-full/
│  ├─ react/
│  ├─ vue/
│  ├─ angular/
│  └─ shared/                   # internal
├─ apps/
│  ├─ docs/                     # Astro Starlight
│  ├─ playground/               # feature lab
│  └─ e2e/                      # Playwright
├─ examples/
│  ├─ vanilla/
│  ├─ react/
│  ├─ vue/
│  └─ angular/
├─ tests/
│  └─ fixtures/                 # paste, HTML, XSS, tables
└─ .github/workflows/
```

## 5. Roadmap

Estimates assume **one full-time developer** — about 40 hours per week dedicated to Tedditor. "Part-time" means whatever hours you can consistently give alongside other work; calendar time scales roughly inversely with weekly hours:

| Hours/week | Approx. time to v1.0 |
| ---------: | -------------------: |
|         40 | ~5 months (20 weeks) |
|         20 |         ~9–10 months |
|         10 |        ~18–20 months |

Add a 25–30% buffer for browser bugs, reviews and release work. The phase order stays the same; only the dates move.

### Feature Scope At A Glance

| Feature                                         | MVP (week 9) | v1.0 (week 20) | Post-1.0                          |
| ----------------------------------------------- | ------------ | -------------- | --------------------------------- |
| Basic formatting, headings, lists, quotes, code | ✅           | Stable         | —                                 |
| Links and link dialog                           | ✅           | Stable         | —                                 |
| Undo/redo, shortcuts, paste handling            | ✅           | Stable         | —                                 |
| Images, upload, resize, caption, alt            | ✅           | Stable         | Crop/filters                      |
| File-manager adapter + browse modal             | ✅           | Stable         | Cloud presets                     |
| Tables                                          | Basic        | Advanced       | CSV import, spreadsheet formulas  |
| Responsive spacing/breakpoints                  | ✅           | Stable         | Visual theme designer             |
| Source mode (CodeMirror, lint, completion)      | —            | ✅             | Monaco parity, full-document mode |
| CSS breakpoint helpers                          | —            | ✅             | Visual responsive inspector       |
| React/Vue/Angular/custom element                | React/Vue    | All            | Svelte/Solid                      |
| Plugin API + UI slots                           | Internal     | Public         | Community marketplace             |
| i18n/RTL, themes, a11y                          | Basic        | Complete       | More locales                      |
| Collaboration, comments, track changes          | —            | —              | Yjs plugin                        |
| AI, DOCX/PDF, email preset                      | —            | —              | Plugins                           |
| Markdown, math, diagrams, mentions              | —            | —              | Plugins                           |

### Phase 0 — Foundation & De-Risking (Week 1)

**Goal:** A working monorepo, locked decisions, and spikes that prove the risky parts.

**Tasks**

- [x] Finalize the product brief, personas, non-goals and success criteria in this document.
- [ ] Check the `Tedditor` name/trademark; reserve npm `tedditor`, the `@tedditor` scope, a GitHub org and a domain.
  - npm availability was checked on 2026-11-19: `tedditor`, `tedditor-editor` and `@tedditor/core` were unclaimed. Registering them is still pending.
- [x] Add `LICENSE` (MIT), `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`. `SUPPORT.md` is still missing.
- [x] Scaffold the monorepo: pnpm workspaces, Turborepo, TypeScript strict, Biome (lint + format), Vitest, Playwright, Changesets.
  - `size-limit` budgets and `publint`/`attw` package checks are wired into `pnpm size`,
    `pnpm check:packages` and CI.
- [x] Set up CI with typecheck, lint, unit tests, build and a Playwright job.
  - The quality job also runs bundle-size budgets and package-publishing checks.
- [x] Write ADRs 0001–0007 (engine, vanilla UI, source mode, styling, package boundaries, token
      spacing, images/file manager).
- [x] Run the feasibility spikes:
  1. ProseMirror + `prosemirror-tables` + spacing attrs + container-query stylesheet.
  2. CodeMirror 6 + `vscode-html-languageservice` completion/lint + formatter worker.
  3. `<tedditor-editor>` custom element with form association + React/Vue wrappers.
  4. HTML round-trip corpus + sanitizer allowlist.
  5. Images + file-manager adapter (added after the first four proved the foundations).
  - Spike 1 is done: tables, row/column/merge/delete commands, contextual toolbar buttons, token
    spacing with `data-td-spacing` and a container query (ADR-0006). Spike demo lives in the
    playground.
  - Spike 2 is done: `@tedditor/source-code` with lazy-loaded CodeMirror, HTML/CSS completion and
    hover, CSS validation, local HTML tag diagnostics, formatter on entry, `Mod-Enter` apply and
    `Escape` exit. Measured at ~481 KB gzip in its own chunk; trimming is a follow-up.
  - Spike 3 is done for vanilla + React: form-associated `<tedditor-editor>` in `@tedditor/dom`
    (`defineTedditorElement()`, `value`/`readOnly`/`getEditor()`, `tedditor:change`/`tedditor:ready`,
    form reset/disabled/state-restore) and the `@tedditor/react` wrapper. Vue/Angular wrappers and a
    shared conformance suite are still open.
  - Spike 4 has a first version: the HTML round-trip and sanitizer tests in
    `packages/core/test/document.test.ts`, plus table and spacing cases.
  - Spike 5 is done: inline `image` node with safe URL parsing/serialization, drag-drop and paste
    insertion, a `blob:` preview pipeline, and `@tedditor/file-manager` with the adapter contract,
    runtime validation, a reusable file picker and an XHR multipart upload adapter. A data-URL
    fallback keeps offline demos working. See ADR-0007.
- [x] Create a "hello world" playground. The Astro Starlight docs site is not set up yet.
- [x] Freeze the HTML output contract and event names for alpha.
  - `docs/html-output-contract.md` defines the allowed HTML, URL policy, event payloads and the
    versioning rules. Ordered-list `start` values were added to the sanitizer allowlist while
    writing it.

**Current Phase 0 state (all five spikes have a first version)**

- `@tedditor/core`: ProseMirror schema with tables, images, sanitized parse/serialize, commands
  (formatting, lists, quotes, tables, spacing, images), input rules, table keymap.
- `@tedditor/dom`: `createEditor()` / `TedditorEditor`, toolbar presets, active states, contextual table
  tools, `setSpacing()` / `getSpacing()` / `insertTable()`, `insertImage()` /
  `insertImageFile()` / `setFileManager()`, image picker, drop/paste insertion, an image node view
  with corner-handle resizing, move/copy drag semantics and cursor affordances, source-mode toggle,
  read-only, destroy, form-associated `<tedditor-editor>` custom element.
- `@tedditor/file-manager`: `FileManagerAdapter` contract, runtime validation, reusable file picker,
  data-URL helper and an XHR multipart adapter with progress and abort.
- `@tedditor/source-code`: CodeMirror 6 editor, HTML/CSS language features, formatter, source theme.
- `@tedditor/react`: thin wrapper over `<tedditor-editor>` with typed props, event forwarding, controlled
  `value`, `fileManager` prop and an imperative handle.
- `tedditor`: meta package re-exporting core, dom and file-manager.
- Playground at `http://localhost:5173` with live HTML output, a table, a spacing select, an
  insert-table button, image upload with mock progress, the source-mode toggle, and a separate
  form/custom-element page.
- 104 unit tests and 13 Playwright tests passing.
- `pnpm test`, `pnpm test:e2e`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm check:packages` and
  `pnpm size` all pass.
- Known gaps: no Vue/Angular wrappers or shared wrapper conformance suite, no browse modal, image
  caption/alt prompt or `@tedditor/image` package yet, no attachment/link picker, no S3/Cloudinary
  example adapters, no Starlight docs, spacing is token-only, no row/column header options in the UI,
  source mode has no Emmet, worker formatting, split preview or lossy warning, and its chunk needs
  trimming.

**Next in Phase 0:** reserve the npm names (`tedditor`, `@tedditor` scope) and create the GitHub org and
domain; that needs the maintainer's accounts. Everything else is ready for Phase 1.

**Deliverables:** repo, ADRs, five spike demos, CI green, docs skeleton.

**Exit criteria:** spikes prove feasibility and rough bundle sizes; build/test/dev commands work; API RFC reviewed.

---

### Phase 1 — Core MVP (Weeks 2–4)

**Goal:** A genuinely usable editor with a stable API, toolbar and clean output.

**Progress (2026-11-26):** Phase 1 is complete apart from third-party schema extensions. Formatting,
task lists, alignment, color/highlight, links, paste handling, the responsive toolbar, bubble menu,
typed events, config validation, plugin commands and command chaining all ship with unit and
Playwright coverage.

**Core (`@tedditor/core`)**

- [x] Base schema for paragraphs, headings, lists, links, images, tables, task lists and marks.
- [ ] Schema builder for third-party node/mark extensions. (The alpha schema is fixed; the plugin
      registry covers ProseMirror plugins, commands and toolbar items.)
- [x] Editor state, transaction wrapper, command bus (`commands`, `chain`, `can`, `isActive`).
- [x] History/undo-redo with sensible grouping.
- [x] Keyboard shortcuts and configurable keymap.
- [x] Input rules (markdown-style shortcuts) and paste rules.
- [x] HTML serializer/parser with deterministic output.
- [x] Sanitizer with allowlist and URL protocol checks.
- [x] Typed event emitter (`ready`, `change`, `selection`, `focus`, `blur`, `error`).
- [x] Options merge/validation and plugin registry.

**Features**

- [x] Marks: bold, italic, underline, strikethrough, inline code, superscript, subscript.
- [x] Blocks: paragraph, H1–H6, blockquote, code block, horizontal rule.
- [x] Lists: bullet, ordered, task list.
- [x] Alignment: left, center, right, justify.
- [x] Links: insert/edit/remove, autolink, target/rel handling, validation. (Dialog, editing,
      removal, new-tab `rel`, validation and autolink.)
- [x] Text color and highlight (named palette plus custom hex values).
- [x] Clear formatting, select all, paste as plain text, drop handling. (Shift+paste inserts plain
      text; clear formatting, select all and image drops are done.)
- [x] Placeholder, read-only, autofocus.
- [x] Hidden input for form submission; `required` support. (`required` uses `ElementInternals`.)

**DOM/UI (`@tedditor/dom`)**

- [x] Mount/unmount lifecycle and multiple instances per page.
- [x] Toolbar renderer with groups, separators, dropdowns and overflow menu. (Items collapse into a
      More menu below 560px and wrap above it.)
- [x] Toggle/button state via selector-based subscriptions (no per-keystroke re-render).
- [x] Bubble menu for text selection.
- [x] Link dialog with keyboard and focus management.
- [x] Tooltips, roving tabindex, ARIA toolbar semantics. (Native titles, `aria-pressed`, roving
      tabindex with arrow/Home/End navigation.)
- [x] Base light/dark theme and tokens.
- [x] Responsive toolbar via `ResizeObserver`.

**Quality**

- [x] Unit tests for commands, serializer, sanitizer and schema.
- [x] Playwright smoke suite in Chromium/Firefox/WebKit.
- [x] Paste fixture corpus v1 (plain text, HTML, Word, Google Docs).
- [x] Bundle budget enforced in CI.
- [x] Vanilla example and docs quick start.

**Deliverables:** `tedditor@0.1.0-alpha` (core + dom + basic preset).

**Exit criteria:** 10-line vanilla example works; editing, formatting, links, lists, undo and paste are reliable; output is sanitized and stable; CI green.

---

### Phase 2 - Images & File Manager (Weeks 5-6)

**Goal:** Real media workflows, not just an image URL field.

> Progress 2026-11-26: image alignment, floats, alt-text editing/warning,
> replace-with-preserved-attributes, the selection toolbar, `<figure>`/`<figcaption>` captions,
> `srcset`/`sizes`, lazy loading and keyboard nudging are done, with unit and Playwright coverage.
> The adapter contract, runtime validation, default XHR upload adapter, media browser and upload
> lifecycle events also shipped.

**Image feature (`@tedditor/image`)**

- [x] Image node/view with src, alt, title, width, height, alignment, link, caption. _(links work
      through the link mark; captions through `<figure>/<figcaption>`)_
- [x] Insert via file picker, drag-and-drop, paste and URL.
- [x] Upload placeholder with progress, cancel, retry and error states.
- [x] Resize handles with aspect-ratio lock and keyboard nudging. _(pointer resizing and
      Alt+Arrow keyboard nudging ship)_
- [x] Align/float and caption via `<figure>/<figcaption>`. _(left/center/right alignment,
      `data-td-float` wrapping and `<figure>`/`<figcaption>` captions ship)_
- [x] Replace image while preserving attributes.
- [x] Optional `srcset`/`sizes` and lazy loading. _(`srcset`/`sizes` round-trip and copy from file
      items; inserted images default to `loading="lazy"` with `imageLoading` opt-out)_
- [x] Alt-text prompt/warning for accessibility.
- [x] Image toolbar with size, align, link, replace, delete. _(align, alt, caption, link, replace
      and delete ship; size buttons missing because handles already cover resizing)_

**File manager (`@tedditor/file-manager`)**

- [x] `FileManagerAdapter` types and runtime validation.
- [x] Default upload adapter with configurable endpoint, headers, field name and response mapping.
- [x] Built-in browse modal: grid/list, search, breadcrumbs, upload, drag-drop, selection.
      _(grid, search, upload, drag-drop, cursor pagination and selection ship; list view and
      breadcrumbs wait for folder support)_
- [x] "Use my own modal" handoff via promise-based `browse`.
- [x] Attachment/link picker using the same adapter. _(link dialog browse works; dedicated
      attachment node/button is still open)_
- [x] URL transforms for thumbnails/variants.
- [x] Events: `uploadStart`, `uploadProgress`, `uploadSuccess`, `uploadError`, `fileBrowse`.
- [x] Example adapters: local Express upload, S3 presigned URL, Cloudinary.
      _(copy-paste recipes in `docs/file-manager-recipes.md`)_

**Quality**

- [x] Upload/paste/drag tests with a mock server (MSW). _(FakeXHR server doubles cover the upload
      adapter; Playwright covers paste, drop and the full editor flow, so MSW is not required)_
- [x] XSS tests for image URLs and SVG handling.
- [x] File-manager docs and recipes. _(`docs/file-manager-recipes.md`)_

**Deliverables:** `0.2.0-alpha` with image + file-manager packages.

**Exit criteria:** a host app can plug its own storage in under 30 minutes; images upload, browse, resize, caption and insert links correctly; errors are recoverable.

> Phase 2 complete 2026-11-26: every image and file-manager checklist item ships. The only
> intentional deferral is a dedicated attachment node; attachments use links opened through the
> same media picker for now.

---

### Phase 3 — Tables & Responsive Layout (Weeks 7–9)

**Goal:** The two areas where most editors feel clumsy.

**Tables (`@tedditor/table`)**

- [x] Table schema + `prosemirror-tables` integration.
- [x] Insert-table grid picker (hover to choose rows/columns).
- [x] Add/remove row/column, delete table, header row/column toggle.
- [x] Merge/split cells, cell selection.
- [x] Column resizing and "distribute widths".
- [x] Cell alignment (horizontal/vertical) and background controls.
- [x] Per-cell border controls.
- [x] Striped/bordered/compact presets.
- [x] Table caption.
- [x] Floating table menu.
- [x] Right-click context menu.
- [x] Keyboard navigation and ARIA table semantics.
- [x] Paste from Excel/Google Sheets with fixture tests.
- [x] CSV import (optional v1.0 stretch).

**Responsive layout**

- [x] Spacing attributes and commands (margin/padding, logical sides, units).
- [x] Box-model UI with linked sides, presets and reset.
- [x] Breakpoints config and per-breakpoint overrides.
- [x] Container-query stylesheet generation scoped per editor.
- [x] CSP-safe stylesheet mode with nonce.
- [x] Width, max-width and alignment controls.
- [x] RTL behavior verified.
- [x] Layout regression tests for spacing at multiple widths.
- [x] Screenshot baselines for visual regression in CI.

**Quality**

- [x] Table fixture suite: Word, Google Docs, Excel, Notion, hand-written HTML.
- [x] Large-table performance check.
- [x] Mobile table UX pass.
      **Deliverables:** `0.5.0-beta.1`.

**Exit criteria:** tables survive real paste sources; spacing/breakpoints work without global CSS collisions; visual regression is clean.

---

### Phase 4 — Source Mode (Weeks 10–11)

**Goal:** A source editor developers actually want to use.

**Core source mode (`@tedditor/source-code`)**

- [x] Mode toggle with serialize/parse/apply flow.
- [x] CodeMirror 6 setup: history, search, bracket matching, folding, multiple selections.
- [x] HTML syntax highlighting.
- [x] Emmet expansion.
- [x] `vscode-html-languageservice`: tag/attribute completion, hover, diagnostics.
- [x] `vscode-css-languageservice`: property/value completion and diagnostics for `<style>` and inline style editing.
- [x] Class-name and CSS-variable completion from the current document and theme.
- [x] Format document in a Web Worker (dependency-free formatter shared with the sync fallback).
- [x] Lint rules: unclosed tags, `javascript:` URLs, inline event handlers, missing `alt`, duplicate IDs.
- [x] Lint rules: unknown attributes.
- [x] Split view with live, sandboxed preview.
- [x] Apply/cancel, error markers, lossy-content warning.
- [x] Sanitize on apply; never execute scripts.
- [x] Lazy-load the entire feature.

**CSS/breakpoint conveniences**

- [x] Breakpoint manager for `@media` snippets.
- [x] CSS property/value autocomplete.
- [x] Theme token hints.
- [x] Optional "insert breakpoint block" command.

**Optional Monaco adapter (`@tedditor/monaco`)**

- [ ] Same `SourceCodeEditorAdapter` interface.
- [ ] Worker setup documented; lazy-loaded.
- [ ] Feature parity for format, lint and completion.

**Quality**

- [x] Round-trip fixture tests: HTML → doc → HTML.
- [x] Source-mode E2E tests for apply/cancel/error paths.
- [x] Bundle/size check for the lazy chunk.

**Deliverables:** `0.6.0-beta.2`.

**Exit criteria:** users can inspect, format, fix and apply markup confidently; unsupported markup is handled explicitly; scripts cannot execute.

---

### Phase 5 — Framework Wrappers & Custom Element (Weeks 12–13)

**Goal:** Framework-native ergonomics with one shared implementation.

- [x] `<tedditor-editor>` custom element:
  - [x] Attributes and properties (`value`, `config`, `readonly`, `name`, `placeholder`).
  - [x] `tedditor:*` DOM CustomEvents with typed `detail`.
  - [x] Form-associated custom element via `ElementInternals`.
  - [x] SSR-safe import and `connectedCallback` guards.
  - [x] CDN/IIFE build for `<script type="module">` usage.
- [x] React wrapper (`@tedditor/react`):
  - [x] Controlled/uncontrolled `value`, `onChange`, `onReady`, `ref` imperative API.
  - [ ] StrictMode double-mount safe; config updates without recreating the editor.
    - StrictMode is covered by element mount/unmount tests. Appearance/config changes still remount
      the editor and preserve content; in-place option updates arrive with `setOptions()` in Phase 6.
  - [x] SSR placeholder; no `window` access at import.
- [x] Vue wrapper (`@tedditor/vue`):
  - [x] `v-model`, `defineExpose`, config watchers, `onBeforeUnmount` cleanup.
  - [x] SSR/Nuxt-safe.
- [x] Angular wrapper (`@tedditor/angular`):
  - [x] Standalone component, `ControlValueAccessor`, validators.
  - [x] `NgZone.runOutsideAngular` for typing performance.
  - [x] `provideTedditor()` global config; SSR-safe.
- [x] Shared conformance suite run against all wrappers.
  - `test/wrapper-conformance.ts` runs the same document, config, change-forwarding, read-only and
    teardown assertions against the custom element, React, Vue and Angular adapters.
- [x] Examples: React (Vite), Vue (Vite), Angular CLI, vanilla CDN.
  - `examples/react`, `examples/vue` and `examples/angular` are full `0.7.0-beta.3`-era demo apps;
    `examples/cdn/index.html` and the playground cover the vanilla/CDN paths.
- [ ] Publish `0.7.0-beta.3`.

**Exit criteria:** the same document and config behave identically in all four environments; forms submit correctly; SSR frameworks render without crashing; no duplicate editors in StrictMode.

---

### Phase 6 — Extensibility, i18n, Theming & Accessibility (Weeks 14–15)

**Goal:** Make Tedditor a platform, not a fixed feature set.

**Plugin API**

- [x] `definePlugin()` with typed options and defaults.
- [x] Plugin lifecycle (`setup`, cleanup) and registration order.
- [x] UI slots: toolbar start/end, bubble menu, slash menu, status bar, image/table menus, dialogs, source header.
- [x] Custom toolbar buttons/dropdowns with DOM render callbacks.
- [x] Custom node views with a DOM-first API.
- [x] Conflict detection and helpful errors.
- [x] Raw ProseMirror escape hatch.
- [x] Reference plugins: word count, autosave, find/replace, emoji, mentions (basic), code highlighting.

**Commands & events**

- [x] Documented command catalogue; every UI action available as a command.
- [x] Chainable commands, dry-run `can()`, active-state queries.
- [x] Typed event catalogue and unsubscribe functions.
- [x] `setOptions()` for runtime config changes.
- [x] Imperative methods: `getHTML`, `getJSON`, `getText`, `setContent`, `insertContent`, `focus`, `destroy`.

**i18n & RTL**

- [x] Message catalogs and locale registration (`@tedditor/i18n`).
- [x] Lazy-loaded locales; English default.
- [x] RTL layout and logical-property audit.
- [x] Documentation for community translations.

**Theming**

- [x] Token reference and CSS variable overrides.
- [x] Light/dark/auto/high-contrast themes.
- [x] Per-instance theme and `classNames` overrides.
- [x] Print stylesheet.
- [x] `@layer` ordering documented.

**Accessibility**

- [x] Keyboard map for every action; configurable shortcuts.
- [x] ARIA toolbar, menus, dialogs, tooltips and live announcements.
- [x] Focus trap/restore for dialogs.
- [x] Visible focus, reduced motion, forced-colors support.
- [x] `axe` tests in Playwright.
- [x] Manual VoiceOver smoke test on macOS. _(Maintainer reported that the flows they tried read well. Full checklist coverage was not recorded.)_
- [ ] Manual NVDA pass on Windows.
- [x] Documented accessibility conformance.

**Deliverables:** `0.8.0-rc.1`.

**Exit criteria:** a third-party plugin can add a node, command, toolbar item and option without patching core; all UI strings translatable; no critical a11y violations.

---

### Phase 7 — Hardening & Beta (Weeks 16–18)

**Goal:** Production confidence and a frozen API.

- [x] API freeze candidate; semver and deprecation policy published. (`docs/api-stability.md`)
- [x] Browser matrix: Chrome/Edge, Firefox, Safari, iOS Safari, Android Chrome. _(Automated
      smoke/mobile projects are in `playwright.config.ts`; the manual device pass is documented in
      `docs/browser-support.md`.)_
- [x] Mobile pass: virtual keyboard, sticky toolbar, touch selection, larger targets. _(Sticky
      toolbar, 44px touch targets, scroll padding, momentum scrolling and CJK/emoji input are in
      place; the real-device keyboard pass remains in `docs/browser-support.md`.)_
- [x] IME/composition tests (Japanese, Korean, Chinese), emoji and combining characters. (`e2e/ime.spec.ts`)
- [x] Paste corpus expanded: Word, Google Docs, Excel, Notion, web pages, malformed HTML.
      (`packages/core/test/paste.test.ts`; Word lists now become real lists.)
- [x] XSS/sanitizer fuzz tests (`fast-check`) and security review. (`packages/core/test/sanitize-fuzz.test.ts`, `docs/security.md`)
- [x] CSP/Trusted Types documentation and verification. (`docs/security.md`, nonce test in `packages/dom/test/spacing.test.ts`)
- [x] Performance benchmarks: 1 MB document, 5k blocks, 100 tables.
      (`packages/core/bench/document.bench.ts`, `pnpm bench`, `docs/performance.md`)
- [x] Browser input-latency and memory-after-destroy benchmark.
      (`e2e/performance.spec.ts`, `pnpm bench:browser`, `docs/performance.md`)
- [x] Bundle budgets verified for core, full preset and lazy chunks. (`.size-limit.json` now also
      covers file-manager, React, Vue and the CDN IIFE.)
- [x] Dependency/license audit, SBOM and third-party notices. (`scripts/license-audit.mjs`)
- [x] Docs coverage audit; every public API documented. _(Link/coverage audit, per-package READMEs
      and a generated TypeDoc reference from every package entry point. `pnpm docs:check` validates
      the API docs with warnings treated as errors.)_
- [x] Migration guides from Jodit, TinyMCE, CKEditor 5 and Tiptap. (`docs/migrations/`)
- [x] Version and publish plan: first public release is `0.1.0-beta.0`, not the plan milestone
      `1.0.0-rc.2`. (`docs/releasing.md`, `docs/adr/0010-first-public-version.md`)
- [ ] Publish the first beta. _(Blocked on npm credentials and merging the release version PR; no
      package has been published.)_
- [ ] Open beta feedback period; triage and fix blockers.

**Exit criteria:** no release-blocking bugs; all quality gates green; docs complete; security and accessibility sign-off.

---

### Phase 8 — v1.0 Launch (Weeks 19–20)

- [ ] Publish `1.0.0` for core, dom, table, image, file-manager, source-code, themes, i18n, preset, React, Vue and Angular.
- [ ] npm provenance, signed tags, GitHub release notes.
- [ ] Deploy docs, playground and comparison pages. _(Comparison page and launch docs are drafted in
      `apps/playground/compare.html` and `docs/launch.md`; deployment still needs hosting access.)_
- [ ] Publish launch article and short demo video/GIFs. _(Article outline and demo script are in
      `docs/launch.md`.)_
- [ ] Post in relevant communities (framework forums, Reddit, Hacker News, dev.to) with honest positioning.
- [ ] Open roadmap discussions and "good first issue" backlog. _(Backlog drafted in
      `docs/good-first-issues.md`; GitHub issues still need to be opened.)_
- [ ] Post-launch: collaboration (Yjs), comments, track changes, AI plugin, DOCX import/export, email preset, math/diagrams.

**Exit criteria:** installs work from npm in all four examples; docs live; support channels open; no known critical issues.

---

### Phase 9 — v1.1 Docs/Wiki Preset (2–3 weeks after 1.0)

**Goal:** Make Tedditor excellent for documentation and knowledge bases without bloating the default preset.

- [ ] `@tedditor/preset-docs` package.
- [ ] Heading anchors, linkable headings and auto-generated table of contents.
- [ ] Code blocks with language picker, syntax highlighting, copy button and line numbers.
- [ ] Markdown import/export and Markdown paste rules.
- [ ] Callouts/admonitions, footnotes and definition lists.
- [ ] Slash menu and keyboard-first navigation.
- [ ] Docs theme and typography tokens.
- [ ] Example: docs site with sidebar/TOC integration.

**Exit criteria:** a docs site can render and edit its content with TOC, anchors, code highlighting and Markdown round-trip.

---

### Phase 10 — v1.2 Email Preset (3–5 weeks after docs, if prioritized)

**Goal:** A real email-template builder, not a rich-text editor with a different label.

- [ ] `@tedditor/preset-email` with a constrained schema: section, columns, text, image, button, divider, spacer, social links.
- [ ] Table-based layout renderer and inline-CSS output.
- [ ] Email-safe HTML exporter plus plain-text version.
- [ ] Compatibility linter: unsupported CSS, missing `alt`, width overflow, Outlook/Gmail warnings.
- [ ] Dark-mode considerations and preview modes.
- [ ] Link/UTM helper and image hosting through the file manager adapter.
- [ ] Preview integrations (Litmus/Email on Acid or self-hosted screenshot service).
- [ ] Import/export templates and saved blocks.
- [ ] Tests against Outlook, Gmail, Apple Mail and mobile clients (or a rendering service).

**Exit criteria:** users can build a responsive email template, preview it, fix compatibility warnings and export client-safe HTML.

**If email must be in v1.0:** add 3–5 weeks, cut the docs preset, and narrow email scope to a simple template builder (sections, columns, text, image, button). Do not bake email constraints into the core schema — it would hurt CMS/docs use cases.

---

## 6. Cross-Cutting Quality Bar

### 6.1 Definition of Done (Every Feature)

- [ ] Works in Chrome, Firefox and Safari (desktop + relevant mobile).
- [ ] Keyboard accessible; focus behavior verified.
- [ ] Screen-reader labels/announcements added.
- [ ] Sanitizer rules defined for any new HTML/attributes.
- [ ] i18n strings externalized.
- [ ] RTL behavior checked.
- [ ] SSR-safe (no top-level DOM access).
- [ ] Unit and/or E2E tests added.
- [ ] Docs + example updated.
- [ ] Bundle impact measured.
- [ ] No new console errors or warnings.

### 6.2 Testing Strategy

- **Unit (Vitest):** commands, schema, serializer, sanitizer, spacing calculations, option merging.
- **Integration (Vitest + jsdom/happy-dom):** plugin registration, command chains, events.
- **E2E (Playwright):** editing, paste, images, tables, source mode, dialogs, wrappers.
- **Visual regression:** screenshots for themes, spacing breakpoints and tables.
- **A11y:** `axe-core` in Playwright plus manual screen-reader passes.
- **Framework:** React Testing Library, Vue Test Utils, Angular TestBed conformance suite.
- **Security:** sanitizer fuzz tests, XSS corpus, URL protocol tests.
- **Performance:** benchmarks and memory-leak checks (mount/destroy loops).
- **Compatibility:** paste fixtures from real apps; IME and RTL tests.
- **Package health:** `publint`, `attw`, `size-limit`, license audit in CI.

### 6.3 Performance Budgets

Initial targets to validate, not promises:

- Core + basic UI: ≤ 100 KB gzip.
- Full preset (excluding lazy source mode): ≤ 200 KB gzip.
- Source mode lazy chunk: ≤ 150 KB gzip (CodeMirror + language services).
- Editor creation: < 150 ms for a typical 50 KB document on mid-tier hardware.
- Typing latency: p95 < 50 ms in benchmarks.
- No memory growth after repeated mount/destroy cycles.

### 6.4 Security Checklist

- [ ] DOMPurify or equivalent allowlist sanitizer on every HTML input path.
- [ ] URL protocol allowlist (`http`, `https`, `mailto`, `tel`); optional `data:` images.
- [ ] `rel="noopener noreferrer"` for new-tab links.
- [ ] Iframe embeds restricted to an allowlist and sandboxed.
- [ ] No inline event handlers; no script execution in previews.
- [ ] Source-mode apply sanitizes and validates.
- [ ] CSS values validated; no arbitrary `url()` or `expression()`.
- [ ] CSP mode with nonce-based generated styles.
- [ ] Upload validation guidance for servers (MIME, size, malware scanning).
- [ ] `SECURITY.md`, disclosure policy and dependency audit.

### 6.5 Browser & Environment Support

- Last two versions of Chrome, Edge, Firefox and Safari.
- iOS Safari 16+, Android Chrome current.
- Modern evergreen baseline; no IE11.
- SSR for Next/Nuxt/Angular Universal: editor hydrates on the client.
- RTL and high-contrast/forced-colors modes.
- No telemetry, no required network calls.

---

## 7. Documentation & Community

### 7.1 Documentation

- Getting started: vanilla, CDN/custom element, React, Vue, Angular.
- Configuration reference and command/event catalogue.
- Toolbar customization and keyboard shortcuts.
- Theming tokens and CSS overrides.
- Plugin authoring with a complete example.
- File-manager adapters: Express, S3, Cloudinary, Supabase, Laravel, Django.
- Source mode: CodeMirror, Monaco, formatting, linting, breakpoints.
- Responsive spacing and tables guides.
- Security, sanitization and CSP.
- SSR and forms integration.
- Accessibility statement.
- Migration guides from Jodit, TinyMCE, CKEditor 5 and Tiptap.
- API reference generated with TypeDoc.
- Troubleshooting/FAQ and versioning policy.

### 7.2 Community

- `CONTRIBUTING.md` with setup, architecture map and good-first-issues.
- Issue templates: bug, feature request, plugin proposal, docs.
- GitHub Discussions for roadmap and help.
- RFC process for breaking changes.
- DCO sign-off; no CLA.
- Funding via GitHub Sponsors/Open Collective; no paid core features.
- Monthly release cadence after 1.0; prompt security response.

---

## 8. Release, Versioning & Governance

- **Versioning:** SemVer; `@tedditor/*` packages versioned together in a fixed Changesets group.
- **Pre-1.0:** `0.x` with documented breaking changes between minors.
- **Dist-tags:** `next` for prereleases, `latest` for stable.
- **Release flow:** Changesets → CI → npm provenance → GitHub release → docs deploy.
- **API stability:** public API reports via `api-extractor`; deprecations announced one minor ahead.
- **Governance:** BDFL initially, then maintainers; documented decision process; roadmap in GitHub Projects.
- **Security:** private disclosure, coordinated fix, advisory and patch release.

---

## 9. Risks & Mitigations

| Risk                                                          | Likelihood | Impact | Mitigation                                                                                 |
| ------------------------------------------------------------- | ---------- | ------ | ------------------------------------------------------------------------------------------ |
| Scope creep across images, tables, source mode, collaboration | High       | High   | Phased roadmap, explicit non-goals, plugin-first architecture                              |
| Browser/contenteditable edge cases                            | Medium     | High   | ProseMirror engine, cross-browser E2E, IME fixtures                                        |
| Source-mode round-trip loses markup                           | Medium     | High   | Canonical serializer, fixture corpus, lossy warning, raw-HTML escape hatch                 |
| Table UX complexity                                           | High       | Medium | Dedicated phase, `prosemirror-tables`, real paste fixtures, visual tests                   |
| Bundle size grows                                             | Medium     | High   | Lazy loading, size-limit CI, per-package budgets                                           |
| XSS or unsafe embeds                                          | High       | High   | Sanitize by default, allowlists, fuzz tests, CSP mode, security review                     |
| Framework wrappers drift                                      | Medium     | Medium | Thin wrappers over the custom element, shared conformance suite                            |
| Accessibility regressions                                     | Medium     | Medium | axe in CI, manual SR passes, DoD checklist                                                 |
| Solo-maintainer burnout                                       | Medium     | High   | Scope discipline, sponsors, contributors, no 24/7 support promise                          |
| Name/trademark conflict                                       | Low        | High   | Check before launch; reserve npm/domain/GitHub early                                       |
| GPL/commercial dependency sneaks in                           | Low        | High   | License audit in CI, dependency review                                                     |
| Source mode bundle too heavy                                  | Medium     | Medium | CodeMirror 6 + tree-shaking, Monaco optional, lazy chunks                                  |
| Email client rendering differences                            | High       | High   | Dedicated email preset, table/inline CSS, compatibility lint, preview service integrations |

---

## 10. Decisions

**Confirmed**

1. **Engine:** ProseMirror. The limitation review in 3.1 shows no blocker for the CMS/admin scope; revisit only if a spike proves otherwise.
2. **Primary audience:** CMS/admin first; default preset tuned for it. Docs/LMS/general are secondary; email gets a dedicated preset later.
3. **Available hours:** full-time, ~40 hours/week. The 20-week v1.0 estimate applies.

**Still open**

4. **Email priority:** v1.2 preset (recommended), or must it be in v1.0? If v1.0, add 3–5 weeks and narrow the scope.
5. **Wrapper priority:** build all three wrappers at once, or start with the one you use most and add the rest in Phase 5?
6. **Source-mode scope:** HTML fragment only, or full HTML document editing? Recommendation: fragment by default, full document as an option.
7. **Licensing/funding:** pure MIT + sponsors (recommended) or open-core?
8. **Browser baseline:** modern evergreen (recommended) or legacy support?
9. **Name:** confirm `Tedditor` is acceptable after a trademark check.

---

## 11. Immediate Next Steps (First 7 Days)

**Day 1**

- Confirm the decisions above and freeze the v1 scope.
- Reserve `tedditor` on npm, the `@tedditor` scope, GitHub org and domain.
- Create the repo with MIT license and community files.

**Day 2–3**

- Scaffold the monorepo, TypeScript config, lint/format, Vitest, Playwright and CI.
- Create the docs skeleton and playground.
- Write ADR-001 through ADR-005.

**Day 4–5 (walking skeleton)**

- Build the thinnest vertical slice:
  - `createEditor({ target, content })`
  - bold/italic/heading commands
  - toolbar with three buttons
  - `onChange` returning HTML
  - one Playwright test and one unit test
  - a vanilla demo page
- This validates mount → command → state → serialize → event before adding features.

**Day 6–7 (spikes)**

- ProseMirror table + spacing + container-query spike.
- CodeMirror 6 + `vscode-html-languageservice` spike (measure bundle).
- Custom element + React/Vue wrapper spike.
- Sanitizer/round-trip corpus spike.
- Review results and adjust Phase 1 estimates.

**End of week 1:** green CI, working skeleton, ADRs, spikes, docs skeleton. Proceed to Phase 1.

---

## 12. Milestone Summary

| Milestone                  |       Week | Release        | What Users Get                                                    |
| -------------------------- | ---------: | -------------- | ----------------------------------------------------------------- |
| Foundation complete        |          1 | —              | Repo, CI, ADRs, spikes                                            |
| Core MVP                   |          4 | `0.1.0-alpha`  | Basic formatting, links, lists, toolbar, clean HTML               |
| Images + file manager      |          6 | `0.2.0-alpha`  | Upload/browse images and attachments with any backend             |
| Tables + responsive layout |          9 | `0.5.0-beta.1` | Real tables, spacing, breakpoints                                 |
| Source mode                |         11 | `0.6.0-beta.2` | IDE-grade HTML/CSS editing                                        |
| Framework wrappers         |         13 | `0.7.0-beta.3` | React, Vue, Angular, custom element                               |
| Extensibility + a11y       |         15 | `0.8.0-rc.1`   | Plugins, i18n, themes, accessibility                              |
| Hardening                  |         18 | `1.0.0-rc.2`   | Stable API, docs, security, performance                           |
| Launch                     |         20 | `1.0.0`        | Full open-source editor for CMS/admin                             |
| Docs/wiki preset           | +2–3 weeks | `1.1.0`        | TOC, anchors, code highlighting, Markdown                         |
| Email preset               | +3–5 weeks | `1.2.0`        | Table layouts, inline CSS, compatibility lint, client-safe export |

**MVP definition:** Week 9 beta (core + images + tables + layout) is the smallest version worth showing publicly.
**v1.0 definition:** Week 20 with source mode, wrappers, plugin API, docs, accessibility and security hardened.
**Email caveat:** the email preset runs on the same core but has its own schema and exporter; it is intentionally after v1.0 unless email is the launch priority.

---

## 13. Post-1.0 Roadmap (Not v1.0)

- Collaboration with Yjs: shared editing, awareness cursors, offline.
- Comments and track changes.
- AI plugin with user-supplied provider (no bundled keys, no telemetry).
- DOCX import/export.
- Docs/wiki preset (Phase 9) with TOC, anchors, code highlighting and Markdown.
- Email-builder preset (Phase 10) with table layout, inline CSS and compatibility lint.
- LMS blocks: quiz, callout, video embed, completion tracking hooks.
- Math (KaTeX), diagrams (Mermaid), footnotes, anchors.
- Mentions, emoji, slash commands.
- Find/replace, word count, autosave, character limit.
- Svelte/Solid wrappers and React Native Web support.
- Plugin marketplace (free/community first, no paid core).
- Theme designer and visual spacing presets.
- Server-side sanitize/serialize helpers.
