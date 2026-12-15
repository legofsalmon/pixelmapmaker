/**
 * Flown screens in one line, on one truss.
 *
 * Two things can go wrong here and neither shows in the picture. The first
 * is deciding which screens share: a screen turned on the stage, set
 * upstage, or a long way off must keep its own truss, and a screen that is
 * curved or has no published weight cannot join one at all. The second is
 * the load: an even share across the points hides the one over the heavy
 * screen, so each point is given what actually hangs under it, the worst is
 * the one checked against the rating, and the loads must still add up to
 * everything flown.
 *
 *   node --experimental-strip-types --no-warnings scripts/test-shared-truss.mjs
 */
import { register } from 'node:module';

register('./loader.mjs', import.meta.url);

const { groupInLine, solveSharedTruss, sharedTrusses } = await import('../src/lib/sharedTruss.ts');
const { canvasPlacements, placementFor, wallSolid } = await import('../src/lib/stage.ts');
const { DEFAULT_SUPPORT } = await import('../src/lib/support.ts');
const { rigForSharedTruss, rigForWall } = await import('../src/lib/rig.ts');
const { supportForLayer } = await import('../src/lib/support.ts');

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
const near = (name, actual, expected, tolerance = 1e-6) =>
  check(name, Math.abs(actual - expected) <= tolerance, `(got ${actual}, wanted ${expected} ±${tolerance})`);

// 500 mm cabinets of 192 px, 8 kg each: 1 m of wall is 384 px and 16 kg a row.
function layer(id, name, xPx, cols, rows, overrides = {}) {
  const { spec = {}, ...rest } = overrides;
  return {
    id, name, cols, rows, x: xPx, y: 0, visible: true,
    signalStart: 'tl', signalPath: 'serpentine', showSignalFlow: false, showPowerRuns: false,
    spec: {
      model: 'Test', pixelPitch: 2.6,
      cabinet: { width: 500, height: 500, depth: 80 },
      resolution: { w: 192, h: 192 },
      power: { max: 200, avg: 70 }, weightKg: 8, maxCurveAngle: null, ...spec,
    },
    ...rest,
  };
}
const flown = { ...DEFAULT_SUPPORT, mode: 'hanging' };
const solidsFor = (layers) => {
  const fromCanvas = canvasPlacements(layers, 0.5);
  return layers.map((l) => wallSolid(l, placementFor(l, fromCanvas)));
};
const trusses = (layers, settings = flown) => sharedTrusses(layers, solidsFor(layers), settings);
const names = (t) => t.walls.map((w) => w.name).join('+');

console.log('\nTwo screens side by side');
{
  // 4 m and 2 m of wall, 1 m apart.
  const layers = [layer('a', 'Main', 0, 8, 4), layer('b', 'Side', 192 * 10, 4, 4)];
  const out = trusses(layers);
  check('share one truss', out.length === 1 && names(out[0]) === 'Main+Side', JSON.stringify(out.map(names)));
  const t = out[0];
  near('truss runs end to end, across the gap', t.lengthM, 7);
  near('screens weigh what they weigh', t.screenMassKg, 8 * 4 * 8 + 4 * 4 * 8);
  near('truss weight is its length at the kg/m set', t.trussMassKg, 7 * flown.trussLinearMass);
  near('point loads add up to everything flown', t.points.reduce((s, p) => s + p.loadKg, 0), t.totalMassKg, 1e-6);
  check('points keep to the spacing', t.points.length === Math.ceil(7 / flown.maxPointSpacing) + 1, String(t.points.length));
  check('the worst point is the one reported', t.maxPointLoadKg === Math.max(...t.points.map((p) => p.loadKg)));
  check('and it is more than an even share', t.maxPointLoadKg > t.totalMassKg / t.points.length);
  check('points run left to right along the truss', t.points.every((p, i) => i === 0 || p.x > t.points[i - 1].x));
  check('truss sits behind the faces, not in front', t.start[1] < 0 && Math.abs(t.start[1] - t.end[1]) < 1e-9, String(t.start[1]));
}

console.log('\nWhat keeps a screen off the shared truss');
{
  const base = [layer('a', 'Main', 0, 8, 4), layer('b', 'Side', 192 * 10, 4, 4)];
  check('the option switched off', trusses(base, { ...flown, shareTruss: false }).length === 0);
  check('a ground-supported rig', trusses(base, { ...flown, mode: 'truss-baseplates' }).length === 0);
  check('a gap wider than the limit', trusses(base, { ...flown, shareTrussMaxGap: 0.5 }).length === 0);
  check('a gap just inside it', trusses(base, { ...flown, shareTrussMaxGap: 1 }).length === 1);

  const upstage = [base[0], { ...base[1], stage: { x: 4, z: -2, elevation: 0.5, rotation: 0 } }];
  check('standing upstage of the other', trusses(upstage).length === 0);
  const turned = [base[0], { ...base[1], stage: { x: 4, z: 0, elevation: 0.5, rotation: 30 } }];
  check('turned on the stage', trusses(turned).length === 0);
  const noWeight = [base[0], layer('b', 'Side', 192 * 10, 4, 4, { spec: { weightKg: null } })];
  check('no published weight', trusses(noWeight).length === 0);
  check('on its own', trusses([base[0]]).length === 0);
}

console.log('\nThree in a line, one far off');
{
  const layers = [
    layer('a', 'Left', 0, 4, 4),
    layer('b', 'Centre', 192 * 5, 8, 4),
    layer('c', 'Right', 192 * 14, 4, 4),
    layer('d', 'Far', 192 * 60, 4, 4),
  ];
  const out = trusses(layers);
  check('the three share, the far one does not', out.length === 1 && names(out[0]) === 'Left+Centre+Right', JSON.stringify(out.map(names)));
}

console.log('\nScreens of different heights');
{
  const layers = [layer('a', 'Tall', 0, 8, 8), layer('b', 'Short', 192 * 9, 4, 2)];
  const [t] = trusses(layers);
  const solids = solidsFor(layers);
  check('still one truss', !!t && t.walls.length === 2);
  near('flown above the taller one', t.top, Math.max(...solids.map((s) => s.bounds.max[1])));
  const rig = rigForSharedTruss(t, solids);
  check('every screen hangs off it by at least two drops',
    layers.every((l) => rig.drops.filter((d) => Math.abs(d.wallTop - solids[layers.indexOf(l)].bounds.max[1]) < 1e-9).length >= 2));
  check('the truss clears the tallest screen', rig.beamHeight > t.top);
  const own = rigForWall(solids[0], supportForLayer(layers[0], flown), flown, true);
  check('and the screens draw no beam of their own', own.hangPoints.length === 0 && own.beamHeight === null);
}

console.log('\nA heavy screen on small points');
{
  const layers = [layer('a', 'Heavy', 0, 8, 10, { spec: { weightKg: 30 } }), layer('b', 'Light', 192 * 9, 4, 2)];
  const settings = { ...flown, pointCapacityKg: 500 };
  const [t] = trusses(layers, settings);
  check('points are added until the worst one is inside its rating', t.maxPointLoadKg <= 500, String(t.maxPointLoadKg));
  check('which takes more than spacing alone would', t.points.length > Math.ceil(t.lengthM / settings.maxPointSpacing) + 1);
  check('and the report says why', t.warnings.some((w) => w.includes('Point capacity')));
  near('loads still add up', t.points.reduce((s, p) => s + p.loadKg, 0), t.totalMassKg, 1e-6);
}

console.log('\nGrouping is by line, not by order');
{
  const wall = (id, ax, az, bx, bz) => ({ layerId: id, name: id, massKg: 100, a: [ax, az], b: [bx, bz], top: 3, depthM: 0.1 });
  const g = groupInLine([wall('r', 5, 0, 8, 0), wall('l', 0, 0, 4, 0), wall('back', 0, -3, 4, -3)], 3);
  check('two on the line, the one behind left out', g.length === 1 && g[0].length === 2);
  const t = solveSharedTruss(g[0], flown);
  check('walls listed left to right', t.walls.map((w) => w.layerId).join() === 'l,r');
  const angled = groupInLine([wall('p', 0, 0, 3, 3), wall('q', 4, 4, 6, 6)], 3);
  check('a line at an angle still groups', angled.length === 1);
  check('facing the other way does not', groupInLine([wall('p', 0, 0, 4, 0), wall('q', 8, 0, 5, 0)], 3).length === 0);
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
