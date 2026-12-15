/**
 * The processor library, and the capacity maths read off it.
 *
 * None of this had a test, which is how an entry can look right and plan
 * wrong. The figures that matter are the ones a port count is derived from,
 * so the check here is against what the manufacturer actually publishes
 * rather than against the app's own arithmetic restated.
 *
 * NovaStar give the formula for the MX30 outright — load × bits × frame rate
 * < 0.95 x 10^9 — along with the table it produces, so that table is the
 * fixture, for 10-bit as well as 8. Colour depth is where makers differ:
 * NovaStar pad and the receiving card decides by how much, Brompton do not,
 * so both are held to their own published figures; see `wireBits`.
 *
 *   node --experimental-strip-types --no-warnings scripts/test-processors.mjs
 */
import { register } from 'node:module';

register('./loader.mjs', import.meta.url);

const { PROCESSORS, findProcessor, pixelsPerPort, pixelsPerPortAt, receivingCards, signalScale, wireBits } =
  await import('../src/lib/processors.ts');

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

const n = (v) => v.toLocaleString('en-GB');

console.log('\nThe library holds together');
{
  const ids = PROCESSORS.map((p) => p.id);
  check('every id is its own', new Set(ids).size === ids.length,
    `duplicates: ${ids.filter((id, i) => ids.indexOf(id) !== i).join(', ')}`);

  const named = PROCESSORS.map((p) => `${p.brand} ${p.model}`);
  check('every brand and model pair is its own', new Set(named).size === named.length,
    `duplicates: ${named.filter((x, i) => named.indexOf(x) !== i).join(', ')}`);

  const unsound = PROCESSORS.filter(
    (p) => !(p.ports >= 1 && p.totalPixels > 0 && p.baselineBitDepth > 0 && p.baselineHz > 0)
  );
  check('every entry can be planned from', unsound.length === 0,
    unsound.map((p) => p.id).join(', '));

  const badLimit = PROCESSORS.filter(
    (p) => p.maxCabinetsPerPort !== null && !(p.maxCabinetsPerPort > 0)
  );
  check('a cabinet limit is a real number or openly absent', badLimit.length === 0,
    badLimit.map((p) => p.id).join(', '));
}

console.log('\nFinding one');
{
  check('by id', findProcessor('novastar-mx30').model === 'MX30');
  check('an id nobody has falls back rather than throwing',
    findProcessor('no-such-processor') === PROCESSORS[0]);
  const mine = { ...PROCESSORS[0], id: 'mine', model: 'Mine', custom: true };
  check('your own list is looked at first', findProcessor('mine', [mine]).model === 'Mine');
}

const mx30 = findProcessor('novastar-mx30');

console.log('\nThe MX30 is the MX30, not the VX1000 it resembles');
{
  const vx = findProcessor('novastar-vx1000');
  check('both exist', mx30.id === 'novastar-mx30' && vx.id === 'novastar-vx1000');
  check('ten Gigabit ports and 6.5M pixels is a coincidence they share',
    mx30.ports === vx.ports && mx30.totalPixels === vx.totalPixels);
  check('the VX1000 keeps its published 512 cabinets a port', vx.maxCabinetsPerPort === 512);
  check('the MX30 claims no cabinet limit, because NovaStar publish none',
    mx30.maxCabinetsPerPort === null);
  check('and it carries the spec sheet it was read from',
    typeof mx30.sourceUrl === 'string' && mx30.sourceUrl.includes('MX30'));
}

/*
 * NovaStar's own table, 8-bit column, from the MX30 specification v1.5.0.
 * Both receiving-card families give the same 8-bit figures; they differ only
 * at 10-bit, which is the row below.
 */
const PUBLISHED_8BIT = [
  [24, 1_649_306],
  [25, 1_583_333],
  [30, 1_319_444],
  [50, 791_667],
  [60, 659_722],
  [120, 329_861],
  [144, 274_884],
  [240, 164_931],
];

console.log('\n8-bit: every refresh rate NovaStar publish, and never over-stated');
{
  check(`a port at 8-bit 60 Hz is ${n(pixelsPerPort(mx30))}`, pixelsPerPort(mx30) === 659_722);

  for (const [hz, published] of PUBLISHED_8BIT) {
    const got = pixelsPerPortAt(mx30, 8, hz);
    const ratio = got / published;
    check(
      `${hz} Hz: ${n(got)} against ${n(published)} published`,
      ratio > 0.98 && ratio <= 1,
      `ratio ${ratio.toFixed(4)} — over 1 would mean planning more pixels onto a port than it carries`
    );
  }
}

console.log('\nRefresh rate divides exactly, as the formula says it does');
{
  check('halving the rate doubles the port',
    pixelsPerPortAt(mx30, 8, 30) === pixelsPerPortAt(mx30, 8, 60) * 2);
  check('doubling the rate halves it',
    pixelsPerPortAt(mx30, 8, 120) === pixelsPerPortAt(mx30, 8, 60) / 2);
  check('the baseline is a multiplier of one', signalScale(mx30, 8, 60) === 1);
}

/*
 * NovaStar's 10-bit columns, from the same specification. Two, because the
 * receiving card decides: 32 bits a pixel on an A10s Pro or A8s Pro, 48 on
 * other Armor cards.
 */
const PUBLISHED_10BIT = [
  // hz, A10s Pro / A8s Pro, other Armor
  [24, 1_236_979, 824_653],
  [30, 989_583, 659_722],
  [50, 593_750, 395_833],
  [60, 494_792, 329_861],
  [120, 247_396, 164_931],
  [240, 123_698, 82_465],
];

const within = (got, published) => got / published > 0.98 && got <= published;

console.log('\n10-bit: both of NovaStar\'s columns, and never over either');
{
  for (const [hz, a10s, armor] of PUBLISHED_10BIT) {
    const plain = pixelsPerPortAt(mx30, 10, hz);
    const pro = pixelsPerPortAt(mx30, 10, hz, 'a10s-pro');
    check(`${hz} Hz, other Armor: ${n(plain)} against ${n(armor)}`, within(plain, armor),
      `ratio ${(plain / armor).toFixed(4)}`);
    check(`${hz} Hz, A10s Pro: ${n(pro)} against ${n(a10s)}`, within(pro, a10s),
      `ratio ${(pro / a10s).toFixed(4)}`);
  }
}

console.log('\nSaying nothing about the cards plans for the ones that cost most');
{
  check('no card and a null card are the same',
    pixelsPerPortAt(mx30, 10, 60) === pixelsPerPortAt(mx30, 10, 60, null));
  check('and that is the smaller figure',
    pixelsPerPortAt(mx30, 10, 60) < pixelsPerPortAt(mx30, 10, 60, 'a10s-pro'));
  check('a card the processor does not offer changes nothing',
    pixelsPerPortAt(mx30, 10, 60, 'no-such-card') === pixelsPerPortAt(mx30, 10, 60));
  check('the cards make no difference at 8-bit',
    pixelsPerPortAt(mx30, 8, 60, 'a10s-pro') === pixelsPerPortAt(mx30, 8, 60));
  check('10-bit on Armor cards is half of 8-bit, as NovaStar have it',
    pixelsPerPortAt(mx30, 10, 60) === pixelsPerPortAt(mx30, 8, 60) / 2);
  check('the choice is offered, cautious one first',
    receivingCards(mx30).map((c) => c.id).join() === ',a10s-pro', JSON.stringify(receivingCards(mx30)));
}

console.log('\nThe MX40 Pro\'s sheet adds 12-bit, at 48 bits whatever the card');
{
  const mx40 = findProcessor('novastar-mx40-pro');
  check('12-bit costs 48 bits a pixel', wireBits(mx40, 12) === 48 && wireBits(mx40, 12, 'a10s-pro') === 48);
  check('so 12-bit is half of 8-bit', pixelsPerPortAt(mx40, 12, 60) === pixelsPerPortAt(mx40, 8, 60) / 2);
  check('and no better than 10-bit on Armor cards',
    pixelsPerPortAt(mx40, 12, 60) === pixelsPerPortAt(mx40, 10, 60));
  for (const [bits, card, published] of [[8, null, 659_722], [10, 'a10s-pro', 494_791], [10, null, 329_861], [12, null, 329_861]]) {
    const got = pixelsPerPortAt(mx40, bits, 60, card);
    check(`${bits}-bit${card ? ' A10s Pro' : ''}: ${n(got)} is within the published ${n(published)}`, got <= published);
  }
}

console.log('\nA port is not an even share of the box when the ports overfill it');
{
  const { processorsRequired } = await import('../src/lib/cabling.ts');
  const mx40 = findProcessor('novastar-mx40-pro');
  check('an MX40 Pro port carries the published 659,722, not a twentieth of 9M',
    pixelsPerPort(mx40) === 659_722, n(pixelsPerPort(mx40)));
  check('the device total is still what counts the boxes',
    processorsRequired(20 * 659_722, 20, mx40).count === 2 && processorsRequired(9_000_000, 14, mx40).count === 1);
  const sx40 = findProcessor('brompton-sx40');
  check('a processor with no per-port figure still shares its total', pixelsPerPort(sx40) === 2_250_000);
  check('a port is never bigger than the box it is on',
    PROCESSORS.every((p) => pixelsPerPort(p) <= p.totalPixels));
}

console.log('\nEvery NovaStar entry pads; nobody else is assumed to');
{
  const nova = PROCESSORS.filter((p) => p.brand === 'NovaStar');
  check('all of them carry the Armor table', nova.every((p) => wireBits(p, 10) === 48 && wireBits(p, 8) === 24),
    nova.filter((p) => wireBits(p, 10) !== 48).map((p) => p.id).join(', '));
  const coex = ['novastar-mx30', 'novastar-mx40-pro', 'novastar-mx2000-pro', 'novastar-mx6000-pro'];
  check('only the COEX range offers the A10s Pro figure',
    nova.filter((p) => receivingCards(p).length).map((p) => p.id).sort().join() === coex.sort().join(),
    nova.filter((p) => receivingCards(p).length).map((p) => p.id).join(', '));
  const others = PROCESSORS.filter((p) => p.brand !== 'NovaStar');
  check('the rest send ten bits as ten', others.every((p) => wireBits(p, 10) === 30 && receivingCards(p).length === 0));
}

console.log('\nBrompton pack tightly, so the straight line is theirs');
{
  /*
   * Brompton's capacity calculator gives a Gigabit port 252,000,000 divided
   * by hertz and by bits a channel: 525,000 at 8-bit 60 Hz, 420,000 at
   * 10-bit, 350,000 at 12. The SX40 is quoted at 12-bit, so the ratios are
   * checked from there.
   */
  const sx40 = findProcessor('brompton-sx40');
  const port = (bits) => Math.floor(252e6 / (60 * bits));
  check('the formula gives the figures Brompton quote', port(8) === 525_000 && port(10) === 420_000 && port(12) === 350_000);
  check('10-bit against 12-bit', Math.abs(signalScale(sx40, 10, 60) - port(10) / port(12)) < 1e-9);
  check('8-bit against 12-bit', Math.abs(signalScale(sx40, 8, 60) - port(8) / port(12)) < 1e-9);
}

console.log('\nColour depth and refresh compose');
{
  check('10-bit at 120 Hz is half of 10-bit at 60 Hz',
    pixelsPerPortAt(mx30, 10, 120) === Math.floor(pixelsPerPortAt(mx30, 10, 60) / 2));
  check('asking for nothing sane does not divide by zero',
    Number.isFinite(signalScale(mx30, 0, 0)) && signalScale(mx30, 0, 0) > 0);
  check('a depth the table does not cover falls back to three channels', wireBits(mx30, 16) === 48 && wireBits(mx30, 6) === 18);
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
