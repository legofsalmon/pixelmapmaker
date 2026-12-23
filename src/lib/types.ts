/** Physical + electrical description of one LED cabinet. */
export interface CabinetSpec {
  id: string;
  brand: string;
  series: string;
  model: string;
  /** Pixel pitch in millimetres. */
  pixelPitch: number;
  cabinet: { width: number; height: number; depth: number | null };
  resolution: { w: number; h: number };
  /** True when resolution was derived from size / pitch rather than published. */
  derivedResolution?: boolean;
  weightKg: number | null;
  power: { max: number | null; avg: number | null } | null;
  brightnessNits: number | null;
  refreshHz: number | null;
  ipRating: string | null;
  scanRate?: string | null;
  ledConfig?: string | null;
  serviceability?: string | null;
  maxHanging?: number | null;
  maxStacking?: number | null;
  /**
   * The maker no longer lists this panel. The figures are the last ones they
   * published, kept because the panels themselves are still out there.
   */
  delisted?: boolean;
  /**
   * Largest bend the panel's own curve-locks allow at one joint, degrees.
   * No manufacturer in the scraped library publishes it, so this is null on
   * every entry that came from a spec page and the curve check is advisory.
   */
  maxCurveAngle?: number | null;
  environment: 'indoor' | 'outdoor';
  category: 'rental' | 'outdoor' | 'fine-pitch' | 'transparent' | 'floor';
  sourceUrl: string;
  aspect: number;
  areaM2: number;
  pixelsPerCabinet: number | null;
  weightPerM2: number | null;
  powerPerM2: number | null;
  /** Set on panels the user created rather than ones from the scraped library. */
  custom?: boolean;
}

export type WallShapeKind = 'flat' | 'arc' | 'fold';

/**
 * How a screen's columns are hinged to each other, in plan.
 *
 * The pixel map of a curved wall is still a flat rectangle — the wall unrolls
 * the content and any warping is done in the media server — so a shape never
 * touches a layer's pixel geometry. It describes the physical wall only:
 * where the cabinets stand, how much floor the screen takes and how far it
 * reaches toward the audience.
 *
 * An arc bends by the same angle at every joint; a fold bends at named joints
 * and stays straight between them, which is how an L, a U or a three-sided box
 * is built. They are one model rather than two because a fold with every joint
 * set is an arc.
 *
 * Every field is carried whatever the kind, so switching between them does not
 * throw away what was already set up.
 */
export interface WallShape {
  kind: WallShapeKind;
  /** Arc: degrees of bend at each joint. Positive wraps toward the viewer. */
  anglePerJoint: number;
  /** Fold: bend at individual joints. Joint `n` sits between column n and n+1. */
  folds: Array<{ joint: number; angle: number }>;
}

/**
 * A screen's place on stage, in metres and degrees.
 *
 * The canvas is a pixel map, not a floor plan: two screens of different pitch
 * that sit side by side in pixels are not side by side in metres, and a side
 * wall turned to face the audience looks the same on the canvas as one that
 * faces straight out. So the stage position is its own thing, kept beside the
 * pixel position rather than derived from it.
 */
export interface StagePlacement {
  /** Centre of the wall, left (−) or right (+) of the stage centre line. */
  x: number;
  /** Towards the audience (+) or upstage (−). */
  z: number;
  /** Bottom edge of the wall above the floor. */
  elevation: number;
  /** Turn in plan, degrees. Positive turns the face toward stage left, the audience's right. */
  rotation: number;
  /**
   * Across and off-the-floor still come from the canvas; only the depth and
   * the turn, which a flat pixel map cannot hold, are read from here.
   */
  linked?: boolean;
}

export type SignalStart = 'tl' | 'tr' | 'bl' | 'br';
export type SignalPath = 'serpentine' | 'raster' | 'vertical-serpentine' | 'vertical-raster';

/** One LED screen placed on the canvas. */
export interface Layer {
  id: string;
  name: string;
  spec: CabinetSpec;
  /** Cabinet count. */
  cols: number;
  rows: number;
  /** How the wall is bent in plan. Absent on projects saved before shapes. */
  shape?: WallShape;
  /**
   * Where the wall physically stands, for the 3D view. Absent means "follow
   * the canvas", which is right for most rigs and costs nothing to set.
   */
  stage?: StagePlacement;
  /** Top-left position in canvas pixels. */
  x: number;
  y: number;
  visible: boolean;
  locked: boolean;
  /** Tile fill colour; grid lines derive from it. */
  color: string;
  showNumbers: boolean;
  showSignalFlow: boolean;
  /** Draw the power circuits too. Absent on projects saved before it existed. */
  showPowerRuns?: boolean;
  signalStart: SignalStart;
  signalPath: SignalPath;
  /** Alternate tile shading, 0 = off. */
  checkerAmount: number;
  label: string;
  /**
   * A palette that paints the wall as one picture instead of tinting tiles.
   * Optional: projects saved before it existed simply have none.
   */
  pattern?: 'union-jack';
  /** Data URL of a logo drawn centred on the screen; null for none. */
  logo: string | null;
  /** Turn the centre image slowly, for the same reason the flag exists. */
  logoSpin?: boolean;
  /**
   * Chains drawn by hand, kept beside the automatic plan rather than
   * replacing it, so trying something costs nothing. Absent on projects saved
   * before it existed.
   */
  customRuns?: { data: Array<Array<[number, number]>>; power: Array<Array<[number, number]>> };
  /** Which of the two plans the overlays and the pick list read. */
  cablingPlan?: 'auto' | 'custom';
  /** Logo width as a fraction of the screen's shorter side. */
  logoScale: number;
  logoOpacity: number;
}

export interface CanvasSettings {
  /** Effects sweep the whole canvas rather than each screen separately. */
  effectScope: 'canvas' | 'per-screen';
  width: number;
  height: number;
  background: string;
  showCanvasGuides: boolean;
  /** Dim everything outside the union of all layers. */
  maskOutsideScreens: boolean;
  /** Write each screen's name and pixel size on it, in the view and in exports. */
  showScreenInfo?: boolean;
  showRuler: boolean;
}

export interface Project {
  name: string;
  canvas: CanvasSettings;
  layers: Layer[];
  selectedIds: string[];
}
