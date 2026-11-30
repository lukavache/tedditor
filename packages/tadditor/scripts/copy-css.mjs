import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = resolve(root, '../dist');

mkdirSync(dist, { recursive: true });
// The dom build concatenates @tadditor/file-manager's modal styles into its stylesheet.
copyFileSync(resolve(root, '../../dom/dist/style.css'), resolve(dist, 'style.css'));
