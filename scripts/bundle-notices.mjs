import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const workspaceLicense = readFileSync(join(root, 'LICENSE'), 'utf8').trim();
const store = join(root, 'node_modules/.pnpm');

// An upstream bundle can map to paths not present in its published tarball.
// Only use the lockfile-installed package if there is exactly one candidate.
function fromStore(name) {
  const prefix = `${name.replace('/', '+')}@`;
  const candidates = readdirSync(store)
    .filter((dir) => dir.startsWith(prefix))
    .map((dir) => join(store, dir, 'node_modules', name))
    .filter((dir) => existsSync(join(dir, 'package.json')));
  if (candidates.length !== 1) {
    throw new Error(`Cannot identify bundled license for ${name}`);
  }
  return candidates[0];
}

function packageDirectories(mapFile) {
  const { sources } = JSON.parse(readFileSync(mapFile, 'utf8'));
  const directories = new Set();
  for (const source of sources) {
    if (source.startsWith('webpack:/vscode-uri/')) {
      directories.add(fromStore('vscode-uri'));
    }
    const marker = '/node_modules/';
    const index = source.lastIndexOf(marker);
    if (index === -1) continue;
    const end = index + marker.length;
    const parts = source.slice(end).split('/');
    const name = parts.slice(0, parts[0].startsWith('@') ? 2 : 1).join('/');
    const dir = resolve(dirname(mapFile), source.slice(0, end), name);
    directories.add(existsSync(join(dir, 'package.json')) ? dir : fromStore(name));
  }
  return directories;
}

const [mode] = process.argv.slice(2);
const site = mode === 'site';
if (!site && mode !== 'cdn') throw new Error('Provide site or cdn mode.');
const dist = join(root, site ? 'apps/playground/dist' : 'packages/tedditor/dist');
const maps = site
  ? readdirSync(join(dist, 'assets'))
      .filter((name) => name.endsWith('.js.map'))
      .map((name) => join(dist, 'assets', name))
  : [join(dist, 'tedditor.global.js.map')];
const packages = new Map();
for (const map of maps) {
  for (const dir of packageDirectories(map)) {
    const { name, version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const id = `${name}@${version}`;
    if (packages.has(id)) continue;
    const files = readdirSync(dir).filter((file) =>
      /^(licen[sc]e|copying|copyright|notice|third[-_ ]?party[-_ ]?notices?)([._-]|$)/i.test(file),
    );
    const texts = files.sort().map((file) => {
      return `${file}\n\n${readFileSync(join(dir, file), 'utf8').trim()}`;
    });
    if (id === '@vscode/l10n@0.0.18' && texts.length === 0) {
      texts.push(readFileSync(join(root, 'licenses/vscode-l10n.txt'), 'utf8').trim());
    }
    if (!texts.length) throw new Error(`Missing bundled license text for ${id}`);
    packages.set(id, [`${id} (${license})`, ...texts].join('\n\n'));
  }
}
if (!packages.size) throw new Error('No bundled dependencies were found in the source maps.');
const notices = [...packages].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value);
writeFileSync(
  join(dist, site ? 'third-party-notices.txt' : 'THIRD_PARTY_NOTICES.txt'),
  ['Tedditor', workspaceLicense, 'Bundled third-party notices', ...notices].join('\n\n') + '\n',
);
if (site) for (const map of maps) rmSync(map);
