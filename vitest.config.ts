import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@tadditor\/core$/, replacement: resolvePath('./packages/core/src/index.ts') },
      { find: /^@tadditor\/dom$/, replacement: resolvePath('./packages/dom/src/index.ts') },
      {
        find: /^@tadditor\/file-manager$/,
        replacement: resolvePath('./packages/file-manager/src/index.ts'),
      },
      {
        find: /^@tadditor\/source-code$/,
        replacement: resolvePath('./packages/source-code/src/index.ts'),
      },
      { find: /^@tadditor\/vue$/, replacement: resolvePath('./packages/vue/src/index.ts') },
      { find: /^@tadditor\/react$/, replacement: resolvePath('./packages/react/src/index.tsx') },
      {
        find: /^@tadditor\/angular$/,
        replacement: resolvePath('./packages/angular/src/public-api.ts'),
      },
      { find: /^tadditor$/, replacement: resolvePath('./packages/tadditor/src/index.ts') },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['packages/**/*.test.{ts,tsx}'],
    setupFiles: ['test/vitest-setup.ts'],
  },
});
