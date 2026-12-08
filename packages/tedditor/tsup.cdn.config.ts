import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { tedditor: 'src/cdn.ts' },
  format: ['iife'],
  globalName: 'Tedditor',
  platform: 'browser',
  banner: { js: '/*! Tedditor (MIT) and contributors. See THIRD_PARTY_NOTICES.txt. */' },
  target: 'es2022',
  minify: true,
  sourcemap: true,
  dts: false,
  clean: false,
  splitting: false,
  treeshake: true,
  outDir: 'dist',
});
