# Releasing

Tedditor uses [Changesets](https://github.com/changesets/changesets) and publishes from GitHub
Actions with npm provenance. Local publishing is supported for pre-release smoke tests.

## Version policy

For releases in the `0.x` range:

- A minor bump (`0.1.0` → `0.2.0`) may include breaking changes. Every breaking change gets a
  changeset and a migration note in the changelog.
- A patch bump (`0.1.0` → `0.1.1`) is bug fixes only.
- Pre-release identifiers (`0.2.0-beta.0`, `0.2.0-rc.1`) are used for beta and release-candidate
  builds.
- Once `1.0.0` ships, normal semver applies and removals need a major release plus a deprecation
  period.

The plan's phase names (`0.7.0-beta.3`, `0.8.0-rc.1`, `1.0.0-rc.2`) are milestones, not a promise
that every package must share that exact version. Changesets keeps the core, DOM and main packages aligned
through the `fixed` group in `.changeset/config.json`. Other packages can version independently
after the first beta.

The first public version is **`0.1.0-beta.0`** for every published package. See
[ADR 0010](./adr/0010-first-public-version.md) for the rationale and consequences.

## Before the first beta

```sh
# 1. Confirm the @tedditor organization and publish access; authenticate locally.
npm login
npm whoami

# 2. Enter beta pre mode.
pnpm changeset pre enter beta

# 3. Consume the pending changesets and review every changelog and dependency bump.
pnpm release:version
git diff

# 4. Run the full release gate.
pnpm check
pnpm docs:check
pnpm audit:licenses
pnpm test:e2e

# 5. Open a PR with the version and changelog changes.
```

For a local release, use the merged version commit. Build and pack the packages, verify the
tarballs in clean projects, then publish those same tarballs with the npm account that owns
the scope. Changesets reads the `beta` tag from its prerelease configuration.

After publishing to npm under the `beta` tag, verify the result in a clean directory:

```sh
npm view tedditor@0.1.0-beta.0
npm pack tedditor@0.1.0-beta.0 --dry-run
mkdir /tmp/tedditor-smoke && cd /tmp/tedditor-smoke
npm init -y
npm install tedditor@0.1.0-beta.0
node -e "import('tedditor').then((m) => console.log(Object.keys(m).length))"
```

## GitHub Actions releases

For the first beta, merge the version PR with `.changeset/pre.json` in beta mode. Then run
**Release** from the Actions tab with `main` selected:

1. Runs lint, typecheck, unit tests, build, package checks and bundle budgets.
2. Enables npm provenance.
3. Opens or updates a version PR when changesets are pending.
4. Publishes the versioned packages when there are no pending changesets.

Required repository secret: `NPM_TOKEN`, a granular npm access token with publish access to the
`tedditor` package and the `@tedditor` scope. This workflow uses token-based publishing, not
trusted publishing. Review [npm’s direct publishing timeline](https://docs.npmjs.com/about-access-tokens/#direct-publishing-is-being-deprecated)
before relying on it.

The workflow needs `id-token: write` for provenance. Do not commit npm tokens.

## Changeset checklist

Every user-visible change needs a changeset:

```sh
pnpm changeset
```

- Patch: bug fixes, documentation corrections that affect published READMEs, dependency patches.
- Minor: new commands, options, events, packages or wrapper features. Call out breaking changes
  explicitly in the changeset body.
- Skip the changeset for internal refactors that do not change published behavior.

## Manual verification

Before announcing a beta:

- Before publishing, pack all nine packages, inspect the tarballs and verify in clean
  consumer projects. The main package must include `LICENSE` and `dist/THIRD_PARTY_NOTICES.txt`.
- After publishing, verify the `beta` dist-tag for all nine packages and run the CDN example
  using the exact published version of the JS and CSS.
- Check `publint`, `attw` and `size-limit` output.
- Confirm the npm page shows the package README, repository, license and keywords.
- Review the site’s privacy notice against current hosting and analytics settings.
- Run the accessibility smoke checklist in [accessibility.md](./accessibility.md).
