/**
 * What stands on the stage besides the screens: people, decks, risers, gear.
 *
 * Scenery only. Nothing here reaches the pixel map, the cabling or the
 * support figures; it is there so a wall can be judged against what will be
 * in front of it. Positions are the ones screens use: metres, x from the
 * middle of the rig to the audience's right, z toward the audience.
 */
export type StagePropKind =
  | 'performer'
  | 'guitarist'
  | 'dj'
  | 'djtable'
  | 'drums'
  | 'keys'
  | 'micstand'
  | 'wedge'
  | 'speaker'
  | 'riser'
  | 'truss'
  | 'box';

export interface StageProp {
  id: string;
  kind: StagePropKind;
  x: number;
  z: number;
  /** Metres above whatever it stands on, so moving a riser carries what is on it up and down. */
  elevation: number;
  /** Degrees in plan; 0 faces the audience, positive turns toward the audience's right. */
  rotation: number;
  width: number;
  height: number;
  depth: number;
}

interface KindSpec {
  label: string;
  group: 'People' | 'Gear' | 'Staging';
  width: number;
  height: number;
  depth: number;
  /** People scale by height alone; a stretched one tells you nothing about size. */
  heightOnly?: boolean;
  /** Something else can stand on top of it. */
  platform?: boolean;
}

export const PROP_KINDS: Record<StagePropKind, KindSpec> = {
  performer: { label: 'Performer', group: 'People', width: 0.6, height: 1.75, depth: 0.35, heightOnly: true },
  guitarist: { label: 'Guitarist', group: 'People', width: 0.9, height: 1.75, depth: 0.45, heightOnly: true },
  dj: { label: 'DJ', group: 'People', width: 0.7, height: 1.75, depth: 0.85, heightOnly: true },
  djtable: { label: 'DJ table and decks', group: 'Gear', width: 2, height: 1, depth: 0.75 },
  drums: { label: 'Drum kit', group: 'Gear', width: 1.8, height: 1.3, depth: 1.5 },
  keys: { label: 'Keyboard', group: 'Gear', width: 1.3, height: 0.95, depth: 0.4 },
  micstand: { label: 'Mic stand', group: 'Gear', width: 0.35, height: 1.55, depth: 0.5 },
  wedge: { label: 'Monitor wedge', group: 'Gear', width: 0.6, height: 0.36, depth: 0.5 },
  speaker: { label: 'Speaker stack', group: 'Gear', width: 0.7, height: 2, depth: 0.7 },
  riser: { label: 'Riser', group: 'Staging', width: 2, height: 0.4, depth: 2, platform: true },
  truss: { label: 'Truss tower', group: 'Staging', width: 0.3, height: 3, depth: 0.3 },
  box: { label: 'Box', group: 'Staging', width: 1, height: 1, depth: 1, platform: true },
};

export const PROP_GROUPS = ['People', 'Gear', 'Staging'] as const;

let counter = 0;
const newId = () => `prop-${Date.now().toString(36)}-${(counter++).toString(36)}`;

const MAX_SIZE = 100;
const MAX_AWAY = 500;
/** Enough for any stage, and a stop on a file that would hang the view. */
const MAX_PROPS = 300;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** A new prop at its usual size. */
export function makeProp(kind: StagePropKind, at: Partial<StageProp> = {}): StageProp {
  const { width, height, depth } = PROP_KINDS[kind];
  return { id: newId(), kind, x: 0, z: 0, elevation: 0, rotation: 0, width, height, depth, ...at };
}

/** Is this point, on the floor, inside the prop's footprint? */
function covers(prop: StageProp, x: number, z: number): boolean {
  const a = (prop.rotation * Math.PI) / 180;
  const dx = x - prop.x;
  const dz = z - prop.z;
  const across = dx * Math.cos(a) - dz * Math.sin(a);
  const along = dx * Math.sin(a) + dz * Math.cos(a);
  return Math.abs(across) <= prop.width / 2 && Math.abs(along) <= prop.depth / 2;
}

/**
 * How high the thing under a point is: the tallest riser or box there, or
 * the floor. A platform always stands on the floor itself, so two that
 * overlap cannot hold each other up.
 */
export function standingHeight(props: StageProp[], prop: StageProp, x = prop.x, z = prop.z): number {
  if (PROP_KINDS[prop.kind].platform) return 0;
  let top = 0;
  for (const p of props) {
    if (p.id === prop.id || !PROP_KINDS[p.kind].platform || !covers(p, x, z)) continue;
    top = Math.max(top, p.elevation + p.height);
  }
  return top;
}

/** A clear spot for a new prop: the point asked for, or the next one along to the audience's right. */
export function clearSpot(props: StageProp[], width: number, x: number, z: number): { x: number; z: number } {
  let at = x;
  for (let tries = 0; tries < MAX_PROPS; tries++) {
    const hit = props.find(
      (p) => !PROP_KINDS[p.kind].platform && Math.abs(p.z - z) < 0.5 && Math.abs(p.x - at) < (p.width + width) / 2
    );
    if (!hit) break;
    at = hit.x + (hit.width + width) / 2 + 0.2;
  }
  return { x: Math.round(at * 100) / 100, z: Math.round(z * 100) / 100 };
}

/** A DJ behind their decks on a riser, which is one thing to whoever is asking for it. */
export function djSetup(x: number, z: number): StageProp[] {
  return [
    makeProp('riser', { x, z, width: 4, depth: 2, height: 0.6 }),
    makeProp('djtable', { x, z: z + 0.4 }),
    makeProp('dj', { x, z: z - 0.3 }),
  ];
}

/** "Performer", or "Performer 2" once there is more than one. */
export function propLabel(props: StageProp[], prop: StageProp): string {
  const same = props.filter((p) => p.kind === prop.kind);
  const { label } = PROP_KINDS[prop.kind];
  return same.length > 1 ? `${label} ${same.findIndex((p) => p.id === prop.id) + 1}` : label;
}

/** Keep a prop to numbers the view can draw. */
export function tidyProp(prop: StageProp): StageProp {
  const spec = PROP_KINDS[prop.kind];
  const num = (n: unknown, fallback: number, min: number, max: number) =>
    typeof n === 'number' && Number.isFinite(n) ? clamp(n, min, max) : fallback;
  return {
    id: prop.id,
    kind: prop.kind,
    x: num(prop.x, 0, -MAX_AWAY, MAX_AWAY),
    z: num(prop.z, 0, -MAX_AWAY, MAX_AWAY),
    elevation: num(prop.elevation, 0, 0, MAX_SIZE),
    rotation: num(prop.rotation, 0, -360, 360),
    width: num(prop.width, spec.width, 0.05, MAX_SIZE),
    height: num(prop.height, spec.height, 0.05, MAX_SIZE),
    depth: num(prop.depth, spec.depth, 0.05, MAX_SIZE),
  };
}

/** Props from a saved map, which may be old, hand-edited or from a newer version with kinds this one lacks. */
export function normaliseProps(value: unknown): StageProp[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: StageProp[] = [];
  for (const raw of value) {
    if (out.length >= MAX_PROPS) break;
    if (!raw || typeof raw !== 'object' || !Object.hasOwn(PROP_KINDS, (raw as StageProp).kind)) continue;
    const given = (raw as StageProp).id;
    const id = typeof given === 'string' && given && !seen.has(given) ? given : newId();
    seen.add(id);
    out.push(tidyProp({ ...(raw as StageProp), id }));
  }
  return out;
}
