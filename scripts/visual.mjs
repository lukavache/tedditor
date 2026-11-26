import { spawnSync } from 'node:child_process';

/**
 * Runs the visual regression suite. The PW_VISUAL flag lets playwright.config.ts include
 * e2e/visual.spec.ts, which is excluded from the regular end-to-end run because its pixel
 * baselines are platform specific.
 */
const args = ['exec', 'playwright', 'test', 'e2e/visual.spec.ts', ...process.argv.slice(2)];

const result = spawnSync('pnpm', args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, PW_VISUAL: '1' },
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
