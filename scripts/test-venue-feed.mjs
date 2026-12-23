/** The venue library: what counts as a link, and what is said when it does not answer. */
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);

const { readFeedLink, listFeed, fetchFeedVenue, feedLabel, saveFeed, savedFeed } = await import('../src/lib/venue/feed.ts');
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
await throws('says when it is newer', () => listFeed(LINK), /newer than this page/);
globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
await throws('says when there is no internet', () => listFeed(LINK), /could not be reached/);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
