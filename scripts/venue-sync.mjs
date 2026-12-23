/** Copy the venue module into another app: npm run venue:sync -- <its venue folder> */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Sorted, because the hash is taken in this order and each app takes it again.
export const SHARED = ['draw.ts', 'dxf.ts', 'file.ts', 'importVenue.ts', 'mvr.ts', 'plan.ts', 'types.ts', 'zip.ts'];
const from = fileURLToPath(new URL('../src/lib/venue/', import.meta.url));

const to = process.argv[2];
if (!to) {
  console.error('Say where to: npm run venue:sync -- ../throwcalc/src/venue');
  process.exit(1);
}
mkdirSync(to, { recursive: true });
const hash = createHash('sha256');
for (const name of SHARED) {
  const text = readFileSync(join(from, name), 'utf8');
  hash.update(name).update(text);
  writeFileSync(join(to, name), text);
}
const source = {
  note: 'Copied from pixelmapmaker/src/lib/venue. Change it there, then run its venue:sync.',
  files: SHARED,
  sha256: hash.digest('hex'),
};
writeFileSync(join(to, 'SOURCE.json'), `${JSON.stringify(source, null, 2)}\n`);
console.log(`Copied ${SHARED.length} files to ${to}`);
