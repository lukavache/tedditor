import { readFileSync, writeFileSync } from 'node:fs';

const planPath = process.argv[2];
const preState = JSON.parse(readFileSync('.changeset/pre.json', 'utf8'));
if (preState.mode !== 'pre' || preState.tag !== 'beta') {
  throw new Error('The automatic release workflow only publishes in beta prerelease mode.');
}

const release = JSON.parse(readFileSync(planPath, 'utf8'));
if (release.version !== 1 || !Array.isArray(release.plan)) {
  throw new Error('Unsupported Changesets publish plan.');
}

for (const group of release.plan) {
  for (const entry of group) {
    if (entry.kind === 'tag-only') continue;
    if (entry.kind !== 'publish' || !/^\d+\.\d+\.\d+-beta\.\d+$/.test(entry.version)) {
      throw new Error(`Refusing to publish non-beta package: ${entry.name}@${entry.version}`);
    }
    // Changesets can default to latest for packages that have only ever shipped prereleases.
    entry.tag = 'beta';
  }
}

writeFileSync(planPath, `${JSON.stringify(release, null, 2)}\n`);
