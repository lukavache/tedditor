import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@edit2\/core$/, replacement: resolvePath('./packages/core/src/index.ts') },
      { find: /^@edit2\/dom$/, replacement: resolvePath('./packages/dom/src/index.ts') },
      {
        find: /^@edit2\/file-manager$/,
        replacement: resolvePath('./packages/file-manager/src/index.ts'),
      },
      {
        find: /^@edit2\/source-code$/,
        replacement: resolvePath('./packages/source-code/src/index.ts'),
      },
      { find: /^@edit2\/vue$/, replacement: resolvePath('./packages/vue/src/index.ts') },
      { find: /^@edit2\/react$/, replacement: resolvePath('./packages/react/src/index.tsx') },
      {
        find: /^@edit2\/angular$/,
        replacement: resolvePath('./packages/angular/src/public-api.ts'),
      },
      { find: /^edit2$/, replacement: resolvePath('./packages/edit2/src/index.ts') },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['packages/**/*.test.{ts,tsx}'],
    setupFiles: ['test/vitest-setup.ts'],
  },
});
