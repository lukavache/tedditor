# ADR 0010: First public version and release line

- **Status:** Accepted
- **Date:** 2026-12-04
- **Supersedes:** none

## Context

Every package is still at `0.0.0` and nothing has been published to npm. The plan uses phase
milestones such as `0.7.0-beta.3`, `0.8.0-rc.1` and `1.0.0-rc.2`, but those numbers were written
before the first publish and do not match the Changesets state.

The public packages fall into two groups:

- `@tedditor/core`, `@tedditor/dom` and `tedditor` are in the Changesets `fixed` group.
- `@tedditor/file-manager`, `@tedditor/i18n`, `@tedditor/source-code`, `@tedditor/react`,
  `@tedditor/vue` and `@tedditor/angular` are published separately.

All pending changesets are `minor`, and the packages have no published consumers yet.

## Decision

The first public release is **`0.1.0-beta.0`** for every published package.

- Use Changesets pre mode: `pnpm changeset pre enter beta`, then `pnpm changeset version`.
- Publish all packages from the same release PR so the wrappers and supporting packages match the
  core line.
- Keep the plan milestones as internal planning labels. They are not npm versions.
- Do not claim `1.0.0` until the beta feedback period is complete, the manual accessibility and
  device passes are recorded and no release-blocking issues remain.
- Publish with npm provenance from the GitHub Actions release workflow.

The first stable `1.0.0` will be a separate decision after the beta. While on `0.x`, a minor bump may
include a breaking change, as described in [../api-stability.md](../api-stability.md).

## Consequences

- The release notes and README must describe the package as beta, not 1.0.
- `pnpm changeset version` produces `0.1.0-beta.N` until pre mode exits.
- The plan's `1.0.0-rc.2` checkbox is a milestone, not a prerequisite for the first npm publish.
- Any package that needs a different version line must be documented before publishing; the default
  is to keep the line aligned.
