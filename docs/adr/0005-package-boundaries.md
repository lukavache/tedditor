# ADR-0005: Package boundaries and public API

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The editor needs a small core, optional heavy features, framework wrappers and a simple install
story. Publishing one monolith would force every user to pay for source mode, tables and file
management.

## Decision

Publish these packages:

- `@tedditor/core` — headless schema, state, commands, parsing and serialization.
- `@tedditor/dom` — DOM mount, toolbar, dialogs and lifecycle.
- `@tedditor/table`, `@tedditor/image`, `@tedditor/file-manager`, `@tedditor/source-code` — feature packages.
- `@tedditor/themes`, `@tedditor/i18n` — presentation and localization.
- `@tedditor/react`, `@tedditor/vue`, `@tedditor/angular` — thin wrappers.
- `@tedditor/preset-full` — batteries-included preset.
- `tedditor` — public meta package, including an IIFE build at `dist/tedditor.global.js`.

The public API is Tedditor's own typed command/config API. ProseMirror is internal but accessible
through an escape hatch.

## Consequences

- Users can install only what they need.
- Heavy features are lazy-loadable.
- Packages are versioned together with Changesets to prevent mismatched versions.
- Public API changes require an API report and a changeset.
