# Contributing to Edit2

Thanks for helping build Edit2. This project is MIT licensed and uses the
Developer Certificate of Origin (DCO) instead of a CLA.

## Setup

```bash
corepack enable
pnpm install
pnpm dev
```

Open http://localhost:5173.

## Before opening a pull request

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Add tests for behavior changes. Add a Changeset for user-facing package changes:

```bash
pnpm changeset
```

## End-to-end tests

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

To run against an installed browser instead of Playwright's Chromium:

```bash
$env:PW_CHANNEL = "chrome"; pnpm test:e2e   # PowerShell
PW_CHANNEL=msedge pnpm test:e2e             # bash
```

## Commit sign-off

Every commit must be signed off:

```bash
git commit -s -m "feat(core): add underline mark"
```

The sign-off certifies that you wrote the change or have the right to submit it
under the project's MIT license.

## Code style

- TypeScript strict mode.
- Prefer small, typed modules over large utility files.
- Keep the public API documented and stable.
- Do not add a dependency without checking its license and bundle impact.
- Every new HTML path needs sanitizer coverage.
- Every interactive control needs keyboard and screen-reader support.

## Architecture decisions

Record significant decisions in `docs/adr/`. Keep ADRs short: context, decision,
consequences.

## Security

Do not open public issues for vulnerabilities. See [SECURITY.md](./SECURITY.md).
