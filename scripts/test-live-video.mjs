/** Live video: which part of the picture each screen shows. */
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);
const { mapInPicture, mapUvs, sharpness, isFeed, whyNot } = await import('../src/lib/liveVideo.ts');

let passed = 0;
let failed = 0;
const check = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++;
  else failed++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${ok ? '' : ` got ${JSON.stringify(got)}`}`);
};
const box = (x, y, width, height) => ({ x, y, width, height });
const hd = { width: 1920, height: 1080 };
const none = box(0, 0, 1, 1);

console.log('\nWhere the map is in the picture');
check('the same size is the whole picture', mapInPicture('fit', hd, hd, none), box(0, 0, 1920, 1080));
check('a wide map is letterboxed', mapInPicture('fit', hd, { width: 3840, height: 1080 }, none), box(0, 270, 1920, 540));
check('a tall map is pillarboxed', mapInPicture('fit', hd, { width: 1080, height: 1080 }, none), box(420, 0, 1080, 1080));
check('stretched takes all of it', mapInPicture('stretch', hd, { width: 3840, height: 1080 }, none), box(0, 0, 1920, 1080));
check('pixel for pixel keeps its size', mapInPicture('corner', hd, { width: 800, height: 600 }, none), box(0, 0, 800, 600));
check('by hand is as given', mapInPicture('custom', hd, hd, box(5, 6, 7, 8)), box(5, 6, 7, 8));
check('sharpness is per map pixel', sharpness(box(0, 270, 1920, 540), { width: 3840, height: 1080 }), [0.5, 0.5]);

console.log('\nWhich part each screen shows');
// Its corners, bottom left then top right, on a 1000 × 500 map.
const at = (rect) => [...mapUvs([0, 0, 1, 1], rect, { width: 1000, height: 500 })];
check('the whole map', at(box(0, 0, 1000, 500)), [0, 0, 1, 1]);
check('a screen in the top right quarter', at(box(500, 0, 500, 250)), [0.5, 0.5, 1, 1]);
check('a screen half off the map reads past its edge', at(box(-500, 0, 1000, 500)), [-0.5, 0, 0.5, 1]);

console.log('\nChoosing an input');
check('feeds are told from webcams', ['NDI Webcam Video 1', 'NDI Virtual Camera', 'OBS Virtual Camera', 'Cam Link 4K', 'FaceTime HD Camera', 'Logitech BRIO'].map(isFeed), [true, true, true, true, false, false]);
check('a refusal says where to allow it', /address bar/.test(whyNot(new DOMException('', 'NotAllowedError'), 'input')), true);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
