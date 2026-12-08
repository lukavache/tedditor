# Comparison

Tedditor is not the right editor for every project. This page describes the trade-offs honestly so
you can choose quickly. Licenses and commercial terms change; verify them with each project before
you commit.

_Last reviewed: December 2026._ The names identify the projects being compared; no affiliation or endorsement is implied.

## At a glance

| Editor                                                                                                    | License                                                     | Model                               | A good fit when                                                            |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------- |
| Tedditor                                                                                                  | MIT                                                         | Batteries-included, ProseMirror     | You want clean HTML, built-in images/tables/source mode and no paid tiers. |
| [Tiptap](https://github.com/ueberdosis/tiptap)                                                            | MIT core; paid Pro extensions                               | Headless ProseMirror toolkit        | You are building your own editor UI or a product around extensibility.     |
| [CKEditor 5](https://ckeditor.com/docs/ckeditor5/latest/getting-started/licensing/license-and-legal.html) | GPL-2.0-or-later or commercial                              | Batteries-included, vendor platform | You need a large vendor ecosystem, support contracts or premium features.  |
| [TinyMCE](https://www.tiny.cloud/docs/tinymce/latest/license-key/)                                        | TinyMCE 7–8: GPL-2.0-or-later or commercial; TinyMCE 6: MIT | Batteries-included, vendor platform | You want a long-established editor with hosted services and add-ons.       |
| [Jodit](https://github.com/xdan/jodit)                                                                    | MIT core; Jodit Pro available separately                    | Batteries-included, toolbar-driven  | You want a compact, familiar toolbar-driven editor.                        |

## Where Tedditor is a good fit

- **You want the output to be yours.** The serializer has a documented HTML contract, so stored
  content is portable and reviewable instead of being tied to a proprietary document model.
- **You need the practical features on day one.** Tables, image upload, file-manager adapters,
  source mode, theming, i18n, accessibility and framework wrappers ship together.
- **You want an MIT dependency without a paid tier.** There are no feature gates, seat counts or
  hosted-service requirements.
- **You are comfortable with ProseMirror.** The editor exposes the underlying view and a typed
  plugin API, so you can add nodes and commands without forking the core.
- **You care about a calm default UI.** The toolbar, spacing tokens and themes are designed for CMS
  and admin panels rather than for a demo page.

## Where another editor may be better

- **You want a fully headless toolkit.** Tiptap gives you more freedom to build the entire editing
  surface yourself. Tedditor makes more UI decisions for you.
- **You need vendor support or premium collaboration.** CKEditor 5 and TinyMCE have commercial
  offerings, support contracts and mature review/compliance features that Tedditor does not.
- **Your existing Jodit setup works for you.** If Jodit already provides the toolbar and plugins
  your project needs, keeping it may be simpler than migrating.
- **You need real-time collaboration today.** Tedditor does not ship a Yjs integration yet; it is on
  the post-1.0 roadmap. Use a toolkit with a collaboration product if that is a launch blocker.
- **You need DOCX or email-ready export today.** Those exporters are planned, not shipped.

## What Tedditor deliberately does not claim

- It is not a drop-in clone of any other editor. The API and HTML contract are different.
- It is not the smallest possible bundle. The default preset includes tables, images and the
  toolbar; use the core package and compose plugins if size matters more than convenience.
- It is not a hosted service. You run the editor and store the HTML yourself.
- It is not finished. The first public release is a beta; see [releasing.md](./releasing.md) and
  [api-stability.md](./api-stability.md).

## Try it before deciding

The [quick start](../README.md#quick-start) runs the playground locally with no account. Paste
content from Word, Google Docs or a web page, inspect the HTML output and compare it with what your
current editor stores.
