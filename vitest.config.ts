import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@tedditor\/core$/, replacement: resolvePath('./packages/core/src/index.ts') },
      { find: /^@tedditor\/dom$/, replacement: resolvePath('./packages/dom/src/index.ts') },
      {
        find: /^@tedditor\/file-manager$/,
        replacement: resolvePath('./packages/file-manager/src/index.ts'),
      },
      {
        find: /^@tedditor\/i18n$/,
        replacement: resolvePath('./packages/i18n/src/index.ts'),
      },
      {
        find: /^@tedditor\/source-code$/,
        replacement: resolvePath('./packages/source-code/src/index.ts'),
      },
      { find: /^@tedditor\/vue$/, replacement: resolvePath('./packages/vue/src/index.ts') },
      { find: /^@tedditor\/react$/, replacement: resolvePath('./packages/react/src/index.tsx') },
      {
        find: /^@tedditor\/angular$/,
        replacement: resolvePath('./packages/angular/src/public-api.ts'),
      },
      { find: /^tedditor$/, replacement: resolvePath('./packages/tedditor/src/index.ts') },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['packages/**/*.test.{ts,tsx}'],
    setupFiles: ['test/vitest-setup.ts'],
  },
});
