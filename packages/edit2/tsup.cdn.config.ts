import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { edit2: 'src/cdn.ts' },
  format: ['iife'],
  globalName: 'Edit2',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  sourcemap: true,
  dts: false,
  clean: false,
  splitting: false,
  treeshake: true,
  outDir: 'dist',
});
