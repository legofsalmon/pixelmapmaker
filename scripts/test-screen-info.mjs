/**
 * Where a screen's name and pixel size are written on an export.
 *
 * The label has to stay readable and stay attached to its screen, and a
 * small screen cannot always afford both, so the layout gives ground in a
 * fixed order. These pin that order: a roomy screen gets name over size, a
 * shallow strip gets one line, a screen too small to hold the label hands it
 * to the empty canvas beside it, and only when there is nowhere beside it
 * does the name get cut, then dropped, then the label left off altogether.
 * Nothing may ever spill off its screen or off the canvas, or sit on top of
 * a neighbour.
 *
 *   node --experimental-strip-types --no-warnings scripts/test-screen-info.mjs
 */
import { register } from 'node:module';

register('./loader.mjs', import.meta.url);

const { layoutScreenInfo, MIN_FONT, HARD_MIN_FONT } = await import('../src/lib/screenInfo.ts');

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

// Close enough to a bold sans: what matters is that width scales with size.
const measure = (text, size) => text.length * size * 0.58;
const screen = (id, name, x, y, width, height) => ({ id, name, rect: { x, y, width, height } });
const canvas = (width, height) => ({ x: 0, y: 0, width, height });
const inside = (outer, b) =>
  b.x >= outer.x - 1e-6 && b.y >= outer.y - 1e-6 &&
  b.x + b.width <= outer.x + outer.width + 1e-6 && b.y + b.height <= outer.y + outer.height + 1e-6;
const overlap = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const textFits = (b) => b.lines.every((l) => measure(l, b.fontSize) <= b.box.width + 1e-6);

console.log('\nA screen with room');
{
  const s = screen('a', 'Main Wall', 0, 0, 1920, 1080);
  const b = layoutScreenInfo([s], canvas(1920, 1080), measure).get('a');
  check('name over size', b.lines.length === 2 && b.lines[0] === 'Main Wall' && b.lines[1] === '1920 × 1080 px', JSON.stringify(b.lines));
  check('on the screen', !b.outside && inside(s.rect, b.box));
  check('centred across the top', Math.abs(b.box.x + b.box.width / 2 - 960) < 1e-6 && b.box.y < 100);
  check('text fits its pill', textFits(b));
  check('sized from the canvas, not huge', b.fontSize > 20 && b.fontSize <= 1920 * 0.02 + 1e-6, String(b.fontSize));
}

console.log('\nScreens of different sizes on one canvas');
{
  const screens = [screen('a', 'Left', 0, 0, 1920, 1080), screen('b', 'Right', 1920, 0, 960, 1080)];
  const out = layoutScreenInfo(screens, canvas(2880, 1080), measure);
  check('share one label size', Math.abs(out.get('a').fontSize - out.get('b').fontSize) < 1e-6);
  check('each on its own screen', inside(screens[0].rect, out.get('a').box) && inside(screens[1].rect, out.get('b').box));
}

console.log('\nA wide, shallow strip');
{
  const s = screen('a', 'Header', 0, 0, 3840, 64);
  const b = layoutScreenInfo([s], canvas(3840, 64), measure).get('a');
  check('goes to one line', b.lines.length === 1 && b.lines[0] === 'Header · 3840 × 64', JSON.stringify(b.lines));
  check('stays on the strip', inside(s.rect, b.box));
  check('and is readable', b.fontSize >= MIN_FONT, String(b.fontSize));
}

console.log('\nA screen too small to hold its label, with empty canvas beside it');
{
  const big = screen('big', 'Main', 0, 300, 1920, 780);
  const small = screen('small', 'Confidence Monitor', 900, 150, 96, 54);
  const bounds = canvas(1920, 1080);
  const out = layoutScreenInfo([big, small], bounds, measure);
  const b = out.get('small');
  check('label moves beside it', b.outside);
  check('with the whole name', b.lines[0] === 'Confidence Monitor' && b.lines[1] === '96 × 54 px', JSON.stringify(b.lines));
  check('on the canvas', inside(bounds, b.box));
  check('clear of every screen', !overlap(b.box, big.rect) && !overlap(b.box, small.rect));
  check('clear of the other label', !overlap(b.box, out.get('big').box));
  check('next to its own screen', Math.abs(b.box.y + b.box.height - small.rect.y) < b.fontSize);
  check('at a readable size', b.fontSize >= MIN_FONT);
}

console.log('\nTwo small screens side by side do not share a spot');
{
  const a = screen('a', 'Relay Left', 400, 500, 80, 80);
  const c = screen('c', 'Relay Right', 490, 500, 80, 80);
  const out = layoutScreenInfo([a, c], canvas(1920, 1080), measure);
  check('both labelled beside', out.get('a').outside && out.get('c').outside);
  check('labels apart', !overlap(out.get('a').box, out.get('c').box));
  check('neither covers a screen', [a, c].every((s) => !overlap(out.get('a').box, s.rect) && !overlap(out.get('c').box, s.rect)));
}

console.log('\nA small screen exported on its own has nowhere beside it');
{
  const s = screen('a', 'Confidence Monitor Stage Left', 0, 0, 160, 90);
  const b = layoutScreenInfo([s], canvas(160, 90), measure).get('a');
  check('stays inside', !b.outside && inside(s.rect, b.box));
  check('name is cut, not dropped', b.lines[0].endsWith('…') && b.lines[0].startsWith('Con'), JSON.stringify(b.lines));
  check('size is kept whole', b.lines.join(' ').includes('160 × 90'));
  check('text fits its pill', textFits(b));
  check('no smaller than readable', b.fontSize >= MIN_FONT);
}

console.log('\nSmaller still');
{
  const s = screen('a', 'Tiny', 0, 0, 56, 20);
  const b = layoutScreenInfo([s], canvas(56, 20), measure).get('a');
  check('size alone', b && b.lines.length === 1 && b.lines[0] === '56 × 20', JSON.stringify(b?.lines));
  check('inside, and not a smudge', inside(s.rect, b.box) && b.fontSize >= HARD_MIN_FONT);

  const dot = screen('d', 'Dot', 0, 0, 16, 16);
  check('nothing at all when even that will not fit', !layoutScreenInfo([dot], canvas(16, 16), measure).has('d'));
}

console.log('\nA canvas packed edge to edge');
{
  const screens = [];
  for (let i = 0; i < 12; i++) screens.push(screen(`s${i}`, `Column ${i + 1}`, i * 64, 0, 64, 256));
  const bounds = canvas(768, 256);
  const out = layoutScreenInfo(screens, bounds, measure);
  check('every screen still gets something', screens.every((s) => out.has(s.id)));
  check('none beside, there is no beside', [...out.values()].every((b) => !b.outside));
  check('each inside its own screen', screens.every((s) => inside(s.rect, out.get(s.id).box)));
  check('text fits every pill', [...out.values()].every(textFits));
}

console.log('\nAn offset screen');
{
  const s = screen('a', 'Wall', 500, 700, 800, 300);
  const b = layoutScreenInfo([s], canvas(1920, 1080), measure).get('a');
  check('label follows it', inside(s.rect, b.box));
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
