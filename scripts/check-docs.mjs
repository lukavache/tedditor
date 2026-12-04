#!/usr/bin/env node
/**
 * Documentation coverage audit.
 *
 * - Every published package has a README and complete npm metadata.
 * - Every required release/security document exists.
 * - Every relative Markdown link points at a file or directory in the repository.
 */
import { access, readdir, readFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packages = [
  'core',
  'dom',
  'file-manager',
  'i18n',
  'source-code',
  'react',
  'vue',
  'angular',
  'tedditor',
];
const requiredDocs = [
  'docs/accessibility.md',
  'docs/api-stability.md',
  'docs/api.md',
  'docs/browser-support.md',
  'docs/commands.md',
  'docs/comparison.md',
  'docs/getting-started.md',
  'docs/good-first-issues.md',
  'docs/html-output-contract.md',
  'docs/i18n.md',
  'docs/launch.md',
  'docs/performance.md',
  'docs/plugins.md',
  'docs/releasing.md',
  'docs/security.md',
  'docs/theming.md',
  'docs/migrations/README.md',
  'docs/migrations/from-ckeditor5.md',
  'docs/migrations/from-jodit.md',
  'docs/migrations/from-tinymce.md',
  'docs/migrations/from-tiptap.md',
];
const ignoredDirectories = new Set([
  '.git',
  '.turbo',
  '.artifacts',
  'dist',
  'node_modules',
  'playwright-report',
  'test-results',
]);
const metadata = ['repository', 'homepage', 'bugs', 'author', 'keywords'];

const errors = [];

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.github') continue;
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;

    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(path)));
    } else if (extname(entry.name) === '.md') {
      files.push(path);
    }
  }

  return files;
}

for (const directory of packages) {
  const packageDirectory = join(root, 'packages', directory);
  if (!(await exists(join(packageDirectory, 'README.md')))) {
    errors.push(`packages/${directory}/README.md is missing.`);
  }

  const pkg = JSON.parse(await readFile(join(packageDirectory, 'package.json'), 'utf8'));
  for (const key of metadata) {
    if (pkg[key] === undefined)
      errors.push(`packages/${directory}/package.json is missing "${key}".`);
  }
  if (pkg.publishConfig?.access !== 'public') {
    errors.push(`packages/${directory}/package.json must set publishConfig.access to "public".`);
  }
}

for (const file of requiredDocs) {
  if (!(await exists(join(root, file)))) errors.push(`${file} is missing.`);
}

const markdown = await walk(root);
const linkPattern = /\[[^\]]*]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

for (const file of markdown) {
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(linkPattern)) {
    const target = match[1];
    if (
      !target ||
      target.startsWith('http://') ||
      target.startsWith('https://') ||
      target.startsWith('mailto:') ||
      target.startsWith('#') ||
      target.startsWith('data:')
    ) {
      continue;
    }

    const clean = decodeURIComponent(target.split('#')[0].split('?')[0]);
    if (!clean) continue;

    const resolved = clean.startsWith('/')
      ? join(root, clean.slice(1))
      : resolve(dirname(file), clean);

    if (!(await exists(resolved))) {
      errors.push(`${relative(root, file)} links to missing path: ${target}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Documentation audit failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    `Documentation audit passed: ${packages.length} package READMEs, ${requiredDocs.length} required docs, ${markdown.length} Markdown files checked.`,
  );
}
