import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const resolvePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  server: {
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolvePath('index.html'),
        element: resolvePath('element.html'),
        pricing: resolvePath('pricing.html'),
        compare: resolvePath('compare.html'),
        privacy: resolvePath('privacy.html'),
      },
    },
  },
  resolve: {
    alias: [
      {
        find: 'tedditor/style.css',
        replacement: resolvePath('../../packages/tedditor/src/style.css'),
      },
      {
        find: /^tedditor$/,
        replacement: resolvePath('../../packages/tedditor/src/index.ts'),
      },
      {
        find: '@tedditor/dom/style.css',
        replacement: resolvePath('../../packages/dom/src/style.css'),
      },
      {
        find: /^@tedditor\/dom$/,
        replacement: resolvePath('../../packages/dom/src/index.ts'),
      },
      {
        find: /^@tedditor\/core$/,
        replacement: resolvePath('../../packages/core/src/index.ts'),
      },
      {
        find: /^@tedditor\/file-manager$/,
        replacement: resolvePath('../../packages/file-manager/src/index.ts'),
      },
      {
        find: /^@tedditor\/i18n$/,
        replacement: resolvePath('../../packages/i18n/src/index.ts'),
      },
      {
        find: /^@tedditor\/source-code$/,
        replacement: resolvePath('../../packages/source-code/src/index.ts'),
      },
    ],
  },
});
