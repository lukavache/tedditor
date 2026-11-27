# ADR-0005: Package boundaries and public API

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The editor needs a small core, optional heavy features, framework wrappers and a simple install
story. Publishing one monolith would force every user to pay for source mode, tables and file
management.

## Decision

Publish these packages:

- `@edit2/core` — headless schema, state, commands, parsing and serialization.
- `@edit2/dom` — DOM mount, toolbar, dialogs and lifecycle.
- `@edit2/table`, `@edit2/image`, `@edit2/file-manager`, `@edit2/source-code` — feature packages.
- `@edit2/themes`, `@edit2/i18n` — presentation and localization.
- `@edit2/react`, `@edit2/vue`, `@edit2/angular` — thin wrappers.
- `@edit2/preset-full` — batteries-included preset.
- `edit2` — public meta package, including an IIFE build at `dist/edit2.global.js`.

The public API is Edit2's own typed command/config API. ProseMirror is internal but accessible
through an escape hatch.

## Consequences

- Users can install only what they need.
- Heavy features are lazy-loadable.
- Packages are versioned together with Changesets to prevent mismatched versions.
- Public API changes require an API report and a changeset.
