/**
 * Flown screens that stand in one line, hung from one truss.
 *
 * Two screens side by side are rarely given a truss each: one length is
 * flown across both and each screen hangs off it. That changes the answer
 * the report owes. The points are spaced along the whole truss instead of
 * along each screen, a point over the gap carries nothing but truss, and the
 * one over the heavy screen carries more than an average would say — so the
 * load is worked out per point, by the length of truss and screen each one
 * picks up, and the worst one is the figure checked against the rating.
 *
 * That is a tributary split: every point takes what lies between the
 * midpoints to its neighbours. It is the usual first pass and it is not a
 * continuous-beam analysis, which is the rigger's to do; the report says so.
 *
 * Pure geometry and arithmetic, in stage metres, so it can be tested without
 * a canvas and so the report and the 3D view read the same answer.
 */
import type { Layer } from './types';
import { layerTotals } from './calc';
import { planForLayer } from './curve';
import type { WallSolid } from './stage';
import type { SupportSettings } from './support';

/** A flat screen as the grouping sees it: a line in plan, with a weight. */
export interface TrussWall {
  layerId: string;
  name: string;
  massKg: number;
  /** The ends of the face in plan, left then right as the audience sees it. */
  a: [number, number];
  b: [number, number];
  top: number;
  depthM: number;
}

export interface TrussPoint {
  x: number;
  z: number;
  loadKg: number;
}

export interface SharedTruss {
  /** Stable for a given set of screens, for keys. */
  id: string;
  walls: TrussWall[];
  lengthM: number;
  trussMassKg: number;
  screenMassKg: number;
  totalMassKg: number;
  points: TrussPoint[];
  maxPointLoadKg: number;
  /** The truss's centre line in plan, and its turn, for drawing. */
  start: [number, number];
  end: [number, number];
  angle: number;
  /** Top of the tallest screen on it: the truss flies above this. */
  top: number;
  warnings: string[];
}

/** Screens count as in line when their faces are within this of one line, metres. */
const LINE_TOLERANCE_M = 0.15;
/** And when they face the same way to within this, degrees. */
const ANGLE_TOLERANCE_DEG = 1;
const MAX_POINTS = 200;

/** The screens that can share a truss at all: flat, and with a published weight. */
export function trussWalls(layers: Layer[], solids: WallSolid[]): TrussWall[] {
  const walls: TrussWall[] = [];
  layers.forEach((layer, i) => {
    const solid = solids[i];
    const massKg = layerTotals(layer).weightKg;
    if (!solid || massKg == null || !planForLayer(layer).flat || !solid.columns.length) return;
    const first = solid.columns[0].front[0];
    const last = solid.columns[solid.columns.length - 1].front[1];
    walls.push({
      layerId: layer.id,
      name: layer.name,
      massKg,
      a: [first[0], first[2]],
      b: [last[0], last[2]],
      top: solid.bounds.max[1],
      depthM: solid.depthMm / 1000,
    });
  });
  return walls;
}

interface Placed {
  wall: TrussWall;
  /** Unit vector along the face, and the face's distance along and off it. */
  ux: number;
  uz: number;
  angleDeg: number;
  s0: number;
  s1: number;
  off: number;
}

function place(wall: TrussWall, ux: number, uz: number): Pick<Placed, 's0' | 's1' | 'off'> {
  const s0 = wall.a[0] * ux + wall.a[1] * uz;
  const s1 = wall.b[0] * ux + wall.b[1] * uz;
  // Distance off the line, measured square to it.
  const off = -wall.a[0] * uz + wall.a[1] * ux;
  return { s0: Math.min(s0, s1), s1: Math.max(s0, s1), off };
}

const angleGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/**
 * Sort screens into lines, then cut each line wherever the gap to the next
 * screen is more than `maxGapM`. Only runs of two or more are returned: a
 * screen on its own keeps its own answer.
 */
export function groupInLine(walls: TrussWall[], maxGapM: number): TrussWall[][] {
  const lines: Placed[][] = [];
  for (const wall of walls) {
    const dx = wall.b[0] - wall.a[0];
    const dz = wall.b[1] - wall.a[1];
    const length = Math.hypot(dx, dz);
    if (!(length > 0)) continue;
    const angleDeg = (Math.atan2(dz, dx) * 180) / Math.PI;
    const line = lines.find((members) => {
      const head = members[0];
      if (angleGap(head.angleDeg, angleDeg) > ANGLE_TOLERANCE_DEG) return false;
      return Math.abs(place(wall, head.ux, head.uz).off - head.off) <= LINE_TOLERANCE_M;
    });
    if (line) {
      const head = line[0];
      line.push({ wall, ux: head.ux, uz: head.uz, angleDeg, ...place(wall, head.ux, head.uz) });
    } else {
      const ux = dx / length;
      const uz = dz / length;
      lines.push([{ wall, ux, uz, angleDeg, ...place(wall, ux, uz) }]);
    }
  }

  const groups: TrussWall[][] = [];
  for (const line of lines) {
    line.sort((p, q) => p.s0 - q.s0);
    let run: Placed[] = [];
    let end = -Infinity;
    const flush = () => {
      if (run.length > 1) groups.push(run.map((p) => p.wall));
    };
    for (const p of line) {
      if (run.length && p.s0 - end > maxGapM + 1e-9) {
        flush();
        run = [];
        end = -Infinity;
      }
      run.push(p);
      end = Math.max(end, p.s1);
    }
    flush();
  }
  return groups;
}

/** Where `count` points sit along a truss of `length`, measured from its left end. */
function pointPositions(length: number, count: number) {
  const inset = Math.min(0.25, length / 4);
  return Array.from({ length: count }, (_, i) =>
    count > 1 ? inset + (i * (length - 2 * inset)) / (count - 1) : length / 2
  );
}

/** What each point carries: the truss and the screens between the midpoints to its neighbours. */
function pointLoads(
  positions: number[],
  length: number,
  linearMass: number,
  spans: Array<{ from: number; to: number; massKg: number }>
) {
  return positions.map((q, i) => {
    const from = i === 0 ? 0 : (positions[i - 1] + q) / 2;
    const to = i === positions.length - 1 ? length : (q + positions[i + 1]) / 2;
    let load = (to - from) * linearMass;
    for (const span of spans) {
      const width = span.to - span.from;
      if (!(width > 0)) continue;
      const overlap = Math.min(to, span.to) - Math.max(from, span.from);
      if (overlap > 0) load += (span.massKg * overlap) / width;
    }
    return load;
  });
}

export function solveSharedTruss(group: TrussWall[], settings: SupportSettings): SharedTruss {
  const head = group[0];
  const dx = head.b[0] - head.a[0];
  const dz = head.b[1] - head.a[1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const placed = group.map((wall) => ({ wall, ...place(wall, ux, uz) }));
  const s0 = Math.min(...placed.map((p) => p.s0));
  const s1 = Math.max(...placed.map((p) => p.s1));
  const lengthM = s1 - s0;

  const linearMass = Math.max(0, settings.trussLinearMass);
  const trussMassKg = lengthM * linearMass;
  const screenMassKg = group.reduce((sum, w) => sum + w.massKg, 0);
  const totalMassKg = trussMassKg + screenMassKg;
  const capacity = Math.max(1, settings.pointCapacityKg);
  const spans = placed.map((p) => ({ from: p.s0 - s0, to: p.s1 - s0, massKg: p.wall.massKg }));

  const bySpacing = Math.max(2, Math.ceil(lengthM / Math.max(0.1, settings.maxPointSpacing)) + 1);
  let count = Math.max(bySpacing, Math.ceil(totalMassKg / capacity));
  let positions = pointPositions(lengthM, count);
  let loads = pointLoads(positions, lengthM, linearMass, spans);
  // An even share can pass while the point over the heavy screen does not,
  // so points are added until the worst one is inside its rating.
  while (Math.max(...loads) > capacity && count < MAX_POINTS) {
    count += 1;
    positions = pointPositions(lengthM, count);
    loads = pointLoads(positions, lengthM, linearMass, spans);
  }
  const maxPointLoadKg = Math.max(...loads);

  const warnings: string[] = [];
  if (count > bySpacing) {
    warnings.push(
      `Point capacity, not spacing, sets the count: ${count} points to keep the worst one within ${settings.pointCapacityKg} kg.`
    );
  }
  if (maxPointLoadKg > capacity) {
    warnings.push(
      `The worst point still carries more than ${settings.pointCapacityKg} kg. Split the truss or raise the point capacity.`
    );
  }

  // The truss flies over the middle of the cabinets' depth, behind the face.
  const depth = Math.max(...group.map((w) => w.depthM)) / 2;
  const off = placed.reduce((sum, p) => sum + p.off, 0) / placed.length - depth;
  // Back from a face that looks along the line turned a quarter left.
  const at = (s: number): [number, number] => [s * ux - off * uz, s * uz + off * ux];
  const points = positions.map((q, i) => {
    const [x, z] = at(s0 + q);
    return { x, z, loadKg: loads[i] };
  });

  return {
    id: group.map((w) => w.layerId).join('+'),
    walls: placed.sort((p, q) => p.s0 - q.s0).map((p) => p.wall),
    lengthM,
    trussMassKg,
    screenMassKg,
    totalMassKg,
    points,
    maxPointLoadKg,
    start: at(s0),
    end: at(s1),
    angle: Math.atan2(-uz, ux),
    top: Math.max(...group.map((w) => w.top)),
    warnings,
  };
}

/** Every shared truss in the project, or none when the option is off or the rig is not flown. */
export function sharedTrusses(layers: Layer[], solids: WallSolid[], settings: SupportSettings): SharedTruss[] {
  if (settings.mode !== 'hanging' || !settings.shareTruss) return [];
  return groupInLine(trussWalls(layers, solids), Math.max(0, settings.shareTrussMaxGap)).map((group) =>
    solveSharedTruss(group, settings)
  );
}
