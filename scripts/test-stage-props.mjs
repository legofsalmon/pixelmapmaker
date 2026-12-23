/** People, decks and staging: where they stand, and what survives a saved file. */
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);

const { PROP_KINDS, clearSpot, djSetup, makeProp, normaliseProps, propLabel, standingHeight } = await import('../src/lib/stageProps.ts');
const { propModel } = await import('../src/lib/propModels.ts');
const { useEditor } = await import('../src/state/store.ts');
const THREE = await import('three');

let passed = 0;
let failed = 0;
const check = (label, ok, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${ok ? '' : ` ${detail}`}`);
};

console.log('\nWhat a prop stands on');
{
  const riser = makeProp('riser', { x: 2, z: 1, width: 4, depth: 1, height: 0.6 });
  const dj = makeProp('dj', { x: 3.5, z: 1 });
  const all = [riser, dj];
  check('on a riser, its top', standingHeight(all, dj) === 0.6);
  check('off its edge, the floor', standingHeight(all, dj, 4.5, 1) === 0);
  check('a turned riser covers where it is turned to',
    standingHeight([{ ...riser, rotation: 90 }, dj], dj, 2, 2.8) === 0.6 && standingHeight([{ ...riser, rotation: 90 }, dj], dj) === 0);
  const tall = makeProp('box', { x: 3.5, z: 1, height: 1 });
  check('the tallest of two wins', standingHeight([...all, tall], dj) === 1);
  check('risers stand on the floor, never on each other', standingHeight([...all, tall], riser) === 0);
  check('people are not something to stand on', standingHeight([dj, makeProp('performer', { x: 3.5, z: 1 })], dj) === 0);
}

console.log('\nAdding');
{
  const first = makeProp('performer', { x: 0, z: 2 });
  const spot = clearSpot([first], 0.5, 0, 2);
  check('the second goes beside the first', spot.x >= 0.5 && spot.z === 2, JSON.stringify(spot));
  check('names count once there are two', propLabel([first], first) === 'Performer' && propLabel([first, makeProp('performer')], first) === 'Performer 1');
  const set = djSetup(1, 3);
  check('a DJ set-up stands its decks and DJ on the riser', set.slice(1).every((p) => standingHeight(set, p) === 0.6));
}

console.log('\nModels are the size typed, standing on the floor');
for (const kind of Object.keys(PROP_KINDS)) {
  const prop = makeProp(kind);
  const model = propModel(prop);
  const b = new THREE.Box3().setFromObject(model);
  // Decks sit on top of the table height, which is the figure typed.
  const top = kind === 'djtable' ? prop.height + 0.15 : prop.height;
  const ok = Math.abs(b.min.y) < 0.03 && b.max.y <= top + 0.05 && b.max.y >= prop.height - 0.06;
  const wide = b.max.x - b.min.x <= prop.width * 1.15 && b.max.z - b.min.z <= prop.depth * 1.35 + 0.05;
  check(kind, ok && wide, JSON.stringify([b.min, b.max]));
}

console.log('\nSaved with the map');
{
  const s = useEditor.getState();
  s.addProps(djSetup(0, 3));
  const saved = JSON.parse(useEditor.getState().serialise());
  check('written to the file', saved.stageProps.length === 3);
  useEditor.getState().updateProp(saved.stageProps[2].id, { x: 9 });
  check('moved', useEditor.getState().stageProps[2].x === 9);
  useEditor.getState().undo();
  check('undo puts it back', useEditor.getState().stageProps[2].x === 0);
  useEditor.getState().loadProject({ ...saved, stageProps: undefined });
  check('a map without any opens with an empty stage', useEditor.getState().stageProps.length === 0);
  useEditor.getState().loadProject(saved);
  check('and one with them brings them back', JSON.stringify(useEditor.getState().stageProps) === JSON.stringify(saved.stageProps));
  const bad = normaliseProps([null, { kind: 'dragon' }, { kind: 'toString' }, { kind: 'riser', x: 'a', width: -4, id: 'r' }, { kind: 'dj', id: 'r' }]);
  check('nonsense is dropped or mended', bad.length === 2 && bad[0].x === 0 && bad[0].width === 0.05 && bad[0].id !== bad[1].id, JSON.stringify(bad));
}

console.log('\nA screen dragged in the room');
{
  const before = useEditor.getState().layers[0];
  useEditor.getState().placeFreely(before.id, { x: 3, z: 1, elevation: 2, rotation: 10, linked: true });
  const after = useEditor.getState().layers[0];
  check('does not move on the map', after.x === before.x && after.y === before.y);
  check('and stands where it was put', after.stage.x === 3 && !after.stage.linked);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
