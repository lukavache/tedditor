# Contributing to Tedditor

Thanks for helping build Tedditor. This project is MIT licensed and uses the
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

## Visual regression tests

Layout-sensitive screenshots live in `e2e/visual.spec.ts` and are compared only when
`PW_VISUAL=1` is set, because pixel baselines are platform specific. The committed files are
`*-linux.png` (generated inside the Playwright image used by CI) and `*-win32.png` (generated on
Windows).

```bash
pnpm test:visual          # compare against this platform's baselines
pnpm test:visual:update   # refresh this platform's baselines
pnpm visual:baselines     # refresh the Linux baselines in Docker
```

Commit the regenerated PNGs with the change that caused them. Typography, spacing and theme
changes almost always require fresh baselines. `pnpm visual:baselines` archives `HEAD`, so commit
your source changes before running it.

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

## Good first issues

Start with [docs/good-first-issues.md](./docs/good-first-issues.md). Open an issue before starting
so work is not duplicated.

## Security

Do not open public issues for vulnerabilities. See [SECURITY.md](./SECURITY.md).
