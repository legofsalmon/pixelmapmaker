/** Venues: reading a DXF, standing it up, and carrying it in a file. */
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);

const { parseDxf, decodeDxf } = await import('../src/lib/venue/dxf.ts');
const { importVenue, doubtUnits } = await import('../src/lib/venue/importVenue.ts');
const { closedShapes, planExtent, guessUse, layerSays, layerMarks, marksOnLayers } = await import('../src/lib/venue/plan.ts');
const { packModel, packVenue, readVenue, unpackVenue, normaliseShowVenue } = await import('../src/lib/venue/file.ts');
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
  const double = parseDxf(file({ entities: [0, 'MLINE', 8, 'A', 70, 1, 71, 1, 72, 2, 73, 2, [[0, 0], [10, 0]].map(([x, y]) => [11, x, 21, y, 12, 1, 22, 0, 13, 0, 23, 1, 74, 2, 41, 0, 41, 0, 75, 0, 74, 2, 41, -3, 41, 0, 75, 0])] }));
  check('both sides of a double line', JSON.stringify(double.layers[0].lines.map((l) => l.points)) === '[[0,0,10,0],[0,-3,10,-3]]', JSON.stringify(double));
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
  await throws('only solids', () => importVenue('a.dxf', new TextEncoder().encode(file({ entities: [0, '3DSOLID', 8, 'A'] })).buffer), /GLB/);
  await throws('not a DXF at all', () => importVenue('a.dxf', new TextEncoder().encode('hello').buffer), /DXF/);
}

console.log('\nReading a DWG');
{
  const cad = await import('@node-projects/acad-ts');
  const { parseDwg } = await import('../src/lib/venue/dwg.ts');
  const { readFileSync } = await import('node:fs');
  const at = (x, y) => new cad.XYZ(x, y, 0);
  const bufferOf = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  const on = (layer, e, more = {}) => Object.assign(e, { layer }, more);

  const doc = new cad.CadDocument();
  doc.header.insUnits = cad.UnitsType.Millimeters;
  const [walls, stage, dark] = ['Walls', 'Stage', 'Dark'].map((name) => new cad.Layer(name));
  dark.isOn = false;
  for (const l of [walls, stage, dark]) doc.layers.add(l);
  const door = new cad.BlockRecord('Door');
  door.entities.add(new cad.Line(at(1, 0), at(2, 0)));
  doc.blockRecords.add(door);
  const outline = new cad.LwPolyline([new cad.XY(0, 0), new cad.XY(20000, 0), new cad.XY(20000, 12000), new cad.XY(0, 12000)]);
  outline.isClosed = true;
  const add = (...es) => es.forEach((e) => doc.modelSpace.entities.add(e));
  add(
    on(walls, outline),
    on(walls, new cad.Insert(door), { insertPoint: at(10, 20), xScale: 2, rotation: Math.PI / 2 }),
    on(stage, new cad.Arc(), { center: at(100, 100), radius: 50, startAngle: 0, endAngle: Math.PI / 2 }),
    on(stage, new cad.Circle(), { center: at(100, 100), radius: 50 }),
    on(dark, new cad.Line(at(0, 0), at(5, 5))),
    on(stage, new cad.MText(), { value: 'Stage' })
  );
  const bytes = bufferOf(cad.DwgWriter.writeToBuffer(doc));
  const d = parseDwg(bytes);
  const of = (name) => d.layers.find((l) => l.name === name);
  check('its layers, units and switched-off layer', d.metresPerUnit === 0.001 && of('Dark').off && !of('Walls').off && !d.solids, JSON.stringify(d.layers.map((l) => [l.name, l.off])));
  check('a closed outline', of('Walls').lines.some((l) => l.closed && JSON.stringify(l.points) === '[0,0,20000,0,20000,12000,0,12000]'));
  const placed = of('Walls').lines.find((l) => l.points.length === 4)?.points ?? [];
  check('a block placed, scaled and turned', [10, 22, 10, 24].every((v, i) => close(placed[i], v)), JSON.stringify(placed));
  const arc = of('Stage').lines.find((l) => !l.closed);
  check('an arc, its angles in radians', close(box(arc).minX, 100) && close(box(arc).maxX, 150) && close(box(arc).maxY, 150), JSON.stringify(box(arc)));
  check('writing left out without a warning', of('Stage').lines.length === 2);

  const real = await importVenue('Hall.dwg', bufferOf(readFileSync(new URL('./fixtures/saved-by-autocad.dwg', import.meta.url))));
  // A sample drawing, not a building: 109 units across, so the inches it states make it too small to be one.
  check('one saved by AutoCAD, in inches, and too small in them to be a building', real.def.metresPerUnit === 0.0254 && real.geometry.layers[0].lines.length === 21 && real.notes.length === 1 && /says it is in inches, which makes it 2\.8 m across\. Drawn in feet it would be 33 m\./.test(real.notes[0]), real.notes.join());
  // The built app takes the library from here (next.config.ts), so an update that moves it has to fail.
  const joined = await import('../node_modules/@node-projects/acad-ts/dist/index-min.js');
  check('the copy the built app uses reads it too', [...joined.DwgReader.readFromStream(bytes, () => {}).modelSpace.entities].length === 6);
  check('a DWG named as a DXF is read as what it is', (await importVenue('Hall.dxf', bytes)).def.layers.length === 3);
  check('and a DXF named as a DWG', (await importVenue('Hall.dwg', new TextEncoder().encode(file({ entities: [line('A', 0, 0, 1, 1)] })).buffer)).def.layers.length === 1);
  await throws('one from before 1994 says to save a DXF', () => importVenue('Old.dwg', new TextEncoder().encode('AC1009aaaaaaaa').buffer), /before 1994.*DXF/);
  await throws('a damaged one does too', () => importVenue('Bad.dwg', bytes.slice(0, 900)), /damaged.*DXF/);
  await throws('not a drawing at all', () => importVenue('Hall.dwg', new ArrayBuffer(8)), /DWG or DXF/);
}

console.log('\nA drawing with too much in it');
{
  // One layer of a two hundred thousand short lines, and a wall that comes after them.
  const cross = [];
  for (let i = 0; i < 700; i++) cross.push(line('0', i, 0, i + 0.5, 0));
  const tile = [0, 'BLOCK', 8, '0', 2, 'Tile', 10, 0, 20, 0, cross.flat(), 0, 'ENDBLK'];
  const put = [];
  for (let i = 0; i < 300; i++) put.push([0, 'INSERT', 8, 'Panels', 2, 'Tile', 10, 0, 20, i].join('\n'));
  const d = parseDxf(file({ blocks: tile, entities: [put.join('\n').split('\n'), line('Walls', 0, 0, 9000, 0)] }));
  check('its smallest lines go, and the wall stays', d.layers.some((l) => l.name === 'Walls') && d.thinnedTo > 0 && !d.truncated, JSON.stringify([d.thinnedTo, d.truncated, d.layers.map((l) => [l.name, l.lines.length])]));
  const same = [];
  for (let i = 0; i < 300; i++) same.push([0, 'INSERT', 8, 'Panels', 2, 'Tile', 10, 0, 20, 0].join('\n'));
  const again = parseDxf(file({ blocks: tile, entities: [same.join('\n').split('\n')] }));
  check('repeats go first, with nothing to warn about', again.layers[0].lines.length === 700 && !again.thinnedTo && !again.truncated, String(again.layers[0]?.lines.length));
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
  const platform = drawn.children.find((l) => l.userData.venueLayer === 'Stage').children.at(-1);
  platform.geometry.computeBoundingBox();
  const b = platform.geometry.boundingBox;
  check('the stage is upstage, 1.2 m high', close(b.min.z, -6) && close(b.max.z, -2) && close(b.max.y, 1.2) && close(b.min.y, 0), JSON.stringify(b));
  const plain = await importVenue('x.dxf', new TextEncoder().encode(hall.replace('$INSUNITS\n70\n4', '$INSUNITS\n70\n0')).buffer);
  check('with no units it guesses millimetres and says so', plain.def.metresPerUnit === 0.001 && plain.notes.length === 1);
}

console.log('\nWhat a layer is called');
{
  // Whole words: letters found anywhere made a platform of STAGE LIGHTING and walls of WALLPAPER.
  const use = (name) => guessUse(name).use;
  const all = (names, want) => names.filter((n) => use(n) !== want);
  check('walls by any of their names', !all(['A-WALL', 'Walls', 'TEXTURED WALL PANEL', 'DIMMER ROOM WALLS', 'AUDITORIUM WALLS', 'Wände', 'MAUER', 'Mur', 'A-WALL-PRTN', 'interiorWalls'], 'walls').length, all(['A-WALL', 'Walls', 'TEXTURED WALL PANEL', 'DIMMER ROOM WALLS', 'AUDITORIUM WALLS', 'Wände', 'MAUER', 'Mur', 'A-WALL-PRTN', 'interiorWalls'], 'walls').join());
  check('a stage by any of its', !all(['Stage', 'STAGE EXTENSION', 'Bühne', 'BUEHNE', 'SCÈNE', 'Risers', 'Podium'], 'platform').length && guessUse('Stage').height === 1.2 && guessUse('A-WALL').height === 4);
  const flat = ['STAGE LIGHTING', 'LX OVER STAGE', 'stageLighting', 'LXBar Walls', 'WALL LIGHTS', 'WALL SOCKETS', 'BACKSTAGE FURNITURE', 'WALLPAPER', 'STAGE-DIMS', 'NOTE-WALLS', 'A-WALL-PATT', 'A-WALL-DEMO', 'WALL FINISHES', 'STAGE DOOR', 'CEILING OVER STAGE', 'SEATING ON STAGE', 'FIRE CURTAIN', 'RIGGING POINTS', 'A-FLOR', '0', ''];
  check('what is drawn on the building stays flat, whatever else its name holds', !all(flat, 'lines').length, all(flat, 'lines').join());
  check('floor, ceiling and seats are known for what they are', ['A-FLOR', 'Floor finishes', 'A-CLNG', 'Roof', 'SEATING', 'Chairs'].map(layerSays).join() === 'floor,flat,ceiling,ceiling,seating,seating' && layerSays('Level 2') === null);
}

console.log('\nMarks a drawing has layers for');
{
  const named = (names) => names.map((n) => layerMarks(n) ?? '-').join();
  check('rigging, power and doors by their names', named(['RIGGING POINTS', 'Hoists', 'E-POWR', 'WALL SOCKETS', 'Steckdosen', 'A-DOOR', 'FIRE EXITS', 'Türen', 'hangPoints']) === 'rigging,rigging,power,power,power,door,door,door,rigging', named(['RIGGING POINTS', 'Hoists', 'E-POWR', 'WALL SOCKETS', 'Steckdosen', 'A-DOOR', 'FIRE EXITS', 'Türen', 'hangPoints']));
  check('not what is written about them, nor the lighting rig', named(['A-DOOR-IDEN', 'DOOR TAGS', 'EXIT SIGNS', 'RIGGING NOTES', 'LX RIGGING', 'LIGHTING POWER', 'RIGGING TRUSS', 'A-WALL', 'STAGE', 'DOORMAT', 'POWERPOINT']) === '-,-,-,-,-,-,-,-,-,-,-', named(['A-DOOR-IDEN', 'DOOR TAGS', 'EXIT SIGNS', 'RIGGING NOTES', 'LX RIGGING', 'LIGHTING POWER', 'RIGGING TRUSS', 'A-WALL', 'STAGE', 'DOORMAT', 'POWERPOINT']));
  // Millimetres. A point is a circle with a cross through it, in three pieces that touch.
  const ring = (x, y, r = 150) => ({ points: Array.from({ length: 16 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 8), y + r * Math.sin((i * Math.PI) / 8)]).flat(), closed: true });
  const cross = (x, y) => [ring(x, y), { points: [x - 200, y, x + 200, y], closed: false }, { points: [x, y - 200, x, y + 200], closed: false }];
  const mm = { metresPerUnit: 0.001, layers: [] };
  const grid = [3000, 6000].flatMap((y) => [2000, 6000, 10000].flatMap((x) => cross(x, y)));
  const found = marksOnLayers(mm, [{ name: 'RIGGING POINTS', lines: grid }, { name: 'A-WALL', lines: grid }]);
  check('each symbol is one place, at its middle', found.length === 1 && found[0].layer === 'RIGGING POINTS' && found[0].kind === 'rigging' && found[0].at.length === 6, JSON.stringify(found));
  check('read as a page is, the top row first', found[0].at.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ') === '2000,6000 6000,6000 10000,6000 2000,3000 6000,3000 10000,3000', JSON.stringify(found[0].at));
  // A truss line through the points and a border round them are not points, and do not join the points up.
  const withRuns = marksOnLayers(mm, [{ name: 'RIGGING', lines: [...grid, { points: [0, 6000, 12000, 6000], closed: false }, { points: [0, 0, 12000, 0, 12000, 9000, 0, 9000], closed: true }] }]);
  check('long runs are left out and join nothing up', withRuns[0]?.at.length === 6, JSON.stringify(withRuns));
  // A door leaf and its swing; two leaves side by side are one door.
  const leaf = (x, y, flip = 1) => [{ points: [x, y, x, y + 900], closed: false }, { points: Array.from({ length: 9 }, (_, i) => [x + flip * 900 * Math.sin((i * Math.PI) / 16), y + 900 * Math.cos((i * Math.PI) / 16)]).flat(), closed: false }];
  const doors = marksOnLayers(mm, [{ name: 'A-DOOR', lines: [...leaf(1000, 0), ...leaf(8000, 0), ...leaf(9850, 0, -1)] }]);
  check('a door is one place, and a pair of leaves is one door', doors[0]?.kind === 'door' && doors[0].at.length === 2, JSON.stringify(doors));
  check('a hidden layer is left alone', marksOnLayers({ metresPerUnit: 0.001, layers: [{ name: 'RIGGING POINTS', use: 'hidden', height: 4 }] }, [{ name: 'RIGGING POINTS', lines: grid }]).length === 0);
  const many = Array.from({ length: 101 }, (_, i) => ring(i * 1000, 0));
  check('more than a hundred is not a list of points', marksOnLayers(mm, [{ name: 'SOCKETS', lines: many }]).length === 0 && marksOnLayers(mm, [{ name: 'SOCKETS', lines: many.slice(1) }])[0].at.length === 100);
  check('the size is the real one, whatever the units', marksOnLayers({ metresPerUnit: 1, layers: [] }, [{ name: 'RIGGING', lines: [ring(2, 3, 0.15), ring(6, 3, 0.15)] }])[0]?.at.length === 2 && marksOnLayers({ metresPerUnit: 1, layers: [] }, [{ name: 'RIGGING', lines: grid }]).length === 0);
}

console.log('\nUnits that cannot be right');
{
  check('a believable size is believed', doubtUnits(40000, 0.001) === null && doubtUnits(5000, 0.001) === null && doubtUnits(300, 1) === null && doubtUnits(0, 1) === null);
  check('millimetres saved as inches', doubtUnits(40000, 0.0254) === 'This drawing says it is in inches, which makes it 1,016 m across. Drawn in millimetres it would be 40 m. Check the size below.', doubtUnits(40000, 0.0254));
  check('metres saved as millimetres', doubtUnits(40, 0.001) === 'This drawing says it is in millimetres, which makes it 4 cm across. Drawn in metres it would be 40 m. Check the size below.', doubtUnits(40, 0.001));
  check('feet saved as millimetres', /Drawn in feet it would be 40 m\./.test(doubtUnits(131.2, 0.001)), doubtUnits(131.2, 0.001));
  check('nothing is offered when nothing fits', doubtUnits(5e7, 1) === 'This drawing says it is in metres, which makes it 50,000,000 m across. Check the size below.' && /^This drawing's own units make it 2\.0 m across\. Drawn in/.test(doubtUnits(200, 0.01001)), `${doubtUnits(5e7, 1)} | ${doubtUnits(200, 0.01001)}`);
  const big = hall.replace('$INSUNITS\n70\n4', '$INSUNITS\n70\n1');
  const inches = await importVenue('x.dxf', new TextEncoder().encode(big).buffer);
  check('it says so and changes nothing', big !== hall && inches.def.metresPerUnit === 0.0254 && inches.notes.length === 1 && inches.notes[0].startsWith('This drawing says it is in inches, which makes it 508 m across. Drawn in millimetres it would be 20 m.'), inches.notes.join());
  // The walls are the building: a border round the sheet does not make it a kilometre wide.
  const sheet = hall.replace('0\nENDSEC\n0\nEOF', [line('Border', -900000, 0, 900000, 0), '0\nENDSEC\n0\nEOF'].flat().join('\n'));
  const bordered = await importVenue('x.dxf', new TextEncoder().encode(sheet).buffer);
  check('measured on the walls, not the sheet round them', sheet !== hall && bordered.def.layers.length === 3 && !bordered.notes.length, JSON.stringify([bordered.def.layers.length, bordered.notes]));
}

console.log('\nLooking at it');
{
  const THREE = await import('three');
  const { dressVenue, layersIn } = await import('../src/lib/venue/look.ts');
  const { acrossInWords, lengthInWords } = await import('../src/lib/venue/tools.ts');
  const { mainWays, snapUnder } = await import('../src/lib/venue/snap.ts');
  const { objectsIn } = await import('../src/lib/venue/mvr.ts');
  const drawn = drawPlan(def, geometry.layers, 1);
  check('each layer can be taken off', layersIn(drawn).map((l) => l.name).join() === 'A-WALL,Stage');
  const solidBefore = objectsIn(drawn);
  const wall = drawn.children[0].children.find((o) => o.isMesh);
  const own = wall.material;
  const look = dressVenue(drawn);
  check('dressing it adds nothing to what is read back', objectsIn(drawn).length === solidBefore.length && sizeOf(drawn).join() === '20,4,12');
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
  camera.position.set(0, 10, 30);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  look.see(camera, new THREE.Vector3());
  const at = (x, y, z) => new THREE.Vector3(x, y, z);
  check('the wall in front is in the way and the one behind is not', !look.shown(at(0, 3, 6)) && look.shown(at(0, 3, -6)));
  check('its foot stays', look.shown(at(0, 0.1, 6)));
  look.cut({ from: 'top', at: 2 });
  check('cut away over 2 m', !look.shown(at(0, 3, -6)) && look.shown(at(0, 1, -6)));
  look.cut(null);
  // Press just beside the back left corner of the hall, at the top of its wall.
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 800 }) };
  const q = at(-10, 4, -6).project(camera);
  const hit = snapUnder({ camera, canvas, solid: () => [drawn], look }, ((q.x + 1) / 2) * 800 + 5, ((1 - q.y) / 2) * 800 + 5);
  check('a press takes the nearest corner, through the wall in the way', hit?.on === 'corner' && hit.at.distanceTo(at(-10, 4, -6)) < 1e-3, JSON.stringify(hit));
  // A room as a phone scans it: walls with some thickness, standing at whatever angle the phone began at.
  const turned = (x, y, z) => at(x, y, z).applyAxisAngle(at(0, 1, 0), 0.4);
  const room = new THREE.Group();
  for (const [w, d, x, z] of [[6, 0.1, 0, -2], [0.1, 4, -3, 0], [0.1, 4, 3, 0]]) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, d).toNonIndexed(), new THREE.MeshBasicMaterial());
    part.position.set(x, 1.2, z);
    room.add(part);
  }
  room.rotation.y = 0.4;
  camera.position.copy(turned(0, 5, 9));
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld(true);
  const ways = mainWays(room);
  check('its own directions are found from how its walls run', Math.abs(Math.abs(ways[0].dot(turned(1, 0, 0))) - 1) < 1e-6 || Math.abs(Math.abs(ways[0].dot(turned(0, 0, 1))) - 1) < 1e-6, JSON.stringify(ways));
  const near = (p, dx, dy, from) => {
    const s = p.clone().project(camera);
    return snapUnder({ camera, canvas, solid: () => [room], look: null }, ((s.x + 1) / 2) * 800 + dx, ((1 - s.y) / 2) * 800 + dy, 16, from, ways);
  };
  const top = turned(-3.05, 2.4, 2);
  const outside = near(top, -10, 3);
  check('a press beside a corner, on nothing, still takes it', outside?.on === 'corner' && outside.at.distanceTo(top) < 1e-3, JSON.stringify(outside));
  const behind = near(turned(-3.05, 0, -2.05), 0, 0);
  check('a corner behind a wall is not taken', !behind || behind.on !== 'corner' || behind.at.distanceTo(turned(-3.05, 0, -2.05)) > 0.05, JSON.stringify(behind));
  const lip = near(turned(1, 2.4, -1.95), 2, 6);
  check('between corners it takes the edge', lip?.on === 'edge' && Math.abs(lip.at.y - 2.4) < 1e-3, JSON.stringify(lip));
  const start = turned(-2.95, 0, 0.5);
  const over = near(turned(2.95, 0, 0.5), 3, 4, start);
  check('from one wall to the other it is held square to them', over?.on === 'straight' && over.at.distanceTo(turned(2.95, 0, 0.5)) < 0.01, JSON.stringify(over));
  const up = near(turned(0, 1.4, -1.95), 5, 0, turned(0, 0.3, -1.95));
  check('and straight up a wall', up?.on === 'straight' && Math.abs(up.at.clone().sub(turned(0, 0, -1.95)).setY(0).length()) < 0.01, JSON.stringify(up));
  check('a length across says both ways', ['4.00 m by 3.00 m, square to the walls', '3.00 m by 4.00 m, square to the walls'].includes(acrossInWords(turned(0, 0, 0), turned(4, 0, 3), ways)) && acrossInWords(turned(0, 0, 0), turned(4, 0, 0), ways) === '');
  check('a length says how far along and up it goes', lengthInWords(at(0, 0, 0), at(3, 4, 0)) === '5.00 m (3.00 m along, 4.00 m up)' && lengthInWords(at(0, 0, 0), at(3, 0, 4)) === '5.00 m');
  look.dispose();
  check('and it comes off again', wall.material === own && !wall.children.length);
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
  check('comes back from a venue file byte for byte', Buffer.from(back.geometry.glb).equals(Buffer.from(model.geometry.glb)));
  await throws('something else named .glb', () => importVenue('x.glb', new ArrayBuffer(40)), /GLB/);
}

console.log('\nA phone scan');
{
  const THREE = await import('three');
  /** A GLB of triangles, as a scanning app writes one: listed corners, a photograph, and a second node moved and mirrored. */
  const glbOf = (positions, uv, indices, more = {}) => {
    const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const parts = [bytes(positions), bytes(uv), bytes(indices)];
    let at = 0;
    const views = parts.map((p) => ({ buffer: 0, byteOffset: (at += p.length) - p.length, byteLength: p.length }));
    const body = new Uint8Array(at);
    parts.forEach((p, i) => body.set(p, views[i].byteOffset));
    const json = new TextEncoder().encode(JSON.stringify({
      asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
      materials: [{ name: 'Photo', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{}],
      accessors: [{ bufferView: 0, componentType: 5126, count: positions.length / 3, type: 'VEC3', min: [-99, -99, -99], max: [99, 99, 99] }, { bufferView: 1, componentType: 5126, count: uv.length / 2, type: 'VEC2' }, { bufferView: 2, componentType: 5125, count: indices.length, type: 'SCALAR' }],
      bufferViews: views, buffers: [{ byteLength: at }], ...more,
    }));
    const pad = Math.ceil(json.length / 4) * 4;
    const out = new Uint8Array(28 + pad + at).fill(32);
    const v = new DataView(out.buffer);
    [0x46546c67, 2, out.length, pad, 0x4e4f534a].forEach((n, i) => v.setUint32(i * 4, n, true));
    out.set(json, 20);
    v.setUint32(20 + pad, at, true);
    v.setUint32(24 + pad, 0x004e4942, true);
    out.set(body, 28 + pad);
    return out.buffer;
  };
  /** A room of finely cut, slightly rough faces, turned as a phone would have it. Each face is its own piece of the photograph. */
  const room = (w, h, d, step, turn) => {
    const [p, t, ix] = [[], [], []];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    let seed = 1;
    const rough = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;
    const faces = [[w, d, (u, v) => [u, rough(), v]], [w, h, (u, v) => [u, v, rough()]], [w, h, (u, v) => [u, v, d + rough()]], [d, h, (u, v) => [rough(), v, u]], [d, h, (u, v) => [w + rough(), v, u]]];
    faces.forEach(([a, b, at], f) => {
      const [m, n] = [Math.round(a / step), Math.round(b / step)];
      const first = p.length / 3;
      for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
        const [x, y, z] = at((i / m) * a, (j / n) * b);
        p.push(x * c + z * s + 3, y - 1, z * c - x * s + 5);
        t.push((f + (i / m) * 0.9) / 5, j / n);
      }
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
        const o = first + i * (n + 1) + j;
        ix.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
      }
    });
    return [new Float32Array(p), new Float32Array(t), new Uint32Array(ix)];
  };
  const scan = glbOf(...room(20, 5, 12, 0.05, 0.6));
  const MOST = 1_000_000;
  /** Without its photograph, which only a browser can open. */
  const bare = (glb) => {
    const [out, named] = [Buffer.from(glb.slice(0)), '"baseColorTexture":{"index":0}'];
    const at = out.indexOf(named);
    if (at > 0) out.fill(' ', at, at + named.length);
    return out.buffer;
  };
  const sizes = async (v) => sizeOf(drawModel(v.def, await readModel(bare(v.geometry.glb)), 1));

  const whole = await importVenue('Hall.glb', scan);
  const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) <= e);
  check('one small enough is only turned square', near(await sizes(whole), [20, 5, 12], 0.05) && !whole.notes.length && Math.abs(whole.geometry.glb.byteLength - scan.byteLength) < 1000, (await sizes(whole)).join());

  const small = await importVenue('Hall.glb', scan, MOST);
  const { glb } = small.geometry;
  check(`a large one is made to fit (${Math.round(scan.byteLength / 1024)} KB to ${Math.round(glb.byteLength / 1024)} KB)`, glb.byteLength <= MOST && glb.byteLength > MOST / 3);
  check('and keeps its real size, square', near(await sizes(small), await sizes(whole), 0.002), (await sizes(small)).join());
  check('and says so', small.notes.length === 1 && /details smaller than about \d+ cm/.test(small.notes[0]), small.notes.join());
  check('the same scan is the same venue at either size', small.def.id === whole.def.id);

  // Every corner still looks at its own part of the photograph: none is averaged across two pieces.
  const root = await readModel(glb);
  const mesh = [];
  root.traverse((o) => o.isMesh && mesh.push(o));
  const { uv, position } = mesh[0].geometry.attributes;
  let astray = 0;
  for (let i = 0; i < uv.count; i++) if ((uv.getX(i) * 5) % 1 > 0.901) astray++;
  check('no corner is between two pieces of the photograph', mesh.length === 1 && uv.count === position.count && !astray, astray);
  // The faces look the same way as they did.
  const facing = (g) => {
    const n = new THREE.Vector3();
    const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
    let up = 0;
    for (let i = 0; i < g.index.count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(g.attributes.position, g.index.getX(i + k)));
      if (Math.max(a.y, b.y, c.y) < -0.9) up += n.crossVectors(b.clone().sub(a), c.clone().sub(a)).y / 2;
    }
    return up;
  };
  const before = [];
  (await readModel(bare(scan))).traverse((o) => o.isMesh && before.push(o));
  check('the floor is all there, the same way up', Math.abs(facing(mesh[0].geometry) - facing(before[0].geometry)) < 6 && Math.abs(facing(before[0].geometry)) > 200, `${facing(mesh[0].geometry)} ${facing(before[0].geometry)}`);

  const moved = { nodes: [{ children: [1], translation: [100, 0, 0] }, { mesh: 0, scale: [-2, 1, 1] }] };
  const placed = await importVenue('Hall.glb', glbOf(...room(20, 5, 12, 0.05, 0), moved), MOST);
  check('its parts are moved, sized and mirrored first', near(await sizes(placed), [40, 5, 12], 0.25), (await sizes(placed)).join());
  const back = await importVenue('Hall.venue.json', new TextEncoder().encode(JSON.stringify(packVenue({ ...whole.def, name: 'Kept' }, whole.geometry))).buffer, MOST);
  check('a venue file too large for the app is made to fit too', back.def.name === 'Kept' && back.geometry.glb.byteLength <= MOST && back.notes.length === 1);

  // Kept as the GLB it is, with its settings inside.
  const file = packModel({ ...whole.def, name: 'Kept', metresPerUnit: 0.5 }, whole.geometry.glb);
  const read = readVenue(file);
  check('a model is kept as a GLB with its settings in it', read.def.name === 'Kept' && read.def.id === whole.def.id && read.def.metresPerUnit === 0.5 && file.byteLength < whole.geometry.glb.byteLength + 1000);
  check('which draws as it did', near(await sizes(read), [10, 2.5, 6], 0.03), (await sizes(read)).join());
  const again = await importVenue('Another name.glb', file);
  check('and comes back in as the same venue, by either name', again.def.id === whole.def.id && again.def.name === 'Kept' && (await importVenue('library.venue.json', file)).def.name === 'Kept');
  check('while a model on its own is only a model', readVenue(scan) === null);
  await throws('and a newer one says so', async () => readVenue(Buffer.from(Buffer.from(file).toString('latin1').replace('"version":1,"venue"', '"version":9,"venue"'), 'latin1').buffer.slice(0)), /newer version|not a venue/);

  const square = glbOf(...room(4, 3, 4, 0.5, 0));
  check('one already square comes in byte for byte', Buffer.from((await importVenue('x.glb', square)).geometry.glb).equals(Buffer.from(square)));
  const round = [[], [], []];
  for (let i = 0; i < 64; i++) {
    const at = (k) => [Math.cos(((i + k) / 64) * 2 * Math.PI + 0.3) * 10, Math.sin(((i + k) / 64) * 2 * Math.PI + 0.3) * 10];
    const [[ax, az], [bx, bz]] = [at(0), at(1)];
    round[2].push(...[0, 1, 2, 1, 3, 2].map((k) => k + i * 4));
    round[0].push(ax, 0, az, bx, 0, bz, ax, 5, az, bx, 5, bz);
    round[1].push(0, 0, 1, 0, 0, 1, 1, 1);
  }
  const drum = glbOf(new Float32Array(round[0]), new Float32Array(round[1]), new Uint32Array(round[2]));
  check('a round hall, with no direction of its own, is not turned', Buffer.from((await importVenue('x.glb', drum)).geometry.glb).equals(Buffer.from(drum)));
  const packed = glbOf(...room(20, 5, 12, 0.05, 0.6), { extensionsUsed: ['KHR_draco_mesh_compression'], extensionsRequired: ['KHR_draco_mesh_compression'] });
  check('a compressed one is left for the drawing to say about', (await importVenue('x.glb', packed, MOST)).geometry.glb.byteLength === packed.byteLength);
  await throws('what other apps save says to ask for a GLB', () => importVenue('Hall.usdz', new ArrayBuffer(8)), /\.usdz.*GLB/);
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
  check('each platform is its own object, the walls another, their floor a fourth, and the lines stay behind', objects.length === 4, objects.length);
  check('each goes by its layer in the drawing, and says what it is', objects.map((o) => `${o.name}:${o.set}`).join() === 'Floor:Floor,DECK 1:Stage,DECK 2:Stage,WALL:Walls', objects.map((o) => `${o.name}:${o.set}`).join());
  const box = (o) => new THREE.Box3().setFromArray(o.positions);
  const decks = objects.filter((o) => o.name.startsWith('DECK')).map(box);
  check('where they stand, not where they were drawn', close(decks[0].min.x, 100) && close(decks[0].max.x, 104) && close(decks[1].min.x, 110) && close(decks[0].min.y, -1) && close(decks[0].max.y, 0.2) && close(decks[0].max.z, 0) && close(decks[0].min.z, -4));
  const facing = (o) => {
    let v = 0;
    const at = (i) => new THREE.Vector3().fromArray(o.positions, o.indices[i] * 3);
    for (let i = 0; i < o.indices.length; i += 3) v += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
    return v;
  };
  const upward = (o) => {
    const at = (i) => new THREE.Vector3().fromArray(o.positions, o.indices[i] * 3);
    let up = 0;
    for (let i = 0; i < o.indices.length; i += 3) up += at(i + 1).sub(at(i)).cross(at(i + 2).sub(at(i))).y / 2;
    return up;
  };
  const floor = objects[0];
  check('the floor is the room the walls close, on the ground and facing up', close(box(floor).min.x, 95) && close(box(floor).max.x, 115) && close(box(floor).min.y, -1) && close(box(floor).max.y, -1) && close(box(floor).min.z, -20) && close(upward(floor), 400), JSON.stringify([box(floor), upward(floor)]));
  drawn.scale.x = -1;
  const mirrored = objectsIn(drawn).filter((o) => o.name.startsWith('DECK'));
  check('faces point outward, mirrored or not', close(facing(objects.find((o) => o.name === 'DECK 1')), 19.2, 0.01) && close(facing(mirrored[0]), 19.2, 0.01) && close(upward(objectsIn(drawn)[0]), 400), facing(mirrored[0]));
  const bytes = mvrOf(planDef.name, planDef.id, objects);
  const text = new TextDecoder().decode(bytes);
  check('names are safe in the scene', text.includes('name="Hall &#38; &#60;Bar&#62;"'));
  const ids = [...text.matchAll(/uuid="([^"]+)"/g)].map((m) => m[1]);
  check('every object and class has its own id', new Set(ids).size === 8 && ids.every((i) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/.test(i)), ids.length);
  const classId = (name) => new RegExp(`<Class name="${name}" uuid="([^"]+)"/>`).exec(text)?.[1];
  check('classes come before the layers, one for each kind', text.indexOf('<AUXData>') > 0 && text.indexOf('<AUXData>') < text.indexOf('<Layers>') && [...text.matchAll(/<Class name="([^"]+)"/g)].map((m) => m[1]).join() === 'Floor,Stage,Walls');
  check('and each object says which is its own', new RegExp(`<SceneObject name="WALL" uuid="[^"]+">\\s*<Matrix>[^<]+</Matrix>\\s*<Classing>${classId('Walls')}</Classing>\\s*<Geometries>`).test(text) && text.split(`<Classing>${classId('Stage')}</Classing>`).length === 3);
  const start = bytes.length - 22;
  check('the zip counts five files', new DataView(bytes.buffer).getUint16(start + 10, true) === 5);

  // The floor, from the best the drawing has.
  const use = (name, use, height = 4) => ({ name, use, height });
  const floorsOf = (settings, lines) => objectsIn(drawPlan({ ...planDef, layers: settings }, lines, 1)).filter((o) => o.set === 'Floor');
  const loose = (x, y, w, h) => [[x, y, x + w, y], [x + w, y, x + w, y + h], [x, y + h, x, y]].map((points) => ({ closed: false, points }));
  const open = floorsOf([use('WALL', 'walls')], [{ name: 'WALL', lines: loose(0, 0, 30, 20) }]);
  check('walls that close no room get a floor to their outer size, named as the guess it is', open.length === 1 && open[0].name === "Floor (to the walls' outer size)" && close(upward(open[0]), 600), open.map((o) => o.name).join());
  const drawnFloor = floorsOf([use('WALL', 'walls'), use('A-FLOR', 'lines')], [{ name: 'WALL', lines: loose(0, 0, 30, 20) }, { name: 'A-FLOR', lines: [{ closed: true, points: [0, 0, 30, 0, 30, 10, 15, 10, 15, 20, 0, 20] }, square(1, 1)] }]);
  check('a floor that was drawn is the floor, whatever its shape, and a tile of it is not', drawnFloor.length === 1 && drawnFloor[0].name === 'Floor' && close(upward(drawnFloor[0]), 450), JSON.stringify(drawnFloor.map((o) => [o.name, upward(o)])));
  const twoFaces = floorsOf([use('WALL', 'walls')], [{ name: 'WALL', lines: [square(0, 20), { closed: true, points: [0.3, 0.3, 19.7, 0.3, 19.7, 19.7, 0.3, 19.7] }, square(30, 10)] }]);
  check('two rooms are two floors, and a wall drawn as its two faces is one', twoFaces.map((o) => `${o.name}:${Math.round(upward(o))}`).join() === 'Floor 1:400,Floor 2:100', twoFaces.map((o) => `${o.name}:${Math.round(upward(o))}`).join());
  check('no walls, no floor', !floorsOf([use('DECK', 'platform', 1)], [{ name: 'DECK', lines: [square(0, 4)] }]).length && objectsIn(drawPlan({ ...planDef, layers: [use('DECK', 'platform', 1)] }, [{ name: 'DECK', lines: [square(0, 4)] }], 1))[0].name === 'DECK');

  // A job laid out in it: what MVR has a word for goes in under that word.
  const { drawLaidOut } = await import('../src/lib/venue/layout.ts');
  const put = { up: 0, turn: 0, cols: null, rows: null, x: 0, z: 0, w: 2, h: 0.5, d: 0.5 };
  const rig = new THREE.Group();
  rig.add(drawLaidOut({ ...put, kind: 'truss', name: 'Front truss', hung: true, w: 8 }), drawLaidOut({ ...put, kind: 'projector', name: 'Centre <PJ>', hung: false }), drawLaidOut({ ...put, kind: 'speaker', name: 'PA left', hung: true, h: 2 }));
  // A screen's face is painted on a canvas, which this has none of, so its box stands in for it.
  const wall = new THREE.Group();
  Object.assign(wall, { name: 'LED wall' }).userData = { venueKit: 'Screens', venueKind: 'screen' };
  wall.add(new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.1)), new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.02)));
  rig.add(wall);
  // Gathered one root at a time, as an app with the room and the job's things apart does.
  const kit = rig.children.flatMap(objectsIn);
  const said = new TextDecoder().decode(mvrOf('Rig', planDef.id, kit));
  const node = (tag, name) => new RegExp(`<${tag} name="${name}" uuid="[^"]+">([^]*?)</${tag}>`).exec(said)?.[1] ?? '';
  check('truss, a screen and a projector go in as the kinds MVR has for them, in the order its schema asks', /^\s*<Matrix>[^<]+<\/Matrix>\s*<Classing>[^<]+<\/Classing>\s*<Geometries>.+<\/Geometries>\s*<FixtureID><\/FixtureID>\s*$/.test(node('Truss', 'Front truss')) && /<\/Geometries>\s*<Projections\/>\s*<FixtureID><\/FixtureID>\s*$/.test(node('Projector', 'Centre &#60;PJ&#62;')) && node('VideoScreen', 'LED wall').includes('<FixtureID>'), said);
  check('a thing drawn as several shapes is one thing', kit.filter((o) => o.name === 'PA left').length === 2 && node('SceneObject', 'PA left').split('<Geometry3D').length === 3 && !node('SceneObject', 'PA left').includes('FixtureID') && node('VideoScreen', 'LED wall').split('<Geometry3D').length === 3 && [...said.matchAll(/<Class name="([^"]+)"/g)].map((m) => m[1]).join() === 'Truss,Projectors,Sound,Screens', said);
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

{
  const { drawLaidOut } = await import('../src/lib/venue/layout.ts');
  const { objectsIn } = await import('../src/lib/venue/mvr.ts');
  const { default: THREE } = await import('three').then((m) => ({ default: m }));
  const at = { up: 0, turn: 90, hung: false, cols: null, rows: null, h: 0.9 };
  const seats = objectsIn(drawLaidOut({ ...at, kind: 'seats', name: 'Block A', x: 10, z: 5, w: 5.5, d: 3.6 }));
  check('a block of seats is one object, with every chair in it', seats.length === 1 && seats[0].name === 'Block A' && seats[0].indices.length % (10 * 4) === 0 && Math.max(...seats[0].indices) === seats[0].positions.length / 3 - 1, `${seats.length}`);
  // Rising towards the back: four rows, the back one a metre and a half over the front, on the steps that carry them.
  const raked = drawLaidOut({ ...at, turn: 0, kind: 'seats', name: 'Block B', x: 0, z: 0, w: 5.5, d: 3.6, rise: 1.5 });
  const [chairs, steps] = raked.children.filter((o) => o.isMesh);
  const rowUp = (n) => { const m = new THREE.Matrix4(); chairs.getMatrixAt(n * 10, m); return Math.round(m.elements[13] * 1000) / 1000; };
  const under = new THREE.Box3().setFromObject(steps);
  check('seats that rise towards the back step up row by row', [0, 1, 2, 3].map(rowUp).join() === '0,0.5,1,1.5' && Math.abs(under.max.y - 1.5) < 1e-6 && Math.abs(under.min.z + 0.9) < 1e-6 && Math.abs(under.max.z - 1.8) < 1e-6 && Math.abs(under.min.y) < 1e-6, `${[0, 1, 2, 3].map(rowUp)} ${JSON.stringify(under)}`);
  check('and are still one thing', objectsIn(raked).length === 2 && objectsIn(raked).every((o) => o.name === 'Block B') && objectsIn(drawLaidOut({ ...at, kind: 'seats', name: 'One row', x: 0, z: 0, w: 5.5, d: 1, rise: 2 })).length === 1);
  const crowd = new THREE.Box3().setFromObject(drawLaidOut({ ...at, turn: 0, kind: 'seats', name: 'Arena', x: 0, z: 0, w: 60, d: 60, rise: 6 }));
  check('too many to draw each, the block slopes instead', Math.abs(crowd.max.y - 6.45) < 1e-6 && Math.abs(crowd.min.y) < 1e-6 && Math.abs(new THREE.Box3().setFromObject(drawLaidOut({ ...at, turn: 0, kind: 'seats', name: 'Arena', x: 0, z: 0, w: 60, d: 60 })).max.y - 0.45) < 1e-6, JSON.stringify(crowd));
  const deck = new THREE.Box3().setFromObject(drawLaidOut({ ...at, kind: 'deck', name: 'Stage', x: 2, z: -6, w: 8, d: 4, h: 1 }));
  check('a thing stands where it was put, turned, and at its real size', [deck.min, deck.max].map((v) => v.toArray().map((n) => Math.round(n * 100) / 100).join()).join(' ') === '0,0,-10 4,1,-2', JSON.stringify(deck));

  // A line array: its cabinets where they are, each at its own angle.
  const box = (o) => { const b = new THREE.Box3().setFromObject(o); return [b.min, b.max].map((v) => v.toArray().map((n) => Math.round(n * 1000) / 1000).join()).join(' '); };
  const pa = { kind: 'speaker', name: 'PA left', x: 0, z: 0, up: 5, turn: 0, w: 1.1, h: 0.72, d: 0.57, cols: null, rows: null };
  const two = [{ out: 0.285, up: 0.54, tilt: 0, w: 1.1, h: 0.36, d: 0.57, back: 0.29 }, { out: 0.285, up: 0.18, tilt: 0, w: 1.1, h: 0.36, d: 0.57, back: 0.29 }];
  const stood = drawLaidOut({ ...pa, hung: false, parts: two });
  check('an array stood on the ground is its cabinets and nothing over them', objectsIn(stood).length === 1 && box(stood) === '-0.55,5,-0.285 0.55,5.72,0.285', box(stood));
  const flown = drawLaidOut({ ...pa, hung: true, parts: [{ out: 0.285, up: 0.76, tilt: 0, w: 1.1, h: 0.08, d: 0.57, frame: true }, ...two] });
  const [cabinets, steel] = flown.children.filter((o) => o.isMesh);
  check('hung, its frame and a motor are over it, and it is still one thing of two shapes', objectsIn(flown).filter((o) => o.name === 'PA left').length === 2 && box(cabinets) === '-0.55,5,-0.285 0.55,5.72,0.285' && new THREE.Box3().setFromObject(steel).min.y > 5.71 && new THREE.Box3().setFromObject(steel).max.y > 6.5, `${box(cabinets)} / ${box(steel)}`);
  // Nose down by a right angle, its front is underneath and the rest of it over that.
  const down = drawLaidOut({ ...pa, up: 0, hung: false, parts: [{ out: 0, up: 0, tilt: 90, w: 1, h: 0.4, d: 0.5 }] });
  check('a cabinet turns about the middle of its front, nose down', box(down) === '-0.5,0,-0.2 0.5,0.5,0.2', box(down));
  const wedge = drawLaidOut({ ...pa, up: 0, hung: false, parts: [{ out: 0.25, up: 0.2, tilt: 0, w: 1, h: 0.4, d: 0.5, back: 0.2 }] }).children.find((o) => o.isMesh).geometry.getAttribute('position');
  const backs = Array.from({ length: wedge.count }, (_, k) => [wedge.getY(k), wedge.getZ(k)]).filter(([, z]) => z < -0.2).map(([y]) => y);
  check('and is shorter at its back, as one cut to curve is', Math.abs(Math.min(...backs) - 0.1) < 1e-6 && Math.abs(Math.max(...backs) - 0.3) < 1e-6, JSON.stringify([Math.min(...backs), Math.max(...backs)]));
  check('a speaker with no cabinets said is the plain stack it was', objectsIn(drawLaidOut({ ...pa, hung: false, parts: [] })).length === 1 && box(drawLaidOut({ ...pa, hung: false })) === '-0.55,5.01,-0.285 0.55,5.71,0.285', box(drawLaidOut({ ...pa, hung: false })));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
