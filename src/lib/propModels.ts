import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StageProp } from './stageProps';

/**
 * The shapes the 3D view draws for stage props.
 *
 * Every model stands on y = 0, is centred in plan and faces +z, the audience.
 * Each stays inside the prop's width, height and depth as near as its kind
 * allows, so what is drawn is the size that was typed.
 */

const COLOURS = {
  skin: '#b98a6c',
  cloth: '#5d6470',
  legs: '#3b4049',
  black: '#1d1f23',
  dark: '#2b2e34',
  mid: '#585d66',
  steel: '#a4a7ad',
  deck: '#34373d',
  wood: '#8c5a34',
  shell: '#7a2f36',
  head: '#d8d6d0',
  brass: '#b8963f',
  keys: '#e6e6e2',
  lit: '#5aa9e6',
} as const;
type Colour = keyof typeof COLOURS;

/** Geometry gathered by colour, so a prop is a handful of draw calls however much detail it has. */
class Parts {
  private byColour = new Map<Colour, THREE.BufferGeometry[]>();

  add(colour: Colour, geometry: THREE.BufferGeometry) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    this.byColour.set(colour, [...(this.byColour.get(colour) ?? []), flat]);
  }

  /** `y` is the middle of the box. */
  box(colour: Colour, w: number, h: number, d: number, x = 0, y = 0, z = 0, tilt = 0) {
    this.add(colour, new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z));
  }

  /** An upright cylinder; `y` is its middle. */
  can(colour: Colour, r: number, h: number, x: number, y: number, z: number, tiltX = 0) {
    this.add(colour, new THREE.CylinderGeometry(r, r, h, 24).rotateX(tiltX).translate(x, y, z));
  }

  ball(colour: Colour, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
    this.add(colour, new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z));
  }

  /** A round bar between two points, with rounded ends when it is a limb. */
  bar(colour: Colour, a: number[], b: number[], r: number, rounded = false) {
    const from = new THREE.Vector3(...(a as [number, number, number]));
    const to = new THREE.Vector3(...(b as [number, number, number]));
    const along = to.clone().sub(from);
    const length = along.length();
    if (length < 1e-4) return;
    const g = rounded ? new THREE.CapsuleGeometry(r, length, 4, 10) : new THREE.CylinderGeometry(r, r, length, 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
    const mid = from.add(to).multiplyScalar(0.5);
    this.add(colour, g.translate(mid.x, mid.y, mid.z));
  }

  group(): THREE.Group {
    const group = new THREE.Group();
    for (const [colour, geometries] of this.byColour) {
      const merged = mergeGeometries(geometries);
      for (const g of geometries) g.dispose();
      const metal = colour === 'steel' || colour === 'brass';
      group.add(
        new THREE.Mesh(
          merged,
          new THREE.MeshStandardMaterial({
            color: COLOURS[colour],
            roughness: metal ? 0.4 : 0.8,
            metalness: metal ? 0.5 : 0,
            ...(colour === 'lit' ? { emissive: COLOURS.lit, emissiveIntensity: 0.6 } : {}),
          })
        )
      );
    }
    return group;
  }
}

/** Hands as [across, up, forward], in body heights; left is the audience's right. */
type Hands = { right: number[]; left: number[] };

const AT_SIDES: Hands = { right: [-0.135, 0.45, 0.02], left: [0.135, 0.45, 0.02] };
const ON_DECKS: Hands = { right: [-0.13, 0.6, 0.22], left: [0.13, 0.6, 0.22] };
const ON_GUITAR: Hands = { right: [-0.06, 0.55, 0.12], left: [0.25, 0.68, 0.13] };

function person(p: Parts, H: number, hands: Hands) {
  const at = (x: number, y: number, z: number) => [x * H, y * H, z * H];
  for (const side of [-1, 1]) {
    p.bar('legs', at(side * 0.045, 0.48, 0), at(side * 0.055, 0.27, 0.01), 0.036 * H, true);
    p.bar('legs', at(side * 0.055, 0.27, 0.01), at(side * 0.06, 0.06, 0), 0.028 * H, true);
    p.box('black', 0.05 * H, 0.032 * H, 0.14 * H, side * 0.06 * H, 0.016 * H, 0.03 * H);
  }
  p.ball('legs', 0.08 * H, 0, 0.49 * H, 0, 1, 0.75, 0.7);
  p.add('cloth', new THREE.CylinderGeometry(0.095 * H, 0.072 * H, 0.27 * H, 20).scale(1, 1, 0.6).translate(0, 0.655 * H, 0));
  p.ball('cloth', 0.095 * H, 0, 0.785 * H, 0, 1, 0.38, 0.6);
  p.bar('skin', at(0, 0.8, 0), at(0, 0.87, 0.005), 0.026 * H);
  // The crown lands on the height typed.
  p.ball('skin', 0.066 * H, 0, 0.934 * H, 0.008 * H, 0.84, 1, 0.95);
  for (const [side, hand] of [[-1, hands.right], [1, hands.left]] as const) {
    const shoulder = [side * 0.105, 0.785, 0];
    const reach = Math.hypot(hand[0] - shoulder[0], hand[1] - shoulder[1], hand[2] - shoulder[2]);
    // The elbow drops out and back by whatever length the straight line leaves over.
    const slack = Math.sqrt(Math.max(0, 0.175 ** 2 - (reach / 2) ** 2));
    const elbow = [
      (shoulder[0] + hand[0]) / 2 + side * slack * 0.5,
      (shoulder[1] + hand[1]) / 2 - slack * 0.75,
      (shoulder[2] + hand[2]) / 2 - slack * 0.3,
    ];
    p.bar('cloth', at(shoulder[0], shoulder[1], shoulder[2]), at(elbow[0], elbow[1], elbow[2]), 0.023 * H, true);
    p.bar('skin', at(elbow[0], elbow[1], elbow[2]), at(hand[0], hand[1], hand[2]), 0.018 * H, true);
    p.ball('skin', 0.024 * H, hand[0] * H, hand[1] * H, hand[2] * H);
  }
}

function guitar(p: Parts, H: number) {
  const z = 0.1 * H;
  p.ball('wood', 0.105 * H, -0.05 * H, 0.54 * H, z, 1.15, 0.9, 0.22);
  p.ball('wood', 0.08 * H, 0.04 * H, 0.575 * H, z, 1, 0.9, 0.26);
  p.bar('black', [0.06 * H, 0.585 * H, z + 0.02 * H], [0.31 * H, 0.705 * H, z + 0.02 * H], 0.012 * H);
  p.box('wood', 0.055 * H, 0.03 * H, 0.012 * H, 0.33 * H, 0.715 * H, z + 0.02 * H);
}

/** Two players either side of a mixer, on a fronted table. */
function djTable(p: Parts, w: number, h: number, d: number) {
  p.box('mid', w, 0.04, d, 0, h - 0.02, 0);
  p.box('dark', w - 0.06, h - 0.04, 0.03, 0, (h - 0.04) / 2, d / 2 - 0.03);
  for (const s of [-1, 1]) p.box('dark', 0.03, h - 0.04, d - 0.06, s * (w / 2 - 0.045), (h - 0.04) / 2, 0);

  // The gear is a real size, and only shrinks on a table too small to hold it.
  const k = Math.min(1, w / 1.15, d / 0.5);
  const deck = (x: number, wide: number, high: number) =>
    p.box('black', wide * k, high * k, 0.42 * k, x * k, h + (high * k) / 2, -0.02 * k);
  deck(0, 0.33, 0.11);
  for (const s of [-1, 1]) {
    deck(s * 0.36, 0.32, 0.12);
    const top = h + 0.12 * k;
    p.can('steel', 0.103 * k, 0.018 * k, s * 0.36 * k, top + 0.009 * k, -0.06 * k);
    p.can('black', 0.055 * k, 0.022 * k, s * 0.36 * k, top + 0.011 * k, -0.06 * k);
    // Players' screens lean toward whoever is behind the table.
    p.box('lit', 0.2 * k, 0.01 * k, 0.1 * k, s * 0.36 * k, top + 0.022 * k, 0.12 * k, -0.35);
  }
  for (let col = 0; col < 4; col++) {
    const x = (-0.105 + col * 0.07) * k;
    for (let row = 0; row < 3; row++) p.can('mid', 0.012 * k, 0.02 * k, x, h + 0.12 * k, (0.12 - row * 0.05) * k);
    p.box('steel', 0.022 * k, 0.014 * k, 0.012 * k, x, h + 0.117 * k, -0.11 * k);
  }
}

/** Drawn to a 1.8 × 1.3 × 1.5 m kit and scaled to the size typed. */
function drumKit(p: Parts) {
  const drum = (r: number, depth: number, x: number, y: number, z: number, tilt = 0) => {
    p.can('shell', r, depth, x, y, z, tilt);
    const up = new THREE.Vector3(0, depth / 2, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt);
    for (const s of [-1, 1]) p.can('head', r * 0.96, 0.012, x + s * up.x, y + s * up.y, z + s * up.z, tilt);
  };
  const stand = (x: number, y: number, z: number) => {
    p.bar('steel', [x, 0.12, z], [x, y, z], 0.012);
    for (const a of [0.5, 2.6, 4.7]) p.bar('steel', [x, 0.2, z], [x + Math.cos(a) * 0.17, 0.01, z + Math.sin(a) * 0.17], 0.009);
  };
  const cymbal = (r: number, x: number, y: number, z: number, tilt = -0.15) => {
    stand(x, y, z);
    p.add('brass', new THREE.CylinderGeometry(0.03, r, 0.025, 32).rotateX(tilt).translate(x, y, z));
  };
  drum(0.28, 0.42, 0, 0.29, 0.35, Math.PI / 2);
  drum(0.15, 0.2, -0.2, 0.78, 0.3, -0.3);
  drum(0.16, 0.22, 0.2, 0.78, 0.3, -0.3);
  drum(0.2, 0.38, 0.52, 0.42, -0.05);
  drum(0.18, 0.15, -0.38, 0.62, -0.08);
  stand(-0.38, 0.55, -0.08);
  cymbal(0.18, -0.7, 0.88, 0.02, 0);
  cymbal(0.24, -0.6, 1.24, 0.42);
  cymbal(0.26, 0.62, 1.22, 0.38);
  p.can('black', 0.17, 0.09, 0, 0.5, -0.5);
  stand(0, 0.46, -0.5);
}

function keyboard(p: Parts, w: number, h: number, d: number) {
  const thick = 0.1;
  p.box('black', w, thick, d, 0, h - thick / 2, 0);
  // Played from upstage, so the keys are on that edge.
  p.box('keys', w * 0.9, 0.02, d * 0.42, 0, h, -d * 0.24);
  const octaves = Math.max(5, Math.round((w * 0.9) / 0.033));
  for (let i = 1; i < octaves; i++) {
    // Black keys fall in twos and threes.
    if ([0, 3].includes(i % 7)) continue;
    p.box('black', 0.016, 0.018, d * 0.26, -w * 0.45 + (i * w * 0.9) / octaves, h + 0.013, -d * 0.16);
  }
  const under = h - thick;
  for (const z of [-d * 0.3, d * 0.3]) {
    for (const s of [-1, 1]) p.bar('steel', [s * w * 0.32, 0.02, z], [-s * w * 0.32, under, z], 0.014);
  }
  for (const s of [-1, 1]) p.bar('steel', [s * w * 0.32, 0.02, -d * 0.45], [s * w * 0.32, 0.02, d * 0.45], 0.016);
}

function micStand(p: Parts, w: number, h: number, d: number) {
  const foot = Math.min(w, d) / 2;
  p.can('black', foot, 0.02, 0, 0.01, 0);
  p.bar('steel', [0, 0, 0], [0, h - 0.12, 0], 0.011);
  // The mic points back upstage, at whoever is singing into it.
  p.bar('black', [0, h - 0.13, 0.03], [0, h - 0.05, -0.1], 0.015);
  p.ball('steel', 0.028, 0, h - 0.035, -0.125);
}

function wedge(p: Parts, w: number, h: number, d: number) {
  // Drawn side on, then pushed across: the grille leans back at the performer.
  const side = new THREE.Shape();
  side.moveTo(-d / 2, 0);
  side.lineTo(-d / 2, h * 0.25);
  side.lineTo(d * 0.15, h);
  side.lineTo(d / 2, h * 0.8);
  side.lineTo(d / 2, 0);
  side.closePath();
  p.add('dark', new THREE.ExtrudeGeometry(side, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0));
  const slope = Math.atan2(h * 0.75, d * 0.65);
  p.box('mid', w * 0.88, 0.012, Math.hypot(h * 0.75, d * 0.65) * 0.86, 0, h * 0.625, -d * 0.175, -slope);
}

function speakerStack(p: Parts, w: number, h: number, d: number) {
  const n = Math.max(1, Math.min(16, Math.round(h / 0.65)));
  const each = h / n;
  for (let i = 0; i < n; i++) {
    const y = (i + 0.5) * each;
    p.box('black', w, each - 0.015, d, 0, y, 0);
    p.box('mid', w * 0.9, (each - 0.015) * 0.88, 0.01, 0, y, d / 2);
    const r = Math.min(w, each) * 0.3;
    p.add('dark', new THREE.CylinderGeometry(r, r * 0.7, 0.012, 28).rotateX(Math.PI / 2).translate(0, y, d / 2 + 0.008));
  }
}

function riser(p: Parts, w: number, h: number, d: number) {
  const deck = Math.min(0.06, h / 2);
  p.box('deck', w, deck, d, 0, h - deck / 2, 0);
  p.box('black', w * 0.985, h - deck, d * 0.985, 0, (h - deck) / 2, 0);
  const trim = 0.012;
  for (const s of [-1, 1]) {
    p.box('steel', w, deck * 0.5, trim, 0, h - deck / 2, (s * d) / 2);
    p.box('steel', trim, deck * 0.5, d, (s * w) / 2, h - deck / 2, 0);
  }
}

function trussTower(p: Parts, w: number, h: number, d: number) {
  const r = Math.max(0.01, Math.min(w, d, h) * 0.08);
  const x = w / 2 - r;
  const z = d / 2 - r;
  const corners = [[-x, -z], [x, -z], [x, z], [-x, z]];
  for (const [cx, cz] of corners) p.bar('steel', [cx, 0, cz], [cx, h, cz], r);
  const bays = Math.min(60, Math.max(1, Math.round(h / 0.5)));
  for (let i = 0; i < bays; i++) {
    const [y0, y1] = [(i / bays) * h, ((i + 1) / bays) * h];
    corners.forEach(([ax, az], k) => {
      const [bx, bz] = corners[(k + 1) % 4];
      const flip = i % 2 === 1;
      p.bar('steel', [ax, flip ? y1 : y0, az], [bx, flip ? y0 : y1, bz], r * 0.5);
    });
  }
}

/** One prop, standing on y = 0 and facing the audience. */
export function propModel(prop: StageProp): THREE.Group {
  const { width: w, height: h, depth: d } = prop;
  const p = new Parts();
  switch (prop.kind) {
    case 'performer': person(p, h, AT_SIDES); break;
    case 'guitarist': person(p, h, ON_GUITAR); guitar(p, h); break;
    case 'dj': person(p, h, ON_DECKS); break;
    case 'djtable': djTable(p, w, h, d); break;
    case 'drums': drumKit(p); break;
    case 'keys': keyboard(p, w, h, d); break;
    case 'micstand': micStand(p, w, h, d); break;
    case 'wedge': wedge(p, w, h, d); break;
    case 'speaker': speakerStack(p, w, h, d); break;
    case 'riser': riser(p, w, h, d); break;
    case 'truss': trussTower(p, w, h, d); break;
    case 'box': p.box('mid', w, h, d, 0, h / 2, 0); break;
  }
  const group = p.group();
  if (prop.kind === 'drums') group.scale.set(w / 1.8, h / 1.3, d / 1.5);
  return group;
}
