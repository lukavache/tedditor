import { spawnSync } from 'node:child_process';

/**
 * Runs the opt-in browser benchmark. `PW_PERF=1` tells the Playwright config to include
 * e2e/performance.spec.ts; the default end-to-end suite skips it so CI timing stays stable.
 */
const args = ['exec', 'playwright', 'test', 'e2e/performance.spec.ts', ...process.argv.slice(2)];

const result = spawnSync('pnpm', args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, PW_PERF: '1' },
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
