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

## First-beta bootstrap (already completed)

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
the scope. Explicitly use the `beta` tag; do not move `latest`.

After publishing to npm under the `beta` tag, verify the result in a clean directory:

```sh
npm view tedditor@0.1.0-beta.0
npm pack tedditor@0.1.0-beta.0 --dry-run
mkdir /tmp/tedditor-smoke && cd /tmp/tedditor-smoke
npm init -y
npm install tedditor@0.1.0-beta.0
node -e "import('tedditor').then((m) => console.log(Object.keys(m).length))"
```

## GitHub Actions beta releases

1. Add a changeset on the feature branch and merge the PR into `main`.
2. Actions opens or updates the `chore: release` PR. Review the versions and changelogs, and let
   the normal PR checks pass. If GitHub shows **Approve workflows to run**, approve the checks.
3. Merge the Release PR to publish. Only a push matching the merged, bot-created Release PR can
   publish. The workflow checks and packs the release commit, then publishes beta versions under
   `beta` and creates release tags and GitHub releases. It does not move `latest`.
4. Verify with `npm view tedditor dist-tags` and `npm install tedditor@beta` in a clean project.

A regular feature merge never publishes. If a publish fails, use **Re-run failed jobs** on the
same Release run, not a new commit. Confirm which versions made it to npm before retrying.
For a stable release, review a separate workflow change; this workflow refuses to publish outside
beta mode.

### One-time setup

- In **GitHub → Settings → Actions → General → Workflow permissions**, turn on **Allow GitHub
  Actions to create and approve pull requests**. The workflow creates the PR; it does not approve
  or merge it. Keep the existing branch protection.
- In the settings of each published npm package, add a
  [GitHub Actions trusted publisher](https://docs.npmjs.com/trusted-publishers/): owner
  `lukavache`, repository `tedditor`, workflow `release.yml`, environment blank. Allow
  `npm publish`. Configure this close to the next beta: npm expires new trust configurations
  if they are not validated by a successful publish within two days.
- Configure all nine: `tedditor`, `@tedditor/core`, `@tedditor/dom`, `@tedditor/file-manager`,
  `@tedditor/i18n`, `@tedditor/source-code`, `@tedditor/react`, `@tedditor/vue` and
  `@tedditor/angular`. The beta workflow does not use `NPM_TOKEN`.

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
