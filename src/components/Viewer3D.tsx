'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useEditor } from '@/state/store';
import { cablingForProject, processorsRequired, runOverlays } from '@/lib/cabling';
import { findProcessor } from '@/lib/processors';
import { layerRect } from '@/lib/geometry';
import { renderLayerFace } from '@/lib/render';
import { drawRear, rearRuns, rearTile, withEveryRun } from '@/lib/rear';
import {
  ASSUMED_DEPTH_MM,
  canvasPlacements,
  placementFor,
  sceneBounds,
  wallSolid,
  type Vec3,
  type WallSolid,
} from '@/lib/stage';
import { loadLayerLogos } from '@/lib/logos';
import { supportForLayer } from '@/lib/support';
import { audienceZone, rigForSharedTruss, rigForWall, type AudienceZone, type SharedRig, type WallRig } from '@/lib/rig';
import { sharedTrusses } from '@/lib/sharedTruss';
import { propModel } from '@/lib/propModels';
import { propLabel, standingHeight } from '@/lib/stageProps';
import { drawModel, drawPlan, readModel } from '@/lib/venue/draw';
import { castShadows, daylight, dressVenue, type Daylight, type VenueLook } from '@/lib/venue/look';
import { venueTools, type VenueTools } from '@/lib/venue/tools';
import { findVenue } from '@/lib/venue/library';
import { liveLook, liveMaterial, mapInPicture, mapUvs } from '@/lib/liveVideo';
import { useLiveVideo } from '@/lib/useLiveVideo';
import { prefersReducedMotion } from '@/lib/motion';
import { CHROME } from '@/lib/chrome';
import type { Layer } from '@/lib/types';
import Dialog from './Dialog';
import LiveVideoSection, { type LiveSettings } from './LiveVideoSection';
import NumberInput from './NumberInput';
import ScreenSizeFields from './ScreenSizeFields';
import ShapeSection from './ShapeSection';
import StagePlacementFields from './StagePlacementFields';
import StagePropsSection from './StagePropsSection';
import VenueSection, { type VenueState } from './VenueSection';
import SupportFields from './SupportFields';

type View = 'front' | 'back' | 'top' | 'side' | 'angle' | 'front-row' | 'back-row';

const VIEWS: Array<{ value: View; label: string }> = [
  { value: 'angle', label: 'Angle' },
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
  { value: 'side', label: 'Side' },
  { value: 'top', label: 'Top' },
];

/** Which way the camera looks from, as a direction out from the rig's centre. */
const DIRECTIONS: Record<View, Vec3> = {
  angle: [-0.55, 0.35, 1],
  front: [0, 0.04, 1],
  back: [0, 0.04, -1],
  side: [1, 0.08, 0.02],
  top: [0, 1, 0.002],
  // The two audience views stand at a viewer's eye rather than looking in
  // from a direction; see aimCamera.
  'front-row': [0, 0, 1],
  'back-row': [0, 0, 1],
};

const EYE_VIEWS: Array<{ value: View; label: string }> = [
  { value: 'front-row', label: 'Front row' },
  { value: 'back-row', label: 'Back row' },
];

const STEEL = '#a4a7ad';
const PLATE = '#55585e';
const BALLAST = '#8a8780';
const MOTOR = '#2f3034';
/** Concrete, for sizing a ballast block from its mass. */
const BALLAST_DENSITY = 2400;

const VIEW_WORDS: Record<View, string> = {
  angle: 'the front at an angle',
  front: 'the front',
  back: 'the back',
  side: 'the side',
  top: 'above',
  'front-row': 'the nearest viewer\'s eye',
  'back-row': 'the furthest viewer\'s eye',
};

const FOV = 40;
const SIDES = '#3a3c40';
const FIGURE = '#7d8087';
/** The floor the light falls on, a little up from the background. */
const FLOOR = '#26282c';

/** Largest texture worth asking for: past this the GPU, not the drawing, is the limit. */
const MAX_TEXTURE = 4096;

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/**
 * One wall as a single mesh in three parts: the front carrying the pixel map,
 * the back carrying the cabling, and the frame round the edges. Three draw
 * calls a screen whatever its size, because every column shares them.
 */
function wallGeometry(solid: WallSolid) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const geometry = new THREE.BufferGeometry();

  const quad = (v: Vec3[], uv: Array<[number, number]>) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      positions.push(...v[k]);
      uvs.push(...uv[k]);
    }
  };

  let start = 0;
  const group = (material: number) => {
    const count = positions.length / 3 - start;
    geometry.addGroup(start, count, material);
    start = positions.length / 3;
  };

  for (const c of solid.columns) {
    quad(c.front, [[c.u0, 0], [c.u1, 0], [c.u1, 1], [c.u0, 1]]);
  }
  group(0);

  // The rear drawing is made as seen from behind, so it is the mirror of the
  // front's share across.
  for (const c of solid.columns) {
    quad(c.back, [[1 - c.u1, 0], [1 - c.u0, 0], [1 - c.u0, 1], [1 - c.u1, 1]]);
  }
  group(1);

  const none: Array<[number, number]> = [[0, 0], [0, 0], [0, 0], [0, 0]];
  solid.columns.forEach((c, i) => {
    const [fa0, fb0, fb1, fa1] = c.front;
    const [bb0, ba0, ba1, bb1] = c.back;
    quad([fa1, fb1, bb1, ba1], none);
    quad([fa0, ba0, bb0, fb0], none);
    // Only the two outer ends show; the joints between columns are inside.
    if (i === 0) quad([fa0, fa1, ba1, ba0], none);
    if (i === solid.columns.length - 1) quad([fb0, bb0, bb1, fb1], none);
  });
  group(2);

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A plain 1.8 m figure, so the size of a wall reads at a glance. */
function scaleFigure() {
  const figure = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: FIGURE, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 1.0, 6, 16), material);
  body.position.y = 0.19 + 0.5 + 0.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), material);
  head.position.y = 1.8 - 0.12;
  figure.add(body, head);
  return figure;
}

/** A box of the given size, centred at a point and turned in plan. */
function box(w: number, h: number, d: number, colour: string, x: number, y: number, z: number, angle: number) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7, metalness: colour === STEEL ? 0.5 : 0 })
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = angle;
  return mesh;
}

/**
 * A square box-truss upright: four chords and a rung every half metre. Only
 * a sketch of truss, but enough that it reads as truss and not as a post.
 */
function trussGeometry(size: number, height: number) {
  const parts: THREE.BufferGeometry[] = [];
  const r = Math.max(0.012, size * 0.08);
  const half = size / 2 - r;
  for (const [cx, cz] of [[-half, -half], [half, -half], [half, half], [-half, half]]) {
    const chord = new THREE.CylinderGeometry(r, r, height, 6);
    chord.translate(cx, height / 2, cz);
    parts.push(chord);
  }
  const rungs = Math.max(1, Math.floor(height / 0.5));
  for (let i = 0; i <= rungs; i++) {
    const y = (i / rungs) * height;
    const a = new THREE.BoxGeometry(size, r, r);
    a.translate(0, y, -half);
    const b = a.clone();
    b.translate(0, 0, half * 2);
    const c = new THREE.BoxGeometry(r, r, size);
    c.translate(-half, y, 0);
    const d = c.clone();
    d.translate(half * 2, 0, 0);
    parts.push(a, b, c, d);
  }
  return mergeGeometries(parts);
}

/** Everything that holds one wall up, as the support report has it. */
function rigObjects(rig: WallRig, trussSize: number, plate: { width: number; depth: number }) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.45, metalness: 0.5 });
  for (const u of rig.uprights) {
    const truss = new THREE.Mesh(trussGeometry(trussSize, u.height), steel);
    truss.position.set(u.x, 0, u.z);
    truss.rotation.y = u.angle;
    group.add(truss);
    group.add(box(plate.width, 0.03, plate.depth, PLATE, u.plateX, 0.015, u.plateZ, u.angle));
    if (u.ballastKg > 0) {
      // A block of concrete that weighs what the report asks for, on the
      // plate behind the upright, so a heavy answer looks heavy.
      const footprint = Math.min(plate.width, 0.6) * Math.min(plate.depth, 0.6);
      const height = Math.min(1.5, u.ballastKg / BALLAST_DENSITY / Math.max(0.05, footprint));
      const side = Math.sqrt(footprint);
      const backX = u.plateX - Math.sin(u.angle) * (plate.depth / 2 - side / 2);
      const backZ = u.plateZ - Math.cos(u.angle) * (plate.depth / 2 - side / 2);
      group.add(box(side, height, side, BALLAST, backX, 0.03 + height / 2, backZ, u.angle));
    }
  }
  if (rig.beamHeight != null && rig.hangPoints.length) {
    const beam = rig.beamHeight;
    const points = rig.hangPoints;
    // The flying beam, point to point along the wall, square truss on its side.
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const angle = Math.atan2(-(b.z - a.z), b.x - a.x);
      group.add(box(length + 0.3, trussSize, trussSize, STEEL, (a.x + b.x) / 2, beam, (a.z + b.z) / 2, angle));
    }
    if (points.length === 1) {
      const p = points[0];
      group.add(box(1, trussSize, trussSize, STEEL, p.x, beam, p.z, p.angle));
    }
    for (const p of points) {
      group.add(box(0.28, 0.32, 0.28, MOTOR, p.x, beam - trussSize / 2 - 0.18, p.z, p.angle));
      const drop = beam - trussSize / 2 - 0.34 - p.wallTop;
      if (drop > 0.01) {
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, drop, 6), steel);
        chain.position.set(p.x, p.wallTop + drop / 2, p.z);
        group.add(chain);
      }
    }
  }
  return group;
}

/** One truss across several screens: the beam, the points it flies from, and each screen's drops. */
function sharedRigObjects(rig: SharedRig, trussSize: number) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.45, metalness: 0.5 });
  const chain = (x: number, z: number, from: number, to: number) => {
    if (to - from <= 0.01) return;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, to - from, 6), steel);
    mesh.position.set(x, (from + to) / 2, z);
    group.add(mesh);
  };
  const beam = rig.beamHeight;
  const length = Math.hypot(rig.end[0] - rig.start[0], rig.end[1] - rig.start[1]);
  group.add(box(length, trussSize, trussSize, STEEL, (rig.start[0] + rig.end[0]) / 2, beam, (rig.start[1] + rig.end[1]) / 2, rig.angle));
  // The truss is picked up from above; the screens hang below it.
  for (const p of rig.points) {
    group.add(box(0.28, 0.32, 0.28, MOTOR, p.x, beam + trussSize / 2 + 0.18, p.z, rig.angle));
    chain(p.x, p.z, beam + trussSize / 2 + 0.34, beam + 1.6);
  }
  for (const d of rig.drops) chain(d.x, d.z, d.wallTop, beam - trussSize / 2);
  return group;
}

/** Words painted on the floor, read from the front. */
function floorLabel(text: string, width: number) {
  const canvas = makeCanvas(512, 96);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 56px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 48);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * 96) / 512),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

/** The building in the scene, looking as it does in every app. Gives back how to take it out again. */
function dress(t: { venue: THREE.Group; look: VenueLook | null; tools: VenueTools }, drawn: THREE.Object3D, kind: 'plan' | 'model') {
  t.venue.add(drawn);
  castShadows(drawn, kind);
  const look = dressVenue(drawn);
  t.look = look;
  t.tools.changed();
  return () => {
    if (t.look === look) t.look = null;
    look.dispose();
    drawn.removeFromParent();
    t.tools.changed();
  };
}

/** How far a pointer may travel, in CSS pixels, and still be a click rather than a drag. */
const CLICK_SLOP = 4;

function disposeGroup(group: THREE.Object3D) {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose?.();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of materials) {
      const { map } = m as THREE.MeshBasicMaterial;
      // The live video is shared by every screen and outlives any one drawing of them.
      if (!(map as THREE.VideoTexture | null)?.isVideoTexture) map?.dispose();
      m.dispose();
    }
  });
}

/** How the last live video was framed, for when the view is opened again. */
let lastLive: LiveSettings = { framing: 'fit', custom: { x: 0, y: 0, width: 1920, height: 1080 }, over: 0 };

const round2 = (n: number) => Math.round(n * 100) / 100;
/** As far from the middle as a drag can put something, so a flat view cannot fling it away. */
const FURTHEST_DRAG = 200;

interface Rig {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  flight: { from: THREE.Vector3; to: THREE.Vector3; target: THREE.Vector3; fromTarget: THREE.Vector3; start: number } | null;
}

/**
 * Point the camera at the whole rig from one of the named directions, or from
 * a viewer's eye in the front or back row.
 */
function aimCamera(t: Rig, bounds: { min: Vec3; max: Vec3 }, view: View, instant: boolean, zone?: AudienceZone | null) {
  const centre = new THREE.Vector3(
    (bounds.min[0] + bounds.max[0]) / 2,
    (bounds.min[1] + bounds.max[1]) / 2,
    (bounds.min[2] + bounds.max[2]) / 2
  );
  const radius =
    0.5 * Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]);
  // Far enough that the whole rig fits the narrower of the two angles of view.
  const halfV = (FOV * Math.PI) / 360;
  const halfH = Math.atan(Math.tan(halfV) * t.camera.aspect);
  const distance = Math.max(radius, 1) / Math.tan(Math.min(halfV, halfH));
  const direction = new THREE.Vector3(...DIRECTIONS[view]).normalize();
  let to = centre.clone().addScaledVector(direction, distance);
  if (zone && (view === 'front-row' || view === 'back-row')) {
    to = new THREE.Vector3(...(view === 'front-row' ? zone.nearestEye : zone.furthestEye));
  }

  if (instant || prefersReducedMotion()) {
    t.camera.position.copy(to);
    t.controls.target.copy(centre);
    t.flight = null;
  } else {
    t.flight = {
      from: t.camera.position.clone(),
      to,
      fromTarget: t.controls.target.clone(),
      target: centre,
      start: performance.now(),
    };
  }
}

const hasWebGl = () => {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
};

const NO_WEBGL =
  'This browser could not start 3D drawing (WebGL is off or unavailable), so the 3D view cannot open. The plan view in the Shape section still shows the footprint.';


export default function Viewer3D({ onClose }: { onClose: () => void }) {
  const name = useEditor((s) => s.name);
  const canvasSettings = useEditor((s) => s.canvas);
  const allLayers = useEditor((s) => s.layers);
  const selectedIds = useEditor((s) => s.selectedIds);
  const effect = useEditor((s) => s.effect);
  const cabling = useEditor((s) => s.cabling);
  const processorId = useEditor((s) => s.processorId);
  const customProcessors = useEditor((s) => s.customProcessors);
  const support = useEditor((s) => s.support);
  const audience = useEditor((s) => s.audience);
  const setAudience = useEditor((s) => s.setAudience);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const stageProps = useEditor((s) => s.stageProps);
  const venue = useEditor((s) => s.venue);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);

  const layers = useMemo(() => allLayers.filter((l) => l.visible), [allLayers]);

  const [view, setView] = useState<View>('angle');
  const [showData, setShowData] = useState(true);
  const [showPower, setShowPower] = useState(true);
  const [showSupports, setShowSupports] = useState(true);
  const [showAudience, setShowAudience] = useState(true);
  const [placingId, setPlacingId] = useState<string | null>(
    () => selectedIds.find((id) => allLayers.some((l) => l.id === id && l.visible)) ?? null
  );
  const [propId, setPropId] = useState<string | null>(null);
  const [movingVenue, setMovingVenue] = useState(false);
  const [venueState, setVenueState] = useState<VenueState | null>(null);
  const [venueTries, setVenueTries] = useState(0);
  /** The model of the venue in hand, read once and stood up again whenever its settings change. */
  const [venueModel, setVenueModel] = useState<{ id: string; root: THREE.Object3D } | null>(null);
  const [handles, setHandles] = useState<'translate' | 'rotate'>('translate');
  const [error, setError] = useState<string | null>(() => (hasWebGl() ? null : NO_WEBGL));

  const live = useLiveVideo();
  const [liveSettings, setLiveSettings] = useState(lastLive);
  const look = useRef(liveLook());
  const liveTexture = live.source?.texture ?? null;

  /*
   * The back always carries every chain, whatever the canvas overlays are
   * switched to: on the canvas they are off to keep the map clean, but turning
   * the wall round is asking to see the cabling.
   */
  const overlays = useMemo(() => {
    const processor = findProcessor(processorId, customProcessors);
    const totalPixels = allLayers.reduce(
      (sum, l) => sum + l.cols * l.rows * l.spec.resolution.w * l.spec.resolution.h,
      0
    );
    const ports = cablingForProject(allLayers, cabling, processor).portsNeeded;
    const boxes = processorsRequired(totalPixels, ports, processor).count;
    return runOverlays(withEveryRun(allLayers), cabling, processor, boxes);
  }, [allLayers, cabling, processorId, customProcessors]);

  // Unplaced screens stand at the support settings' wall height, so the
  // picture and the support report agree on where the wall's bottom edge is.
  const fromCanvas = useMemo(() => canvasPlacements(layers, support.wallBottom), [layers, support.wallBottom]);
  const solids = useMemo(
    () => layers.map((l) => wallSolid(l, placementFor(l, fromCanvas))),
    [layers, fromCanvas]
  );
  const supports = useMemo(() => layers.map((l) => supportForLayer(l, support)), [layers, support]);
  const trusses = useMemo(() => sharedTrusses(layers, solids, support), [layers, solids, support]);
  const onShared = useMemo(() => new Set(trusses.flatMap((t) => t.walls.map((w) => w.layerId))), [trusses]);
  const rigs = useMemo(
    () => solids.map((solid, i) => rigForWall(solid, supports[i], support, onShared.has(solid.layerId))),
    [solids, supports, support, onShared]
  );
  const sharedRigs = useMemo(() => trusses.map((t) => rigForSharedTruss(t, solids)), [trusses, solids]);
  const zone = useMemo(() => (solids.length ? audienceZone(sceneBounds(solids), audience) : null), [solids, audience]);

  const host = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const three = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    walls: THREE.Group;
    furniture: THREE.Group;
    /** Supports and the audience, rebuilt on their own so a toggle does not redraw the walls. */
    extras: THREE.Group;
    /** The outline round the screen being placed. */
    picked: THREE.Group;
    props: THREE.Group;
    venue: THREE.Group;
    /** How the building looks: thinned where it is in the way, and cut through. */
    look: VenueLook | null;
    day: Daylight;
    tools: VenueTools;
    /** The arrows or ring on whatever is picked, and the point they hold it by. */
    gizmo: TransformControls;
    pivot: THREE.Object3D;
    faces: Array<{ layer: Layer; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; scale: number }>;
    maxTexture: number;
    flight: { from: THREE.Vector3; to: THREE.Vector3; target: THREE.Vector3; fromTarget: THREE.Vector3; start: number } | null;
    framed: boolean;
  } | null>(null);
  const logos = useRef<Map<string, CanvasImageSource>>(new Map());
  const [logosReady, setLogosReady] = useState(0);

  // The renderer, camera and controls, made once for the life of the view.
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = host.current;
    if (!canvas || !box) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      // The probe said yes and the real context said no; the message is the same.
      queueMicrotask(() => setError(NO_WEBGL));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CHROME.canvas);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Made again a few times a second while things move, not for every frame.
    renderer.shadowMap.autoUpdate = false;
    const day = daylight({ floor: FLOOR, shadow: 0.5 });
    scene.add(day.group);
    const rim = new THREE.DirectionalLight(0xffffff, 0.6);
    rim.position.set(5, 4, -6);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 5000);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !prefersReducedMotion();
    controls.dampingFactor = 0.12;
    controls.screenSpacePanning = true;

    const walls = new THREE.Group();
    const furniture = new THREE.Group();
    const extras = new THREE.Group();
    const picked = new THREE.Group();
    const props = new THREE.Group();
    const pivot = new THREE.Object3D();
    const building = new THREE.Group();
    scene.add(building, walls, furniture, extras, picked, props, pivot);

    // After the orbit controls, so it can switch them off for the length of a drag.
    const gizmo = new TransformControls(camera, canvas);
    gizmo.setSize(0.8);
    gizmo.setRotationSnap((5 * Math.PI) / 180);
    scene.add(gizmo.getHelper());

    const gl = renderer.getContext();
    const maxTexture = Math.min(MAX_TEXTURE, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);

    const tools = venueTools({
      scene,
      camera: () => camera,
      canvas,
      over: overRef.current!,
      solid: () => [building, walls, props, extras],
      venue: () => (building.children.length ? building : null),
      look: () => three.current?.look ?? null,
      // Drawn every frame as it is.
      render: () => {},
      // A plan's layers have settings of their own in the panel.
      noLayers: () => useEditor.getState().venue?.def.kind === 'plan',
    });
    toolsRef.current!.append(tools.el);

    three.current = { renderer, scene, camera, controls, walls, furniture, extras, picked, props, venue: building, look: null, day, tools, gizmo, pivot, faces: [], maxTexture, flight: null, framed: false };

    const resize = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(box);

    /*
     * A click on a wall picks it. The same button turns the view, so a click
     * only counts when the pointer came up where it went down: a drag that
     * happens to end over a wall is someone looking round, not choosing.
     *
     * Dragging moves only what is already picked: a prop by its body or its
     * handles, a screen by its handles. So a big riser underfoot does not
     * stop anyone turning the view.
     */
    const ray = new THREE.Raycaster();
    const aim = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1),
        camera
      );
      return true;
    };
    const thingAt = (e: PointerEvent) => {
      // With the tape measure out a press is an end of a length.
      if (tools.measuring() || !aim(e)) return null;
      const hit = ray.intersectObjects([...walls.children, ...props.children], true).find((h) => (h.object as THREE.Mesh).isMesh);
      if (!hit) return null;
      if (typeof hit.object.userData.layerId === 'string') {
        return { kind: 'screen' as const, id: hit.object.userData.layerId as string, point: hit.point };
      }
      let o: THREE.Object3D | null = hit.object;
      while (o && o.parent !== props) o = o.parent;
      return o ? { kind: 'prop' as const, id: o.userData.propId as string, point: hit.point } : null;
    };

    // What the pivot holds, and where it was when the drag began.
    const held = () => pivot.userData.holds as { kind: 'screen' | 'prop' | 'venue'; id: string } | undefined;
    const start = new THREE.Matrix4();
    const propState = (id: string) => {
      const all = useEditor.getState().stageProps;
      const prop = all.find((p) => p.id === id);
      return prop ? { all, prop } : null;
    };

    /** Carry the drawn thing along with the pivot. The map itself is only written on release. */
    const follow = () => {
      const what = held();
      if (!what) return;
      // The building's floor can be below the rig's, when the rig is on a stage.
      if (what.kind !== 'venue') pivot.position.y = Math.max(0, pivot.position.y);
      pivot.position.x = THREE.MathUtils.clamp(pivot.position.x, -FURTHEST_DRAG, FURTHEST_DRAG);
      pivot.position.z = THREE.MathUtils.clamp(pivot.position.z, -FURTHEST_DRAG, FURTHEST_DRAG);
      pivot.updateMatrix();
      if (what.kind === 'venue') {
        building.position.copy(pivot.position);
        building.quaternion.copy(pivot.quaternion);
        return;
      }
      if (what.kind === 'prop') {
        const group = props.children.find((g) => g.userData.propId === what.id);
        group?.position.copy(pivot.position);
        group?.quaternion.copy(pivot.quaternion);
        return;
      }
      // A wall is built where it stands, so it takes the change rather than the place.
      const change = pivot.matrix.clone().multiply(start.clone().invert());
      for (const o of [walls.children.find((w) => w.userData.layerId === what.id), picked]) {
        if (!o) continue;
        o.matrixAutoUpdate = false;
        o.matrix.copy(change);
        o.matrixWorldNeedsUpdate = true;
      }
    };

    const begin = () => {
      pivot.updateMatrix();
      start.copy(pivot.matrix);
      if (three.current) three.current.flight = null;
      controls.enabled = false;
    };

    const release = () => {
      controls.enabled = true;
      pivot.updateMatrix();
      const what = held();
      if (!what || pivot.matrix.equals(start)) return;
      const heading = new THREE.Euler().setFromQuaternion(pivot.quaternion, 'YXZ').y;
      const place = {
        x: round2(pivot.position.x),
        z: round2(pivot.position.z),
        rotation: round2(THREE.MathUtils.radToDeg(heading)),
      };
      if (what.kind === 'screen') {
        useEditor.getState().placeFreely(what.id, { ...place, elevation: round2(pivot.position.y) });
        return;
      }
      if (what.kind === 'venue') {
        const { venue: here, setVenue } = useEditor.getState();
        if (here) setVenue({ ...here, placement: { ...place, elevation: round2(pivot.position.y) } });
        return;
      }
      const now = propState(what.id);
      if (!now) return;
      const under = standingHeight(now.all, now.prop, place.x, place.z);
      useEditor.getState().updateProp(what.id, { ...place, elevation: Math.max(0, round2(pivot.position.y - under)) });
    };

    let lastUnder = 0;
    const underPivot = () => {
      const what = held();
      const now = what?.kind === 'prop' ? propState(what.id) : null;
      return now ? standingHeight(now.all, now.prop, pivot.position.x, pivot.position.z) : 0;
    };
    /** Step up onto a riser, or down off one, as a prop is moved over its edge. */
    const step = () => {
      const under = underPivot();
      pivot.position.y += under - lastUnder;
      lastUnder = under;
    };
    gizmo.addEventListener('dragging-changed', (e) => {
      if (e.value) {
        lastUnder = underPivot();
        begin();
      } else release();
    });
    gizmo.addEventListener('objectChange', () => {
      // The arrows set the height from where the drag began, so the step is added afresh each time.
      if (gizmo.mode === 'translate' && held()?.kind === 'prop') pivot.position.y += underPivot() - lastUnder;
      follow();
    });

    let down: { x: number; y: number } | null = null;
    /** A prop being slid across the floor by its body. */
    let slide: { plane: THREE.Plane; from: THREE.Vector3; at: THREE.Vector3; moving: boolean } | null = null;
    /*
     * On something as small as a person the arrows cover the body, and seen
     * from above the one in the way is "up", which goes nowhere. So a prop's
     * own body beats its arrows; the turning ring still beats the body.
     */
    const bodyFirst = (e: PointerEvent) => {
      if (gizmo.dragging || slide) return;
      const hit = gizmo.mode === 'translate' && held()?.kind === 'prop' ? thingAt(e) : null;
      gizmo.enabled = !(hit?.kind === 'prop' && hit.id === held()?.id);
      if (!gizmo.enabled) gizmo.axis = null;
    };
    const onDown = (e: PointerEvent) => {
      down = null;
      if (e.button !== 0 || !e.isPrimary || gizmo.dragging) return;
      down = { x: e.clientX, y: e.clientY };
      const hit = thingAt(e);
      const what = held();
      if (hit?.kind === 'prop' && what?.kind === 'prop' && what.id === hit.id) {
        slide = {
          plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y),
          from: hit.point.clone(),
          at: pivot.position.clone(),
          moving: false,
        };
        lastUnder = underPivot();
        begin();
      }
    };
    const onSlide = (e: PointerEvent) => {
      if (!slide || !down) return;
      if (!slide.moving && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= CLICK_SLOP) return;
      slide.moving = true;
      const to = new THREE.Vector3();
      // Seen edge on, the floor has no depth to drag across.
      if (!aim(e) || Math.abs(ray.ray.direction.y) < 0.02 || !ray.ray.intersectPlane(slide.plane, to)) return;
      pivot.position.x = slide.at.x + to.x - slide.from.x;
      pivot.position.z = slide.at.z + to.z - slide.from.z;
      step();
      follow();
    };
    const onCancel = () => {
      if (slide) release();
      slide = null;
      down = null;
    };
    const onUp = (e: PointerEvent) => {
      const from = down;
      down = null;
      if (slide) {
        release();
        slide = null;
      }
      if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > CLICK_SLOP) return;
      const hit = thingAt(e);
      if (!hit) return;
      setMovingVenue(false);
      if (hit.kind === 'prop') {
        setPropId(hit.id);
        setPlacingId(null);
        return;
      }
      const { id } = hit;
      setPropId(null);
      setPlacingId(id);
      // The canvas follows, so the screen is still the one in hand on the way out.
      useEditor.getState().setSelection([id]);
    };
    const onHover = (e: PointerEvent) => {
      if (slide) onSlide(e);
      if (e.buttons) return;
      const hit = gizmo.axis ? null : thingAt(e);
      const mine = hit?.kind === 'prop' && held()?.id === hit.id;
      canvas.style.cursor = gizmo.axis || mine ? 'move' : hit ? 'pointer' : '';
    };
    // Ahead of the handles' own listeners, so they are already off when they look.
    canvas.addEventListener('pointerdown', bodyFirst, { capture: true });
    canvas.addEventListener('pointermove', bodyFirst, { capture: true });
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('pointermove', onHover);

    return () => {
      canvas.removeEventListener('pointerdown', bodyFirst, { capture: true });
      canvas.removeEventListener('pointermove', bodyFirst, { capture: true });
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointermove', onHover);
      tools.dispose();
      three.current?.look?.dispose();
      day.dispose();
      gizmo.detach();
      gizmo.dispose();
      disposeGroup(props);
      disposeGroup(building);
      disposeGroup(picked);
      observer.disconnect();
      controls.dispose();
      for (const face of three.current?.faces ?? []) face.texture.dispose();
      disposeGroup(walls);
      disposeGroup(furniture);
      disposeGroup(extras);
      renderer.dispose();
      three.current = null;
    };
  }, []);

  // Logos decode asynchronously; the faces redraw once they have.
  useEffect(() => {
    let live = true;
    void loadLayerLogos(layers).then((map) => {
      if (!live) return;
      logos.current = map;
      setLogosReady((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [layers]);

  const animated = effect.kind !== 'none' || layers.some((l) => l.logo && l.logoSpin);

  const paintFace = useCallback(
    (face: { layer: Layer; canvas: HTMLCanvasElement; scale: number }, timeMs: number) => {
      const ctx = face.canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(face.scale, 0, 0, face.scale, 0, 0);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, face.canvas.width / face.scale, face.canvas.height / face.scale);
      renderLayerFace(ctx, canvasSettings, face.layer, {
        effect: effect.kind !== 'none' ? effect : undefined,
        timeMs,
        logo: logos.current.get(face.layer.id),
      });
    },
    [canvasSettings, effect]
  );

  const { width: mapWidth, height: mapHeight } = canvasSettings;
  useEffect(() => {
    lastLive = liveSettings;
    look.current.over.value = liveSettings.over;
    if (!live.source) return;
    const { width, height } = live.source;
    const part = mapInPicture(liveSettings.framing, live.source, { width: mapWidth, height: mapHeight }, liveSettings.custom);
    look.current.part.value.set(part.x / width, part.y / height, part.width / width, part.height / height);
  }, [live.source, liveSettings, mapWidth, mapHeight]);

  // The walls, rebuilt whenever anything about them changes.
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    // A live face holds its drawing out of disposeGroup's sight.
    for (const face of t.faces) face.texture.dispose();
    disposeGroup(t.walls);
    t.walls.clear();
    disposeGroup(t.furniture);
    t.furniture.clear();
    t.faces = [];

    const anisotropy = t.renderer.capabilities.getMaxAnisotropy();
    // An animated face is redrawn every frame, so it is drawn smaller.
    const faceMax = animated ? Math.min(2048, t.maxTexture) : t.maxTexture;
    const sides = new THREE.MeshStandardMaterial({ color: SIDES, roughness: 0.8, side: THREE.DoubleSide });

    layers.forEach((layer, i) => {
      const solid = solids[i];
      const rect = layerRect(layer);

      const scale = Math.min(1, faceMax / Math.max(rect.width, rect.height));
      const faceCanvas = makeCanvas(rect.width * scale, rect.height * scale);
      const face = { layer, canvas: faceCanvas, scale };
      paintFace(face, performance.now());
      const faceTexture = new THREE.CanvasTexture(faceCanvas);
      faceTexture.colorSpace = THREE.SRGBColorSpace;
      faceTexture.anisotropy = anisotropy;

      const tile = rearTile(layer.cols, layer.rows, t.maxTexture);
      const rearCanvas = makeCanvas(layer.cols * tile, layer.rows * tile);
      const rctx = rearCanvas.getContext('2d');
      if (rctx) drawRear(rctx, layer, rearRuns(layer, overlays), { tile, showData, showPower });
      const rearTexture = new THREE.CanvasTexture(rearCanvas);
      rearTexture.colorSpace = THREE.SRGBColorSpace;
      rearTexture.anisotropy = anisotropy;

      const geometry = wallGeometry(solid);
      if (liveTexture) {
        const uv1 = mapUvs(geometry.getAttribute('uv').array, rect, canvasSettings);
        geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
      }
      const mesh = new THREE.Mesh(geometry, [
        // An LED face makes its own light, so the room's lighting does not shade it.
        liveTexture ? liveMaterial(liveTexture, faceTexture, look.current) : new THREE.MeshBasicMaterial({ map: faceTexture }),
        // The back is lit evenly too: it is a diagram first, and shading half
        // of it into the dark would hide the half someone is looking for.
        new THREE.MeshBasicMaterial({ map: rearTexture }),
        i === 0 ? sides : sides.clone(),
      ]);
      mesh.name = layer.name;
      mesh.userData.layerId = layer.id;
      t.walls.add(mesh);
      t.faces.push({ ...face, texture: faceTexture });
    });

    const bounds = sceneBounds(solids);
    const spanX = bounds.max[0] - bounds.min[0];
    const spanZ = bounds.max[2] - bounds.min[2];
    const size = Math.ceil(Math.max(spanX, spanZ) + 8);
    const grid = new THREE.GridHelper(size, size, 0x4a4c51, 0x2c2d31);
    grid.position.set((bounds.min[0] + bounds.max[0]) / 2, 0, (bounds.min[2] + bounds.max[2]) / 2);
    t.furniture.add(grid);

    // Which side the audience is on. Without it, the top view of a concave
    // wall and a convex one are the same picture turned round.
    const audience = floorLabel('AUDIENCE', Math.max(2.4, spanX * 0.25));
    audience.position.set((bounds.min[0] + bounds.max[0]) / 2, 0.005, bounds.max[2] + 2);
    t.furniture.add(audience);

    const figure = scaleFigure();
    figure.position.set(bounds.min[0] - 0.8, 0, bounds.max[2] + 0.6);
    t.furniture.add(figure);

    // The first build frames the rig; later ones leave the camera where the
    // person put it, so editing a placement does not throw the view about.
    if (!t.framed && solids.length) {
      t.framed = true;
      aimCamera(t, sceneBounds(solids), 'angle', true);
    }
  }, [layers, solids, overlays, showData, showPower, animated, paintFace, logosReady, liveTexture, canvasSettings]);

  // An outline on the screen being placed, so a click shows what it chose.
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    disposeGroup(t.picked);
    t.picked.clear();
    t.picked.matrixAutoUpdate = true;
    const i = layers.findIndex((l) => l.id === placingId);
    if (i < 0 || !solids[i]) return;
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(wallGeometry(solids[i]), 30),
      // Drawn through the walls: the outline has to find a screen that is behind another.
      new THREE.LineBasicMaterial({ color: CHROME.accent, depthTest: false })
    );
    outline.renderOrder = 10;
    t.picked.add(outline);
  }, [layers, solids, placingId]);

  // People, decks and staging.
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    disposeGroup(t.props);
    t.props.clear();
    for (const prop of stageProps) {
      const group = propModel(prop);
      // The drum kit is scaled as a whole, and the outline must not be scaled with it.
      const holder = new THREE.Group();
      holder.add(group);
      if (prop.id === propId) {
        const outline = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(prop.width, prop.height, prop.depth).translate(0, prop.height / 2, 0)),
          new THREE.LineBasicMaterial({ color: CHROME.accent, depthTest: false })
        );
        outline.renderOrder = 10;
        outline.name = 'outline';
        holder.add(outline);
      }
      holder.position.set(prop.x, standingHeight(stageProps, prop) + prop.elevation, prop.z);
      holder.rotation.y = THREE.MathUtils.degToRad(prop.rotation);
      holder.userData.propId = prop.id;
      t.props.add(holder);
    }
    // A stage dressed before there is a screen still needs somewhere to look from.
    if (!t.framed && !solids.length && stageProps.length) aimCamera(t, sceneBounds(solids), 'angle', true);
  }, [stageProps, propId, solids]);

  // The venue's geometry, fetched when the map names a different one.
  const venueId = venue?.def.id;
  useEffect(() => {
    if (!venueId) return;
    let live = true;
    let root: THREE.Object3D | null = null;
    void (async () => {
      const found = await findVenue(venueId);
      if (!live) return;
      if (!found) return setVenueState({ id: venueId, state: 'missing' });
      const { geometry } = found;
      if (geometry.kind === 'plan') return setVenueState({ id: venueId, state: 'ready', geometry });
      try {
        root = await readModel(geometry.glb);
        if (!live) return disposeGroup(root);
        const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
        setVenueModel({ id: venueId, root });
        setVenueState({ id: venueId, state: 'ready', geometry, size: [size.x, size.y, size.z] });
      } catch (err) {
        if (live) setVenueState({ id: venueId, state: 'failed', why: err instanceof Error ? err.message : 'That model could not be read.' });
      }
    })();
    return () => {
      live = false;
      if (root) disposeGroup(root);
    };
  }, [venueId, venueTries]);

  // The building itself: redrawn for its layers and scale, only moved for its place.
  const venueDef = venue?.def;
  const venueOpacity = venue?.opacity ?? 1;
  useEffect(() => {
    const t = three.current;
    if (!t || !venueDef || venueState?.state !== 'ready' || venueState.id !== venueDef.id) return;
    const { geometry } = venueState;
    if (geometry.kind === 'plan') {
      const drawn = drawPlan(venueDef, geometry.layers, 1);
      const undress = dress(t, drawn, 'plan');
      return () => {
        undress();
        disposeGroup(drawn);
      };
    }
    if (venueModel?.id !== venueDef.id) return;
    // The model outlives this drawing of it, so it is only taken down, not thrown away.
    return dress(t, drawModel(venueDef, venueModel.root, 1), 'model');
  }, [venueDef, venueState, venueModel]);

  useEffect(() => three.current?.look?.faint(venueOpacity), [venueOpacity, venueDef, venueState, venueModel]);

  const venuePlacement = venue?.placement;
  useEffect(() => {
    const t = three.current;
    if (!t || !venuePlacement) return;
    t.venue.position.set(venuePlacement.x, venuePlacement.elevation, venuePlacement.z);
    t.venue.rotation.set(0, THREE.MathUtils.degToRad(venuePlacement.rotation), 0);
    t.look?.moved();
  }, [venuePlacement]);

  // The handles, on whichever screen or prop is picked.
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    const building = movingVenue ? venue : null;
    const prop = building ? undefined : stageProps.find((p) => p.id === propId);
    const layer = prop || building ? undefined : layers.find((l) => l.id === placingId);
    if (!prop && !layer && !building) {
      t.pivot.userData.holds = undefined;
      t.gizmo.detach();
      return;
    }
    const at = building
      ? building.placement
      : prop
      ? { ...prop, elevation: standingHeight(stageProps, prop) + prop.elevation }
      : placementFor(layer!, fromCanvas);
    t.pivot.position.set(at.x, at.elevation, at.z);
    t.pivot.rotation.set(0, THREE.MathUtils.degToRad(at.rotation), 0);
    t.pivot.userData.holds = building
      ? { kind: 'venue', id: building.def.id }
      : prop ? { kind: 'prop', id: prop.id } : { kind: 'screen', id: layer!.id };
    t.gizmo.setMode(handles);
    // Everything here stands upright, so the only turn is in plan.
    t.gizmo.showX = t.gizmo.showZ = handles === 'translate';
    t.gizmo.attach(t.pivot);
  }, [stageProps, propId, layers, placingId, fromCanvas, handles, movingVenue, venue]);

  // Supports and audience, on their own so switching either off is instant.
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    disposeGroup(t.extras);
    t.extras.clear();

    if (showSupports) {
      const plate = { width: support.plateWidth, depth: support.plateFront + support.plateBack };
      for (const rig of rigs) t.extras.add(rigObjects(rig, support.trussDepth, plate));
      for (const rig of sharedRigs) t.extras.add(sharedRigObjects(rig, support.trussDepth));
    }

    if (showAudience && zone) {
      const width = zone.maxX - zone.minX;
      const depth = zone.furthestZ - zone.nearestZ;
      const centreX = (zone.minX + zone.maxX) / 2;
      if (depth > 0.01) {
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(width, depth),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(centreX, 0.003, (zone.nearestZ + zone.furthestZ) / 2);
        t.extras.add(floor);
      }
      // The front and back of the audience, as lines across the floor with
      // their distances, and a viewer standing at each.
      for (const [z, words] of [
        [zone.nearestZ, `NEAREST ${audience.nearestM} m`],
        [zone.furthestZ, `FURTHEST ${audience.furthestM} m`],
      ] as const) {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(width, 0.06),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(centreX, 0.004, z);
        t.extras.add(line);
        const label = floorLabel(words, Math.max(2.4, width * 0.18));
        label.position.set(zone.minX + Math.max(2.4, width * 0.18) / 2 + 0.3, 0.005, z + 0.5);
        t.extras.add(label);
        // To one side, so a viewer does not stand in the eye-line of the views
        // taken from their own row.
        const viewer = scaleFigure();
        viewer.position.set(zone.minX + 0.6, 0, z);
        t.extras.add(viewer);
      }
    }
  }, [rigs, sharedRigs, zone, showSupports, showAudience, support, audience]);

  // Daylight and its floor, sized to all there is, and which of it throws a shadow.
  useEffect(() => {
    const t = three.current;
    if (!t) return;
    const all = new THREE.Box3();
    for (const part of [t.walls, t.props, t.extras, t.venue]) all.expandByObject(part);
    t.day.fit(all);
    for (const part of [t.walls, t.props, t.extras, t.furniture]) {
      part.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const flat = [mesh.material].flat().every((m) => m.transparent);
        mesh.castShadow = !flat;
        mesh.receiveShadow = !flat;
      });
    }
    t.renderer.shadowMap.needsUpdate = true;
  }, [layers, solids, stageProps, propId, rigs, sharedRigs, showSupports, showAudience, venueDef, venuePlacement, venueState, venueModel, overlays, liveTexture, animated]);

  // The render loop. Faces are repainted only when something on them moves.
  useEffect(() => {
    let frame = 0;
    let lastPaint = 0;
    let lastShadow = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const t = three.current;
      if (!t) return;

      if (t.flight) {
        const { from, to, target, fromTarget, start } = t.flight;
        const k = Math.min(1, (now - start) / 450);
        const ease = 1 - Math.pow(1 - k, 3);
        t.camera.position.lerpVectors(from, to, ease);
        t.controls.target.lerpVectors(fromTarget, target, ease);
        if (k >= 1) t.flight = null;
      }
      t.controls.update();

      if (animated && now - lastPaint > 33) {
        lastPaint = now;
        for (const face of t.faces) {
          paintFace(face, now);
          face.texture.needsUpdate = true;
        }
      }
      if (now - lastShadow > 100 && t.gizmo.dragging) {
        lastShadow = now;
        t.renderer.shadowMap.needsUpdate = true;
      }
      t.look?.see(t.camera, t.controls.target);
      t.renderer.render(t.scene, t.camera);
      t.tools.place();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animated, paintFace]);

  const flyTo = (next: View) => {
    if (three.current) aimCamera(three.current, sceneBounds(solids), next, false, zone);
    setView(next);
  };

  /*
   * The keyboard path round the wall, since dragging is the only other one:
   * arrows orbit, + and − zoom, and the view buttons jump to the five views.
   */
  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = three.current;
    if (!t) return;
    const offset = t.camera.position.clone().sub(t.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    const step = (15 * Math.PI) / 180;
    if (propId && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      useEditor.getState().removeProp(propId);
      setPropId(null);
      return;
    }
    if (e.key === 'ArrowLeft') spherical.theta -= step;
    else if (e.key === 'ArrowRight') spherical.theta += step;
    else if (e.key === 'ArrowUp') spherical.phi = Math.max(0.05, spherical.phi - step);
    else if (e.key === 'ArrowDown') spherical.phi = Math.min(Math.PI - 0.05, spherical.phi + step);
    else if (e.key === '+' || e.key === '=') spherical.radius *= 0.85;
    else if (e.key === '-' || e.key === '_') spherical.radius /= 0.85;
    else return;
    e.preventDefault();
    t.flight = null;
    t.camera.position.copy(t.controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
  };

  const snapshot = () => {
    const t = three.current;
    if (!t) return;
    // Drawn and read in the same task, so the buffer has not been cleared yet.
    // The outline and handles are for editing, not for the picture.
    const marks = [t.picked, t.gizmo.getHelper(), ...t.props.children.flatMap((g) => g.children.filter((c) => c.name === 'outline'))];
    const shown = marks.map((m) => m.visible);
    marks.forEach((m) => { m.visible = false; });
    t.renderer.render(t.scene, t.camera);
    marks.forEach((m, i) => { m.visible = shown[i]; });
    t.renderer.domElement.toBlob((blob) => {
      if (!blob) {
        setError('The snapshot could not be encoded as a PNG. Try a smaller window.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${name.replace(/[^a-z0-9-_]+/gi, '_') || 'map'}_3d_${view}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, 'image/png');
  };

  const showVenue = () => {
    const t = three.current;
    if (!t) return;
    t.venue.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(t.venue);
    if (!box.isEmpty()) aimCamera(t, { min: box.min.toArray(), max: box.max.toArray() }, 'angle', false);
  };

  const placing = layers.find((l) => l.id === placingId) ?? null;
  const pickedProp = stageProps.find((p) => p.id === propId) ?? null;
  const stageBounds = sceneBounds(solids);
  const pickProp = (id: string | null) => {
    setMovingVenue(false);
    setPropId(id);
    if (id) setPlacingId(null);
  };

  const assumedDepth = layers.filter((_, i) => solids[i]?.depthAssumed);

  return (
    <Dialog
      title="3D view"
      onClose={onClose}
      full
      actions={
        <>
        <button className="btn btn--quiet" type="button" onClick={undo} disabled={!canUndo}>Undo</button>
        <button className="btn btn--quiet" type="button" onClick={redo} disabled={!canRedo}>Redo</button>
        <button className="btn btn--secondary" type="button" onClick={snapshot} disabled={!layers.length || !!error}>
          Save PNG
        </button>
        </>
      }
    >
      <div className="viewer3d">
        <div className="viewer3d__stage" ref={host}>
          <canvas
            ref={canvasRef}
            className="viewer3d__canvas"
            tabIndex={0}
            role="img"
            aria-label={`The screens in 3D, seen from ${VIEW_WORDS[view]}. Drag or use the arrow keys to turn round them, plus or minus to zoom, and click a screen or a prop to select it.`}
            onKeyDown={onKeyDown}
          />
          <div ref={overRef} className="viewer3d__over" aria-hidden="true" />
          {error && (
            <p className="banner banner--danger viewer3d__message" role="alert">{error}</p>
          )}
          {!error && !layers.length && (
            <p className="viewer3d__message">Add a screen, or show a hidden one, to see it here.</p>
          )}
        </div>

        <aside className="viewer3d__panel" aria-label="3D view settings">
          <div className="seg" role="radiogroup" aria-label="Look from">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                role="radio"
                aria-checked={view === v.value}
                onClick={() => flyTo(v.value)}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="seg" role="radiogroup" aria-label="Look from the audience">
            {EYE_VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                role="radio"
                aria-checked={view === v.value}
                disabled={!zone}
                onClick={() => flyTo(v.value)}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="note">
            Drag to turn round the rig, scroll or pinch to zoom, right-drag or two fingers to slide. The figure is 1.8 m tall.
          </p>

          <div ref={toolsRef} />

          <section>
            <h4 className="viewer3d__heading">Handles</h4>
            <div className="seg" role="radiogroup" aria-label="What the handles do">
              {([['translate', 'Move'], ['rotate', 'Turn']] as const).map(([mode, label]) => (
                <button key={mode} type="button" role="radio" aria-checked={handles === mode} onClick={() => setHandles(mode)}>
                  {label}
                </button>
              ))}
            </div>
            <p className="note">
              {movingVenue && venue
                ? `The handles move ${venue.def.name} round the rig.`
                : pickedProp
                ? `${propLabel(stageProps, pickedProp)} is picked. Drag it across the floor, or use its handles.`
                : placing
                  ? `${placing.name} is picked. Its handles move it in the room only: the pixel map and its exports stay as they are.`
                  : 'Click a screen or anything on the stage to pick it, then drag its handles.'}
            </p>
          </section>

          <LiveVideoSection
            live={live}
            map={canvasSettings}
            settings={liveSettings}
            onChange={(patch) => setLiveSettings((s) => ({ ...s, ...patch }))}
          />

          <VenueSection loaded={venueState} moving={movingVenue} onMove={setMovingVenue} onShowAll={showVenue} onAdopt={() => setVenueTries((n) => n + 1)} />

          <StagePropsSection
            pickedId={propId}
            onPick={pickProp}
            spot={{ x: (stageBounds.min[0] + stageBounds.max[0]) / 2, z: stageBounds.max[2] + 1.5 }}
          />

          <section>
            <h4 className="viewer3d__heading">On the back</h4>
            <label className="checkbox">
              <input type="checkbox" checked={showData} onChange={(e) => setShowData(e.target.checked)} />
              Data runs and ports
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={showPower} onChange={(e) => setShowPower(e.target.checked)} />
              Power circuits
            </label>
            <p className="note">
              Drawn as a technician sees it from behind, so the first column is on the right. The chains are the
              ones on the pick list{layers.some((l) => l.cablingPlan === 'custom') ? ', including the ones drawn by hand' : ''}.
              The uprights stand in front of it; switch them off below to read it clearly.
            </p>
          </section>

          <section>
            <h4 className="viewer3d__heading">Where each screen stands</h4>
            <label className="field">
              <span>Screen</span>
              <select
                className="input"
                value={placing?.id ?? ''}
                onChange={(e) => {
                  setPlacingId(e.target.value || null);
                  setPropId(null);
                  setMovingVenue(false);
                  if (e.target.value) useEditor.getState().setSelection([e.target.value]);
                }}
              >
                <option value="">Choose a screen…</option>
                {layers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
            {!placing && <p className="note">Or click a screen in the view.</p>}

            {placing && <StagePlacementFields layer={placing} />}
          </section>

          {placing && (
            <section>
              <h4 className="viewer3d__heading">Size and shape of {placing.name}</h4>
              <div className="grid2"><ScreenSizeFields layer={placing} /></div>
              <ShapeSection layer={placing} />
            </section>
          )}

          <section>
            <h4 className="viewer3d__heading">What holds it up</h4>
            <label className="checkbox">
              <input type="checkbox" checked={showSupports} onChange={(e) => setShowSupports(e.target.checked)} />
              {support.mode === 'hanging' ? 'Flying beam and hang points' : 'Uprights, baseplates and ballast'}
            </label>
            <div className="grid2"><SupportFields /></div>
            {supports.map((r, i) => (
              <p key={r.layerId} className="note">
                <strong>{layers[i]?.name}:</strong>{' '}
                {r.unavailable
                  ? r.unavailable
                  : r.ground
                    ? `${r.ground.uprights} upright${r.ground.uprights === 1 ? '' : 's'} at ${r.ground.spacing.toFixed(2)} m, ${Math.round(r.ground.ballastNeededPerUpright)} kg on each plate${r.ground.passes ? '' : ', and it does not hold at the wind set'}.`
                    : r.hanging && onShared.has(r.layerId)
                      ? `on a shared truss with ${trusses.find((t) => t.walls.some((w) => w.layerId === r.layerId))!.walls.filter((w) => w.layerId !== r.layerId).map((w) => w.name).join(', ')}.`
                    : r.hanging
                      ? `${r.hanging.points} hang points at ${Math.round(r.hanging.loadPerPointKg)} kg each.`
                      : ''}
              </p>
            ))}
            {trusses.map((t) => (
              <p key={t.id} className="note">
                <strong>Shared truss, {t.lengthM.toFixed(2)} m:</strong>{' '}
                {t.points.length} hang points, the worst carrying {Math.round(t.maxPointLoadKg)} kg.
              </p>
            ))}
            <p className="note">
              The same settings as Reports, Support structure, which has the full figures.
              {solids.some((_, i) => layers[i]?.shape && layers[i].shape!.kind !== 'flat')
                ? ' A curved wall is assessed as flat there, so its uprights are the flat answer laid along the curve.'
                : ''}
            </p>
          </section>

          <section>
            <h4 className="viewer3d__heading">The audience</h4>
            <label className="checkbox">
              <input type="checkbox" checked={showAudience} onChange={(e) => setShowAudience(e.target.checked)} />
              Nearest and furthest viewers
            </label>
            <div className="grid2">
              <label className="field">
                <span>Nearest viewer (m)</span>
                <NumberInput min={0.1} step={0.5} value={audience.nearestM} onChange={(nearestM) => setAudience({ nearestM })} />
              </label>
              <label className="field">
                <span>Furthest viewer (m)</span>
                <NumberInput min={0.1} step={1} value={audience.furthestM} onChange={(furthestM) => setAudience({ furthestM })} />
              </label>
            </div>
            <p className="note">
              Measured from the front of the rig, and shared with the Viewing section. Front
              row and Back row look from a standing viewer&rsquo;s eye, 1.6 m up.
            </p>
          </section>

          {assumedDepth.length > 0 && (
            <p className="note">
              {assumedDepth.map((l) => l.name).join(', ')}: the datasheet gives no depth, so the cabinets are drawn{' '}
              {ASSUMED_DEPTH_MM} mm deep.
            </p>
          )}
        </aside>
      </div>
    </Dialog>
  );
}
