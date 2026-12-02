import { appendFileSync, copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = resolve(root, '../dist');

mkdirSync(dist, { recursive: true });
copyFileSync(resolve(root, '../src/style.css'), resolve(dist, 'style.css'));

// The media browser lives in @tedditor/file-manager but is opened from the editor chrome, so its
// styles ship with the editor stylesheet as well as the package's own ./style.css export.
appendFileSync(
  resolve(dist, 'style.css'),
  `\n${readFileSync(resolve(root, '../../file-manager/src/style.css'), 'utf8')}`,
);
