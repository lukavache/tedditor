#!/usr/bin/env node
/**
 * Runtime dependency license audit and lightweight SBOM generator.
 *
 *   node scripts/license-audit.mjs
 *
 * Writes `.artifacts/licenses.json` and `.artifacts/sbom.spdx.json`, then fails when a dependency
 * uses a license outside the allowlist. The allowlist is intentionally conservative: permissive
 * licenses and reviewed exceptions only. Build and test tools are not shipped as runtime
 * dependencies; browser bundle notices are generated separately from the emitted code.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = join(root, '.artifacts');

const ALLOWED = new Set([
  '0BSD',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'ISC',
  'MIT',
  'MIT-0',
  'MIT OR Apache-2.0',
  'MPL-2.0',
  '(MPL-2.0 OR Apache-2.0)',
  'Python-2.0',
  'Unlicense',
  '(Apache-2.0 AND BSD-3-Clause)',
]);

function runPnpm(args) {
  for (const [command, commandArgs] of [
    ['pnpm', args],
    ['corepack', ['pnpm', ...args]],
  ]) {
    const result = spawnSync(command, commandArgs, {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
    if (!result.error && result.status === 0) return result.stdout;
  }

  throw new Error('Could not run pnpm. Install pnpm or enable Corepack.');
}

const raw = runPnpm(['-r', '--filter', './packages/*', 'licenses', 'list', '--prod', '--json']);
const byLicense = JSON.parse(raw);
const packages = [];

for (const [license, entries] of Object.entries(byLicense)) {
  for (const entry of entries) {
    for (const version of entry.versions ?? []) {
      packages.push({
        name: entry.name,
        version,
        license,
        homepage: entry.homepage ?? null,
        path: entry.paths?.[0] ?? null,
      });
    }
  }
}

packages.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

if (packages.length === 0)
  throw new Error('No runtime dependencies found in the package workspaces.');

const disallowed = packages.filter((pkg) => !ALLOWED.has(pkg.license));
const counts = Object.fromEntries(
  Object.entries(byLicense)
    .map(([license, entries]) => [license, entries.length])
    .sort(([a], [b]) => a.localeCompare(b)),
);

await mkdir(artifacts, { recursive: true });
await writeFile(
  join(artifacts, 'licenses.json'),
  `${JSON.stringify({ counts, packages }, null, 2)}\n`,
);

const created = new Date().toISOString();
const sbom = {
  spdxVersion: 'SPDX-2.3',
  dataLicense: 'CC0-1.0',
  SPDXID: 'SPDXRef-DOCUMENT',
  name: 'tedditor',
  documentNamespace: `https://github.com/lukavache/tedditor/sbom/${created}`,
  creationInfo: {
    created,
    creators: ['Tool: tedditor scripts/license-audit.mjs'],
  },
  packages: packages.map((pkg, index) => ({
    SPDXID: `SPDXRef-Package-${index + 1}`,
    name: pkg.name,
    versionInfo: pkg.version,
    licenseConcluded: pkg.license,
    licenseDeclared: pkg.license,
    downloadLocation: 'NOASSERTION',
    externalRefs: pkg.homepage
      ? [{ referenceCategory: 'OTHER', referenceType: 'homepage', referenceLocator: pkg.homepage }]
      : [],
  })),
};

await writeFile(join(artifacts, 'sbom.spdx.json'), `${JSON.stringify(sbom, null, 2)}\n`);

const notices = [
  '# Third-party notices',
  '',
  `Generated ${created}. Tedditor itself is MIT licensed.`,
  '',
  ...Object.entries(
    packages.reduce((groups, pkg) => {
      groups[pkg.license] ??= [];
      groups[pkg.license].push(pkg);
      return groups;
    }, {}),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([license, entries]) => [
      `## ${license}`,
      '',
      ...entries.map((pkg) => `- ${pkg.name}@${pkg.version}`),
      '',
    ]),
];

await writeFile(join(artifacts, 'THIRD_PARTY_NOTICES.md'), `${notices.join('\n')}\n`);

console.log(`Checked ${packages.length} dependency versions.`);
console.log(
  `Licenses: ${Object.entries(counts)
    .map(([license, count]) => `${license} (${count})`)
    .join(', ')}`,
);
console.log(
  'Wrote .artifacts/licenses.json, .artifacts/sbom.spdx.json and .artifacts/THIRD_PARTY_NOTICES.md.',
);

if (disallowed.length > 0) {
  console.error('\nDisallowed licenses found:');
  for (const pkg of disallowed) {
    console.error(`- ${pkg.name}@${pkg.version}: ${pkg.license}`);
  }
  process.exitCode = 1;
}
