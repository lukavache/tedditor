import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Regenerates the Linux screenshot baselines used by CI, inside the official Playwright image.
 *
 * Docker is used because Chromium renders text differently on each operating system, and CI runs
 * on the same image. The container builds a pristine copy of HEAD (`git archive`) so host
 * node_modules and stale build output cannot leak in. Commit your changes before running this,
 * otherwise the baselines will not include them.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const image = process.env.PLAYWRIGHT_IMAGE ?? 'mcr.microsoft.com/playwright:v1.65.1-noble';
const snapshots = 'e2e/visual.spec.ts-snapshots';

const script = `
set -euo pipefail
mkdir -p /work
git -C /repo -c safe.directory=/repo archive HEAD | tar -x -C /work
cd /work
npm install --global pnpm@12.21.0
pnpm install --frozen-lockfile
rm -f ${snapshots}/*-linux.png
PW_VISUAL=1 pnpm exec playwright test e2e/visual.spec.ts --update-snapshots
mkdir -p /repo/${snapshots}
rm -f /repo/${snapshots}/*-linux.png
cp ${snapshots}/*-linux.png /repo/${snapshots}/
`;

const result = spawnSync(
  'docker',
  ['run', '--rm', '--ipc=host', '-v', `${root}:/repo`, '-w', '/work', image, 'bash', '-lc', script],
  { stdio: 'inherit' },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
