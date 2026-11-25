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
        find: 'edit2/style.css',
        replacement: resolvePath('../../packages/edit2/src/style.css'),
      },
      {
        find: /^edit2$/,
        replacement: resolvePath('../../packages/edit2/src/index.ts'),
      },
      {
        find: '@edit2/dom/style.css',
        replacement: resolvePath('../../packages/dom/src/style.css'),
      },
      {
        find: /^@edit2\/dom$/,
        replacement: resolvePath('../../packages/dom/src/index.ts'),
      },
      {
        find: /^@edit2\/core$/,
        replacement: resolvePath('../../packages/core/src/index.ts'),
      },
      {
        find: /^@edit2\/file-manager$/,
        replacement: resolvePath('../../packages/file-manager/src/index.ts'),
      },
      {
        find: /^@edit2\/source-code$/,
        replacement: resolvePath('../../packages/source-code/src/index.ts'),
      },
    ],
  },
});
