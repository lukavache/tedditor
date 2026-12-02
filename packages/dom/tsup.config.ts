import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  external: ['@tedditor/core', '@tedditor/i18n', '@tedditor/source-code', /^prosemirror-/],
});
