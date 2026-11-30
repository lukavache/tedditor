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
      },
    },
  },
  resolve: {
    alias: [
      {
        find: 'tadditor/style.css',
        replacement: resolvePath('../../packages/tadditor/src/style.css'),
      },
      {
        find: /^tadditor$/,
        replacement: resolvePath('../../packages/tadditor/src/index.ts'),
      },
      {
        find: '@tadditor/dom/style.css',
        replacement: resolvePath('../../packages/dom/src/style.css'),
      },
      {
        find: /^@tadditor\/dom$/,
        replacement: resolvePath('../../packages/dom/src/index.ts'),
      },
      {
        find: /^@tadditor\/core$/,
        replacement: resolvePath('../../packages/core/src/index.ts'),
      },
      {
        find: /^@tadditor\/file-manager$/,
        replacement: resolvePath('../../packages/file-manager/src/index.ts'),
      },
      {
        find: /^@tadditor\/source-code$/,
        replacement: resolvePath('../../packages/source-code/src/index.ts'),
      },
    ],
  },
});
