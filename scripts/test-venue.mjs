/** Venues: reading a DXF, standing it up, and carrying it in a file. */
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);

const { parseDxf, decodeDxf } = await import('../src/lib/venue/dxf.ts');
const { importVenue } = await import('../src/lib/venue/importVenue.ts');
const { closedShapes, planExtent } = await import('../src/lib/venue/plan.ts');
const { packVenue, unpackVenue, normaliseShowVenue } = await import('../src/lib/venue/file.ts');
const { drawPlan, drawModel, readModel, sizeOf } = await import('../src/lib/venue/draw.ts');
const { keepVenue } = await import('../src/lib/venue/library.ts');
const { withVenueInside, takeVenueOut } = await import('../src/lib/venueProject.ts');
const { useEditor } = await import('../src/state/store.ts');

let passed = 0;
let failed = 0;
const check = (label, ok, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${ok ? '' : ` ${detail}`}`);
};
const close = (a, b, e = 1e-3) => Math.abs(a - b) <= e;
const throws = async (label, fn, words) => {
  try {
    await fn();
    check(label, false, 'did not throw');
  } catch (err) {
    check(label, words.test(err.message), err.message);
  }
};

const dxf = (...parts) => parts.flat(9).join('\n');
const section = (name, ...body) => [0, 'SECTION', 2, name, body, 0, 'ENDSEC'];
const line = (layer, x1, y1, x2, y2) => [0, 'LINE', 8, layer, 10, x1, 20, y1, 11, x2, 21, y2];
const file = ({ units = 4, tables = [], blocks = [], entities }) =>
  dxf(section('HEADER', units === null ? [] : [9, '$INSUNITS', 70, units]), section('TABLES', tables), section('BLOCKS', blocks), section('ENTITIES', entities), 0, 'EOF');
const only = (entities, extra = {}) => parseDxf(file({ entities, ...extra })).layers[0].lines[0];
const box = (l) => planExtent([{ name: 'x', lines: [l] }], () => true);

console.log('\nReading lines');
{
  check('a line', JSON.stringify(only(line('A', 1, 2, 3, 4)).points) === '[1,2,3,4]');
  const semi = box(only([0, 'LWPOLYLINE', 8, 'A', 90, 2, 70, 0, 10, 0, 20, 0, 42, 1, 10, 10, 20, 0]));
  check('a bulge of 1 is a half circle, bowing to the right of travel', close(semi.minY, -5) && close(semi.maxY, 0), JSON.stringify(semi));
  const quarter = box(only([0, 'ARC', 8, 'A', 10, 0, 20, 0, 40, 2, 50, 0, 51, 90]));
  check('an arc runs anticlockwise from its start', close(quarter.maxX, 2) && close(quarter.maxY, 2) && close(quarter.minX, 0) && close(quarter.minY, 0));
  const over = box(only([0, 'ARC', 8, 'A', 10, 0, 20, 0, 40, 2, 50, 270, 51, 90]));
  check('and through zero', close(over.maxX, 2) && close(over.minX, 0) && close(over.minY, -2));
  const mirrored = box(only([0, 'ARC', 8, 'A', 10, 0, 20, 0, 40, 2, 50, 0, 51, 90, 230, -1]));
  check('turned over when its plane faces down', close(mirrored.minX, -2) && close(mirrored.maxX, 0));
  const circle = only([0, 'CIRCLE', 8, 'A', 10, 5, 20, 5, 40, 3]);
  check('a circle closes', circle.closed && close(box(circle).maxX, 8));
  const ellipse = box(only([0, 'ELLIPSE', 8, 'A', 10, 0, 20, 0, 11, 4, 21, 0, 40, 0.5, 41, 0, 42, Math.PI * 2]));
  check('an ellipse', close(ellipse.maxX, 4) && close(ellipse.maxY, 2, 0.01), JSON.stringify(ellipse));
  const curve = only([0, 'SPLINE', 8, 'A', 70, 0, 71, 2, [0, 0, 0, 1, 1, 1].map((k) => [40, k]), [[0, 0], [1, 2], [2, 0]].map(([x, y]) => [10, x, 20, y])]);
  const n = curve.points.length;
  check('a spline goes end to end through its middle',
    close(curve.points[0], 0) && close(curve.points[n - 2], 2) && close(box(curve).maxY, 1), JSON.stringify(box(curve)));
  const old = only([0, 'POLYLINE', 8, 'A', 70, 1, [[0, 0], [4, 0], [4, 3]].map(([x, y]) => [0, 'VERTEX', 8, 'A', 10, x, 20, y]), 0, 'SEQEND']);
  check('an old-style polyline', old.closed && old.points.length === 6);
}

console.log('\nBlocks');
{
  const blocks = [
    [0, 'BLOCK', 8, '0', 2, 'Door', 10, 1, 20, 0, line('0', 1, 0, 2, 0), line('Frame', 1, 0, 1, 1), 0, 'ENDBLK'],
    [0, 'BLOCK', 2, 'Self', 10, 0, 20, 0, line('0', 0, 0, 1, 0), [0, 'INSERT', 8, '0', 2, 'SELF', 10, 1, 20, 0], 0, 'ENDBLK'],
  ];
  const at = (...codes) => parseDxf(file({ blocks, entities: [0, 'INSERT', 8, 'Doors', 2, 'DOOR', ...codes] }));
  const put = at(10, 10, 20, 20, 41, 2, 50, 90);
  const doors = put.layers.find((l) => l.name === 'Doors');
  check('placed by its base point, scaled, then turned', JSON.stringify(doors.lines[0].points) === '[10,20,10,22]', JSON.stringify(doors));
  check('layer 0 takes the insert’s layer and others keep theirs', put.layers.map((l) => l.name).join() === 'Doors,Frame');
  const grid = at(10, 0, 20, 0, 70, 3, 71, 2, 44, 5, 45, 7);
  check('an array repeats it', grid.layers[0].lines.length === 6 && close(planExtent(grid.layers, (x) => x === 'Doors').maxX, 11));
  const loop = parseDxf(file({ blocks, entities: [0, 'INSERT', 8, 'A', 2, 'Self', 10, 0, 20, 0] }));
  check('a block inside itself stops', loop.layers[0].lines.length < 50);
}

console.log('\nWhat is left out is said');
{
  const d = parseDxf(file({
    tables: [0, 'LAYER', 2, 'Old', 70, 1, 62, 7, 0, 'LAYER', 2, 'Dark', 70, 0, 62, -3],
    entities: [line('Old', 0, 0, 1, 1), line('Dark', 0, 0, 1, 1), line('On', 0, 0, 1, 1), [0, '3DSOLID', 8, 'On'], line('On', 9, 9, 99, 99).concat(67, 1)],
  }));
  check('frozen and switched-off layers', d.layers.filter((l) => l.off).map((l) => l.name).join() === 'Dark,Old');
  check('3D solids counted', d.solids === 1);
  check('the printed sheet ignored', d.layers.find((l) => l.name === 'On').lines.length === 1);
  await throws('a DWG says what to do', () => importVenue('Hall.dwg', new ArrayBuffer(8)), /DXF/);
  await throws('a DWG named as a DXF too', () => decodeDxf(new TextEncoder().encode('AC1032aaaaaaaa').buffer), /DWG/);
  await throws('only solids', () => importVenue('a.dxf', new TextEncoder().encode(file({ entities: [0, '3DSOLID', 8, 'A'] })).buffer), /GLB/);
  await throws('not a DXF at all', () => importVenue('a.dxf', new TextEncoder().encode('hello').buffer), /DXF/);
}

console.log('\nStanding it up');
const hall = file({ entities: [
  [0, 'LWPOLYLINE', 8, 'A-WALL', 90, 4, 70, 1, [[1000, 1000], [21000, 1000], [21000, 13000], [1000, 13000]].map(([x, y]) => [10, x, 20, y])],
  // A stage at the top of the page, drawn as four loose lines, one of them backwards.
  line('Stage', 6000, 9000, 16000, 9000), line('Stage', 16000, 13000, 16000, 9000), line('Stage', 16000, 13000, 6000, 13000), line('Stage', 6000, 13000, 6000, 9000),
] });
const { def, geometry, notes } = await importVenue('Main_Hall.dxf', new TextEncoder().encode(hall).buffer);
{
  check('named, in millimetres, nothing to warn about', def.name === 'Main Hall' && def.metresPerUnit === 0.001 && !notes.length);
  check('layers read by name', def.layers.map((l) => l.use).join() === 'walls,platform');
  check('four loose lines make one stage', closedShapes(geometry.layers[1].lines, 10).length === 1);
  const drawn = drawPlan(def, geometry.layers, 0.4);
  const [w, h, d] = sizeOf(drawn);
  check('20 × 12 m with 4 m walls', close(w, 20) && close(h, 4) && close(d, 12), [w, h, d].join());
  const platform = drawn.children.at(-1);
  platform.geometry.computeBoundingBox();
  const b = platform.geometry.boundingBox;
  check('the stage is upstage, 1.2 m high', close(b.min.z, -6) && close(b.max.z, -2) && close(b.max.y, 1.2) && close(b.min.y, 0), JSON.stringify(b));
  const plain = await importVenue('x.dxf', new TextEncoder().encode(hall.replace('$INSUNITS\n70\n4', '$INSUNITS\n70\n0')).buffer);
  check('with no units it guesses millimetres and says so', plain.def.metresPerUnit === 0.001 && plain.notes.length === 1);
}

console.log('\nA 3D model');
{
  // A 2 × 3 × 1 box's two corners as one triangle is all the loader needs.
  const positions = new Float32Array([0, 0, 0, 2, 3, 0, 0, 3, 1]);
  const json = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [2, 3, 1] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36 }] });
  const j = new TextEncoder().encode(json.padEnd(Math.ceil(json.length / 4) * 4));
  const glb = new ArrayBuffer(12 + 8 + j.length + 8 + 36);
  const v = new DataView(glb);
  [0x46546c67, 2, glb.byteLength, j.length, 0x4e4f534a].forEach((n, i) => v.setUint32(i * 4, n, true));
  new Uint8Array(glb, 20).set(j);
  v.setUint32(20 + j.length, 36, true);
  v.setUint32(24 + j.length, 0x004e4942, true);
  new Uint8Array(glb, 28 + j.length).set(new Uint8Array(positions.buffer));
  const model = await importVenue('Arena.glb', glb);
  const root = await readModel(model.geometry.glb);
  check('stands on the floor at its size', sizeOf(drawModel(model.def, root, 0.5)).map(Math.round).join() === '2,3,1');
  check('stood up when it was drawn lying down', sizeOf(drawModel({ ...model.def, zUp: true, metresPerUnit: 2 }, root, 0.5)).map(Math.round).join() === '4,2,6');
  const back = unpackVenue(JSON.parse(JSON.stringify(packVenue(model.def, model.geometry))));
  check('comes back from a venue file byte for byte', Buffer.from(back.geometry.glb).equals(Buffer.from(glb)));
  await throws('something else named .glb', () => importVenue('x.glb', new ArrayBuffer(40)), /GLB/);
}

console.log('\nAs an MVR');
{
  const { objectsIn, mvrOf } = await import('../src/lib/venue/mvr.ts');
  const { zip, crc32 } = await import('../src/lib/venue/zip.ts');
  const THREE = await import('three');
  const square = (x, w) => ({ closed: true, points: [x, 0, x + w, 0, x + w, w, x, w] });
  const layers = [{ name: 'DECK', lines: [square(0, 4), square(10, 2)] }, { name: 'WALL', lines: [square(-5, 20)] }, { name: 'NOTE', lines: [square(0, 90)] }];
  const planDef = { id: 'ab'.repeat(16), name: 'Hall & <Bar>', kind: 'plan', fileName: 'h.dxf', metresPerUnit: 1, origin: [0, 0], zUp: false, layers: [{ name: 'DECK', use: 'platform', height: 1.2 }, { name: 'WALL', use: 'walls', height: 5 }, { name: 'NOTE', use: 'lines', height: 3 }] };
  const drawn = drawPlan(planDef, layers, 1);
  drawn.position.set(100, -1, 0);
  const objects = objectsIn(drawn);
  check('each platform is its own object, the walls another, and the lines stay behind', objects.length === 3, objects.length);
  const box = (o) => new THREE.Box3().setFromArray(o.positions);
  const decks = objects.filter((o) => o.name.startsWith('Platform')).map(box);
  check('where they stand, not where they were drawn', close(decks[0].min.x, 100) && close(decks[0].max.x, 104) && close(decks[1].min.x, 110) && close(decks[0].min.y, -1) && close(decks[0].max.y, 0.2) && close(decks[0].max.z, 0) && close(decks[0].min.z, -4));
  const facing = (o) => {
    let v = 0;
    const at = (i) => new THREE.Vector3().fromArray(o.positions, o.indices[i] * 3);
    for (let i = 0; i < o.indices.length; i += 3) v += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
    return v;
  };
  drawn.scale.x = -1;
  const mirrored = objectsIn(drawn).filter((o) => o.name.startsWith('Platform'));
  check('faces point outward, mirrored or not', close(facing(objects.find((o) => o.name === 'Platform 1')), 19.2, 0.01) && close(facing(mirrored[0]), 19.2, 0.01), facing(mirrored[0]));
  const bytes = mvrOf(planDef.name, planDef.id, objects);
  const text = new TextDecoder().decode(bytes);
  check('names are safe in the scene', text.includes('name="Hall &#38; &#60;Bar&#62;"'));
  const ids = [...text.matchAll(/uuid="([^"]+)"/g)].map((m) => m[1]);
  check('every object has its own id', new Set(ids).size === 4 && ids.every((i) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/.test(i)));
  const start = bytes.length - 22;
  check('the zip counts four files', new DataView(bytes.buffer).getUint16(start + 10, true) === 4);
  const raw = zip([{ name: 'a', bytes: new Uint8Array([0, 255, 128]) }]);
  check('bytes go in untouched', new DataView(raw.buffer).getUint32(14, true) === crc32(new Uint8Array([0, 255, 128])) && raw[32] === 255);
}

console.log('\nCarried with a map');
{
  await keepVenue(def, geometry).catch(() => {});
  useEditor.getState().setVenue({ def, placement: { x: 1, z: 2, elevation: -1.2, rotation: 90 }, opacity: 0.4 });
  const saved = useEditor.getState().serialise();
  check('the autosave holds the settings, not the drawing', saved.includes('Main Hall') && !saved.includes('"points"'));
  const { json, missing } = await withVenueInside(saved);
  check('a downloaded map holds both', !missing && json.includes('"points"'));
  useEditor.getState().undo();
  check('undo takes it out', useEditor.getState().venue === null);
  const opened = await takeVenueOut(JSON.parse(json));
  check('opening takes the drawing back out', !('venueFile' in opened));
  useEditor.getState().loadProject(opened);
  check('and the venue is where it was', JSON.stringify(useEditor.getState().venue) === JSON.stringify(JSON.parse(saved).venue));
  const old = JSON.parse(saved);
  delete old.venue;
  useEditor.getState().loadProject(old);
  check('a map from before venues has none', useEditor.getState().venue === null);
  check('nonsense is mended', normaliseShowVenue({ def: { id: 'a', metresPerUnit: -1, layers: [{ use: 'dragon' }, 4] }, placement: { x: 'far' } }).def.layers[0].use === 'lines' && normaliseShowVenue({}) === null);
  await throws('a venue from a newer app is refused', () => unpackVenue({ format: 'letissier/venue', version: 2 }), /newer/);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
