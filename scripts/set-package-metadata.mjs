#!/usr/bin/env node
/**
 * Keeps published package metadata in sync.
 *
 * Run with `node scripts/set-package-metadata.mjs`. The script is idempotent so it can be used
 * after adding a package or changing the public repository URL.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repository = 'https://github.com/lukavache/tedditor';

const packages = {
  core: ['rich-text-editor', 'prosemirror', 'editor', 'headless', 'cms', 'html'],
  dom: ['rich-text-editor', 'prosemirror', 'editor', 'web-component', 'cms', 'ui'],
  'file-manager': ['file-manager', 'upload', 'rich-text-editor', 'adapter', 'cms'],
  i18n: ['i18n', 'localization', 'rich-text-editor', 'editor', 'rtl'],
  'source-code': ['source-code', 'codemirror', 'html', 'css', 'rich-text-editor'],
  react: ['react', 'rich-text-editor', 'editor', 'web-component', 'cms'],
  vue: ['vue', 'rich-text-editor', 'editor', 'web-component', 'cms'],
  angular: ['angular', 'rich-text-editor', 'editor', 'web-component', 'cms'],
  tedditor: [
    'rich-text-editor',
    'wysiwyg',
    'prosemirror',
    'editor',
    'html',
    'cms',
    'vanilla-js',
    'web-component',
  ],
};

for (const [directory, keywords] of Object.entries(packages)) {
  const file = join(root, 'packages', directory, 'package.json');
  const pkg = JSON.parse(await readFile(file, 'utf8'));
  const next = {};

  for (const [key, value] of Object.entries(pkg)) {
    next[key] = value;
    if (key === 'license') {
      next.repository = {
        type: 'git',
        url: `git+${repository}.git`,
        directory: `packages/${directory}`,
      };
      next.homepage = `${repository}#readme`;
      next.bugs = { url: `${repository}/issues` };
      next.author = 'Tedditor contributors';
      next.keywords = keywords;
    }
  }

  next.publishConfig = { access: 'public' };
  await writeFile(file, `${JSON.stringify(next, null, 2)}\n`);
}

console.log(`Updated metadata for ${Object.keys(packages).length} packages.`);
