import { expect, type Page, test } from '@playwright/test';

/**
 * Browser benchmark for input latency and teardown memory.
 *
 * This is intentionally opt-in because timing and heap measurements are noisy on shared CI
 * runners. Run it with `pnpm bench:browser` before a release or after changing the editor view,
 * node views or toolbar rendering.
 */
test.skip(process.env.PW_PERF !== '1', 'Run with pnpm bench:browser.');

declare global {
  interface Window {
    __tedditorBench?: {
      create(blocks?: number): void;
      destroy(): void;
      type(count?: number): Promise<number[]>;
    };
  }
}

const BLOCKS = 5000;
const TYPED_CHARACTERS = 60;
const P95_BUDGET_MS = 100;
const LEAK_BUDGET_MB = 2;

function percentile(samples: number[], value: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((value / 100) * sorted.length) - 1);
  return sorted[index] ?? 0;
}

function megabytes(bytes: number): number {
  return bytes / 1024 / 1024;
}

async function createEditor(page: Page, blocks: number): Promise<void> {
  await page.evaluate((count) => window.__tedditorBench?.create(count), blocks);
  await expect(page.locator('.td-prosemirror > p')).toHaveCount(blocks);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

async function destroyEditor(page: Page): Promise<void> {
  await page.evaluate(() => window.__tedditorBench?.destroy());
  await expect(page.locator('.td-editor')).toHaveCount(0);
}

test('measures input latency and memory after destroy', async ({ page }) => {
  test.setTimeout(120_000);

  const client = await page.context().newCDPSession(page);
  await page.goto('/bench.html');
  await expect(page.locator('.td-editor')).toBeVisible();

  const heap = async (): Promise<number> => {
    await client.send('HeapProfiler.collectGarbage');
    const { usedSize } = await client.send('Runtime.getHeapUsage');
    return usedSize;
  };

  // Start clean, then run one full cycle so the measured cycle is not the first V8 warm-up.
  await destroyEditor(page);
  const baseline = await heap();
  await createEditor(page, BLOCKS);
  await destroyEditor(page);
  const warm = await heap();

  await createEditor(page, BLOCKS);
  const created = await heap();
  const samples = await page.evaluate(
    (count) => window.__tedditorBench!.type(count),
    TYPED_CHARACTERS,
  );

  const p50 = percentile(samples, 50);
  const p95 = percentile(samples, 95);
  const max = Math.max(...samples);

  await destroyEditor(page);
  const destroyed = await heap();

  const usedMb = megabytes(created - baseline);
  const retainedMb = megabytes(destroyed - warm);
  const freedMb = megabytes(created - destroyed);

  console.log(
    `Input latency over ${TYPED_CHARACTERS} characters: p50 ${p50.toFixed(1)} ms, ` +
      `p95 ${p95.toFixed(1)} ms, max ${max.toFixed(1)} ms`,
  );
  console.log(
    `Heap with ${BLOCKS} blocks: +${usedMb.toFixed(1)} MB; ` +
      `retained across cycles: ${retainedMb.toFixed(1)} MB; freed: ${freedMb.toFixed(1)} MB`,
  );

  expect(p95).toBeLessThan(P95_BUDGET_MS);
  expect(usedMb).toBeGreaterThan(1);
  expect(retainedMb).toBeLessThan(LEAK_BUDGET_MB);
  expect(freedMb).toBeGreaterThan(0);
});
