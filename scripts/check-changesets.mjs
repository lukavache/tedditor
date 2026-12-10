import { readChangesets } from '@changesets/read';

const changesets = await readChangesets(process.cwd());
console.log(`Validated ${changesets.length} changeset file(s).`);
