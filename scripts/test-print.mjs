/**
 * Printing a report gives all of it, not the first screenful.
 *
 * The reports print through the browser, so the print stylesheet is the PDF
 * exporter. The app shell is one viewport tall and clips its overflow, and a
 * report is a child of it: unless print lets go of both, paper gets a single
 * page and the rest is silently cut. That went unnoticed because a short
 * report fits anyway. A browser is the real test of it; this is the cheap one
 * that fails the moment somebody tidies those rules away.
 *
 *   node --experimental-strip-types --no-warnings scripts/test-print.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(here, '../src/app/globals.css'), 'utf8');

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name} ${detail}`);
  }
}

/** Every `@media print { ... }` block, braces matched, joined together. */
function printRules(source) {
  let out = '';
  let at = 0;
  for (;;) {
    const start = source.indexOf('@media print', at);
    if (start === -1) return out;
    let i = source.indexOf('{', start);
    let depth = 0;
    const open = i;
    for (; i < source.length; i++) {
      if (source[i] === '{') depth += 1;
      else if (source[i] === '}' && --depth === 0) break;
    }
    out += source.slice(open + 1, i);
    at = i;
  }
}

/** Declarations applied to a selector, across every rule that names it. */
function declarationsFor(rules, selector) {
  const found = [];
  for (const match of rules.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(',').map((s) => s.trim());
    if (selectors.includes(selector)) found.push(match[2]);
  }
  return found.join(';');
}

const print = printRules(css);

console.log('\nOn screen the shell is one viewport and clips, which is the thing print must undo');
{
  const screen = css.match(/\n\.app \{([^}]*)\}/)?.[1] ?? '';
  check('.app is a viewport tall', /height:\s*100dvh/.test(screen), screen);
  check('.app clips its overflow', /overflow:\s*hidden/.test(screen), screen);
}

console.log('\nIn print, nothing between the page and the report holds a height or clips');
{
  for (const selector of ['.app', '.app__body']) {
    const d = declarationsFor(print, selector);
    check(`${selector} lets go of its height`, /height:\s*auto/.test(d), d);
    check(`${selector} stops clipping`, /overflow:\s*visible/.test(d), d);
  }
  const panel = declarationsFor(print, '.modal__panel');
  check('the report panel has no height cap', /max-height:\s*none/.test(panel), panel);
  check('and does not scroll, since paper cannot', /overflow:\s*visible/.test(panel), panel);
  check('the report is taken out of its fixed overlay',
    /position:\s*static/.test(declarationsFor(print, '.modal')));
  check('a wide table is not clipped sideways either',
    /overflow:\s*visible/.test(declarationsFor(print, '.sheet__scroll')));
}

console.log('\nPages break between rows, not through them');
{
  check('a table row stays whole', /break-inside:\s*avoid/.test(declarationsFor(print, '.sheet__table tr')));
  check('the header row repeats on each page',
    /display:\s*table-header-group/.test(declarationsFor(print, '.sheet__table thead')));
  check('a heading is not left behind at the foot of a page',
    /break-after:\s*avoid/.test(declarationsFor(print, '.sheet__body h4')));
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
