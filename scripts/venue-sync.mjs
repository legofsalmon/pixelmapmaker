/**
 * Copy the venue module into another app: npm run venue:sync -- <its venue folder>
 * Add --checked-here for an app with stricter TypeScript settings than this one,
 * and --no-drawing for one without three.js, which then only reads venues.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Sorted, because the hash is taken in this order and each app takes it again.
export const SHARED = ['draw.ts', 'dwg.ts', 'dxf.ts', 'feed.ts', 'file.ts', 'importVenue.ts', 'layout.ts', 'look.ts', 'mvr.ts', 'plan.ts', 'scan.ts', 'snap.ts', 'tools.ts', 'types.ts', 'zip.ts'];
const from = fileURLToPath(new URL('../src/lib/venue/', import.meta.url));

const args = process.argv.slice(2);
const checkedHere = args.includes('--checked-here');
const files = args.includes('--no-drawing') ? SHARED.filter((f) => !['draw.ts', 'layout.ts', 'look.ts', 'mvr.ts', 'snap.ts', 'tools.ts', 'zip.ts'].includes(f)) : SHARED;
const to = args.find((a) => !a.startsWith('--'));
if (!to) {
  console.error('Say where to: npm run venue:sync -- ../throwcalc/src/venue');
  process.exit(1);
}
mkdirSync(to, { recursive: true });
const hash = createHash('sha256');
for (const name of files) {
  const text = (checkedHere ? '// @ts-nocheck: its types are checked in pixelmapmaker, where it is changed.\n' : '') + readFileSync(join(from, name), 'utf8');
  hash.update(name).update(text);
  writeFileSync(join(to, name), text);
}
const source = {
  note: 'Copied from pixelmapmaker/src/lib/venue. Change it there, then run its venue:sync.',
  files,
  sha256: hash.digest('hex'),
};
writeFileSync(join(to, 'SOURCE.json'), `${JSON.stringify(source, null, 2)}\n`);
console.log(`Copied ${files.length} files to ${to}`);
