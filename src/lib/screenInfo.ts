import type { Rect } from './geometry';

/**
 * Where each screen's name and pixel size are written on the map.
 *
 * A label is only useful if it can be read and if it is obvious which screen
 * it belongs to, and a small screen cannot always give it both. So the label
 * gives ground in a fixed order, keeping the whole name for as long as it can:
 *
 *   1. inside the screen, name over size or both on one line, at a
 *      comfortable size;
 *   2. beside the screen, in empty canvas, when the screen is too small to
 *      hold it comfortably;
 *   3. inside again, as small as still reads;
 *   4. inside with the name cut short;
 *   5. the size alone;
 *   6. nothing, when even that would be a smudge.
 *
 * Pure geometry: the text measurer is passed in, so the same code places
 * labels for the canvas and can be tested without one.
 */

export interface InfoScreen {
  id: string;
  name: string;
  /** Position on the canvas, and the pixel size that gets written. */
  rect: Rect;
}

export interface InfoBadge {
  lines: string[];
  fontSize: number;
  /** The pill behind the text. */
  box: Rect;
  /** True when it sits beside its screen instead of on it. */
  outside: boolean;
}

/** Width of `text` at `fontSize`. Must scale in proportion to the size. */
export type Measure = (text: string, fontSize: number) => number;

/** Smallest text that still reads on an export viewed at full size. */
export const MIN_FONT = 9;
/** Below this the size alone is not worth drawing either. */
export const HARD_MIN_FONT = 6;

const LINE = 1.2;
const PAD_X = 0.5;
const PAD_Y = 0.28;
/** Gap between the pill and the edge of its screen, in font sizes. */
const INSET = 0.4;

const dims = (r: Rect) => `${Math.round(r.width)} × ${Math.round(r.height)}`;

/** Pill size for `lines`, per unit of font size. */
function unitBox(lines: string[], measure: Measure) {
  const widest = Math.max(...lines.map((l) => measure(l, 1)));
  return { w: widest + PAD_X * 2, h: lines.length * LINE + PAD_Y * 2 };
}

/**
 * Largest font, up to `cap`, at which `lines` sit on `rect`.
 *
 * A label that can be read comfortably leaves most of the screen showing, so
 * it is first held to a share of each side. Only when that share is too
 * small to read does it get the whole screen, and then no bigger than
 * `comfortable`: a label is allowed to fill a small screen to be legible,
 * not to be large.
 */
function fitInside(lines: string[], rect: Rect, cap: number, comfortable: number, measure: Measure) {
  const unit = unitBox(lines, measure);
  const roomy = Math.min(cap, (rect.width * 0.6) / unit.w, (rect.height * 0.5) / unit.h);
  const tight = Math.min(cap, rect.width / (unit.w + INSET * 2), rect.height / (unit.h + INSET * 2));
  return Math.max(roomy, Math.min(comfortable, tight));
}

function boxAt(lines: string[], fontSize: number, measure: Measure) {
  const unit = unitBox(lines, measure);
  return { width: unit.w * fontSize, height: unit.h * fontSize };
}

/** Top centre: clear of the corners, where runs start, and of the middle, where a logo sits. */
function insideBadge(lines: string[], fontSize: number, rect: Rect, measure: Measure): InfoBadge {
  const size = boxAt(lines, fontSize, measure);
  return {
    lines,
    fontSize,
    outside: false,
    box: {
      x: rect.x + (rect.width - size.width) / 2,
      y: rect.y + Math.min(INSET * fontSize, (rect.height - size.height) / 2),
      ...size,
    },
  };
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const contains = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** Cut `name` to fit `width`, ending in an ellipsis. Null if two letters will not fit. */
function truncate(name: string, width: number, fontSize: number, measure: Measure) {
  for (let n = name.length - 1; n >= 2; n--) {
    const cut = `${name.slice(0, n).trimEnd()}…`;
    if (measure(cut, fontSize) <= width) return cut;
  }
  return null;
}

export function layoutScreenInfo(screens: InfoScreen[], bounds: Rect, measure: Measure) {
  const badges = new Map<string, InfoBadge>();
  /*
   * One ceiling for the whole map, so screens of different sizes carry
   * labels of the same size wherever they have the room, and one comfortable
   * size below which a label is better off beside its screen than on it.
   */
  const cap = Math.max(MIN_FONT, Math.max(bounds.width, bounds.height) * 0.02);
  const comfortable = Math.max(MIN_FONT, cap * 0.3);

  const full = (s: InfoScreen) => {
    const stacked = [s.name, `${dims(s.rect)} px`];
    const inline = [`${s.name} · ${dims(s.rect)}`];
    const a = fitInside(stacked, s.rect, cap, comfortable, measure);
    const b = fitInside(inline, s.rect, cap, comfortable, measure);
    // Stacked reads better; one line wins only where it is clearly bigger,
    // which is the wide, shallow screen — a header strip, a stage riser.
    return b > a * 1.15 ? { lines: inline, size: b, stacked } : { lines: stacked, size: a, stacked };
  };

  const waiting: Array<{ screen: InfoScreen; best: ReturnType<typeof full> }> = [];
  for (const screen of screens) {
    const best = full(screen);
    if (best.size >= comfortable) badges.set(screen.id, insideBadge(best.lines, best.size, screen.rect, measure));
    else waiting.push({ screen, best });
  }

  const taken = () => [...screens.map((s) => s.rect), ...[...badges.values()].map((b) => b.box)];

  for (const { screen, best } of waiting) {
    const { rect } = screen;

    // Beside the screen, if the canvas has somewhere empty to put it.
    const size = boxAt(best.stacked, comfortable, measure);
    const gap = comfortable * 0.3;
    const cx = clamp(rect.x + (rect.width - size.width) / 2, bounds.x, bounds.x + bounds.width - size.width);
    const cy = clamp(rect.y + (rect.height - size.height) / 2, bounds.y, bounds.y + bounds.height - size.height);
    const spots: Rect[] = [
      { x: cx, y: rect.y - gap - size.height, ...size },
      { x: cx, y: rect.y + rect.height + gap, ...size },
      { x: rect.x + rect.width + gap, y: cy, ...size },
      { x: rect.x - gap - size.width, y: cy, ...size },
    ];
    const used = taken();
    const spot = spots.find((s) => contains(bounds, s) && !used.some((u) => overlaps(u, s)));
    if (spot) {
      badges.set(screen.id, { lines: best.stacked, fontSize: comfortable, box: spot, outside: true });
      continue;
    }

    if (best.size >= MIN_FONT) {
      badges.set(screen.id, insideBadge(best.lines, best.size, rect, measure));
      continue;
    }

    // The name cut short, over the size if there is the height for two lines.
    const size1 = dims(rect);
    const room = rect.width - (PAD_X + INSET) * 2 * MIN_FONT;
    const twoLines = rect.height >= (2 * LINE + (PAD_Y + INSET) * 2) * MIN_FONT;
    if (twoLines && measure(`${size1} px`, MIN_FONT) <= room) {
      const cut = truncate(screen.name, room, MIN_FONT, measure);
      if (cut) {
        badges.set(screen.id, insideBadge([cut, `${size1} px`], MIN_FONT, rect, measure));
        continue;
      }
    }
    const tail = ` · ${size1}`;
    const cut = truncate(screen.name, room - measure(tail, MIN_FONT), MIN_FONT, measure);
    if (cut && fitInside([cut + tail], rect, MIN_FONT, MIN_FONT, measure) >= MIN_FONT) {
      badges.set(screen.id, insideBadge([cut + tail], MIN_FONT, rect, measure));
      continue;
    }

    const alone = fitInside([size1], rect, MIN_FONT, MIN_FONT, measure);
    if (alone >= HARD_MIN_FONT) badges.set(screen.id, insideBadge([size1], alone, rect, measure));
  }

  return badges;
}
