/** The venue library: what counts as a link, and what is said when it does not answer. */
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);

const { readFeedLink, listFeed, fetchFeedVenue, feedLabel, saveFeed, savedFeed, canSaveToFeed, saveToFeed } = await import('../src/lib/venue/feed.ts');
const { packVenue } = await import('../src/lib/venue/file.ts');

let passed = 0;
let failed = 0;
const check = (label, ok, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${ok ? '' : ` ${detail}`}`);
};
const throws = async (label, fn, words) => {
  try {
    await fn();
    check(label, false, 'did not throw');
  } catch (err) {
    check(label, words.test(err.message), err.message);
  }
};

const CODE = 'AbCdEf_-0123456789AbCdEf01234567';
const LINK = `https://hire.example/venue-feed/${CODE}`;

console.log('\nThe link');
check('is tidied', readFeedLink(`  ${LINK}/?x=1#y `) === LINK);
check('may be a server on this computer', readFeedLink(`http://localhost:3000/venue-feed/${CODE}`).startsWith('http://localhost:3000/'));
for (const bad of ['', 'hello', 'javascript:alert(1)', `http://hire.example/venue-feed/${CODE}`, 'https://hire.example/', 'https://hire.example/venue-feed/short', `${LINK}/a-plan`]) {
  await throws(`refuses ${bad || 'nothing'}`, async () => readFeedLink(bad), /not a venue library link/);
}
check('says when the browser will not keep it', saveFeed(LINK) === false && savedFeed() === null);

console.log('\nReading it');
let asked;
const answers = (status, body) => {
  globalThis.fetch = async (url, init) => {
    asked = { url, init };
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
};
const list = (venues, more = {}) => ({ format: 'letissier/venue-feed', version: 1, from: 'Session Hire', venues, ...more });
const two = [{ id: 'a', venue: 'Northbank', title: 'Main hall' }, { id: 'b', venue: 'Northbank', title: 'Foyer' }, { id: 'c', venue: 'Pier', title: '3D plan' }];
answers(200, list([...two, null, { id: 7 }, { venue: 'No id' }]));
const feed = await listFeed(LINK);
check('lists the venues and leaves out what is broken', feed.from === 'Session Hire' && feed.venues.length === 3, JSON.stringify(feed));
check('sends no cookies and does not say where from', asked.init.credentials === 'omit' && asked.init.referrerPolicy === 'no-referrer');
check('names the drawing only where a place has two', feedLabel(two[0], two) === 'Northbank: Main hall' && feedLabel(two[2], two) === 'Pier');

const def = { id: 'x', name: 'Pier', kind: 'plan', fileName: 'Pier.dxf', metresPerUnit: 0.001, origin: [0, 0], zUp: false, layers: [{ name: 'WALLS', use: 'walls', height: 4 }] };
answers(200, packVenue(def, { kind: 'plan', layers: [{ name: 'WALLS', lines: [[0, 0, 1000, 0]] }] }));
const got = await fetchFeedVenue(LINK, 'a/../b');
check('brings in a venue with its settings', got.def.name === 'Pier' && got.def.layers[0].use === 'walls' && got.geometry.kind === 'plan');
check('an id cannot lead anywhere else', asked.url === `${LINK}/a%2F..%2Fb`, asked.url);

answers(404, { error: 'That link has been turned off.' });
await throws('passes on what the library says', () => listFeed(LINK), /turned off/);
answers(502, '<html>Bad gateway</html>');
await throws('copes with an answer that is not the library', () => listFeed(LINK), /answered 502/);
answers(200, '<html>');
await throws('refuses a page that is not a list', () => listFeed(LINK), /did not answer with a list/);
answers(200, list([], { version: 2 }));
await throws('says when it is newer', () => listFeed(LINK), /newer than this app/);
globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
await throws('says when there is no internet', () => listFeed(LINK), /could not be reached/);

console.log('\nWhat is marked and laid out');
const asks = [];
const screen = { kind: 'screen', name: 'Main', x: 1, z: -4, up: 1, turn: 0, w: 6, h: 3.5, d: 0.1, hung: true, weightKg: 640, cols: 12, rows: 7, note: '' };
// A line array, as a library sends one: its frame, then each cabinet by the middle of its front.
const hang = {
  kind: 'speaker', name: 'PA left', x: -6, z: -5, up: 5, turn: 0, w: 1.1, h: 0.72, d: 0.57, hung: true, weightKg: 185, cols: null, rows: null, note: '',
  parts: [{ out: 0.285, up: 0.76, tilt: 0, w: 1.1, h: 0.08, d: 0.57, frame: true }, { out: 0.285, up: 0.54, tilt: 0, w: 1.1, h: 0.36, d: 0.57, back: 0.29 }, { out: 0.285, up: 0.18, tilt: 400, w: 'wide', h: 0.36, d: 0.57, back: 2 }],
};
const stalls = { kind: 'seats', name: 'Stalls', x: 0, z: 12, up: 0, turn: 0, w: 11, h: 0.9, d: 9, hung: false, weightKg: null, cols: null, rows: null, note: '' };
globalThis.fetch = async (url) => {
  asks.push(url);
  const body = url === LINK
    ? list([{ ...two[0], jobs: [{ id: 'g', name: 'Gala', start: null }, null] }, two[2]])
    : url.includes('/layout')
      ? { format: 'letissier/venue-layout', version: 1, job: url.includes('job=g') ? { id: 'g', name: 'Gala' } : null, items: url.includes('job=g') ? [screen, { kind: 'laser', x: 'no' }, hang, { ...screen, parts: hang.parts }, { ...hang, parts: [{ frame: true }, 'nonsense'] }, { ...stalls, rise: 2.4 }, { ...stalls, rise: 900 }, { ...stalls, rise: 'steep' }, { ...screen, rise: 2 }] : [], marks: [{ kind: 'rigging', name: 'R1', at: [[2, -3]], height: 7, loadKg: null, supply: '' }], moved: false }
      : packVenue(def, { kind: 'plan', layers: [] });
  return new Response(JSON.stringify(body));
};
const jobs = await listFeed(LINK);
check('each job laid out is a choice of its own', jobs.venues.map((v) => feedLabel(v, jobs.venues)).join('; ') === 'Northbank; Northbank, laid out for Gala; Pier', jobs.venues.map((v) => feedLabel(v, jobs.venues)).join('; '));
const gala = (await fetchFeedVenue(LINK, jobs.venues[1].id)).def.layout;
check('brings the job and the marks with the building', gala.job === 'Gala' && gala.items[0].w === 6 && gala.marks[0].loadKg === null && asks.includes(`${LINK}/a`) && asks.includes(`${LINK}/a/layout?job=g`), JSON.stringify(asks));
check('a kind it does not know is still drawn', gala.items[1].kind === 'other' && gala.items[1].x === 0);
check(
  "a line array brings its cabinets, with anything that can't be drawn mended",
  gala.items[2].parts.length === 3 && gala.items[2].parts[0].frame === true && gala.items[2].parts[1].back === 0.29 && !('frame' in gala.items[2].parts[1]) && gala.items[2].parts[2].tilt === 90 && gala.items[2].parts[2].w === 1 && !('back' in gala.items[2].parts[2]),
  JSON.stringify(gala.items[2].parts)
);
check('only a speaker has cabinets, and one with none to draw is the plain stack it was', !('parts' in gala.items[3]) && !('parts' in gala.items[4]) && !('parts' in gala.items[0]), JSON.stringify(gala.items.slice(3)));
check('seats that rise towards the back say by how much, and only seats do', gala.items[5].rise === 2.4 && gala.items[6].rise === 50 && !('rise' in gala.items[7]) && !('rise' in gala.items[8]) && !('rise' in gala.items[0]), JSON.stringify(gala.items.slice(5)));
check('the building alone still brings its marks', (await fetchFeedVenue(LINK, 'a')).def.layout.items.length === 0);
asks.length = 0;
check('a link that only reads plans is asked for nothing else', !(await fetchFeedVenue(LINK, 'c')).def.layout && asks.join() === `${LINK}/c`);
check('a layout never goes into a venue file', !JSON.stringify(packVenue({ ...def, layout: gala }, { kind: 'plan', layers: [] })).includes('Gala'));

console.log('\nSaving corrections back');
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
const plan = packVenue(def, { kind: 'plan', layers: [{ name: 'WALLS', lines: [[0, 0, 1000, 0]] }] });
const open = async (canSave) => {
  answers(200, list([{ id: 'p1', venue: 'Pier', title: '3D plan', updated: 'T1' }], { canSave }));
  const { venues } = await listFeed(LINK);
  answers(200, plan);
  await fetchFeedVenue(LINK, venues[0].id, venues[0].updated);
};
saveFeed(LINK);
await open(undefined);
check('is not offered on a link that only reads', !canSaveToFeed('x'));
await open(true);
check('is offered for a venue opened from it, and no other', canSaveToFeed('x') && !canSaveToFeed('y') && !canSaveToFeed('constructor'));
answers(200, { updated: 'T2' });
await saveToFeed({ ...def, metresPerUnit: 0.01 });
const sentBody = JSON.parse(asked.init.body);
check('sends the settings to that plan, with when it was opened', asked.url === `${LINK}/p1` && asked.init.method === 'POST' && sentBody.updated === 'T1' && sentBody.venue.metresPerUnit === 0.01);
check('never sends its name, file or drawing', Object.keys(sentBody.venue).sort().join() === 'id,layers,metresPerUnit,origin,zUp' && Object.keys(sentBody).length === 2, asked.init.body);
check('sends no cookies then either', asked.init.credentials === 'omit');
await saveToFeed(def);
check('a second save goes on from the first', JSON.parse(asked.init.body).updated === 'T2');
answers(409, { error: 'Someone has changed this plan since.' });
await throws('passes on that someone else changed it', () => saveToFeed(def), /Someone has changed/);
answers(200, '<html>');
await throws('does not claim a save it was not told of', () => saveToFeed(def), /did not say/);
await throws('needs the venue to have come from there', () => saveToFeed({ ...def, id: 'y' }), /from the library first/);
await open(undefined);
check('stops when the link may no longer save', !canSaveToFeed('x'));
await open(true);
saveFeed(null);
check('stops when it is disconnected', !canSaveToFeed('x'));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
