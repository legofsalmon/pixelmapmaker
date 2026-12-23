'use client';

import { useMemo } from 'react';
import { useEditor } from '@/state/store';
import { contentBounds } from '@/lib/geometry';
import { canvasPlacements, followsCanvas, placementFor } from '@/lib/stage';
import type { Layer } from '@/lib/types';
import NumberInput from './NumberInput';

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Where a screen stands, in metres. In the 3D view and in the screen settings.
 *
 * While the screen follows the canvas, across and off the floor are its
 * canvas position in metres, so changing either here moves it on the map.
 */
export default function StagePlacementFields({ layer }: { layer: Layer }) {
  const layers = useEditor((s) => s.layers);
  const canvas = useEditor((s) => s.canvas);
  const wallBottom = useEditor((s) => s.support.wallBottom);
  const placeOnStage = useEditor((s) => s.placeOnStage);
  const updateLayer = useEditor((s) => s.updateLayer);
  const commit = useEditor((s) => s.commit);
  const fitCanvasToContent = useEditor((s) => s.fitCanvasToContent);

  const seen = useMemo(() => layers.filter((l) => l.visible || l.id === layer.id), [layers, layer.id]);
  const placement = placementFor(layer, useMemo(() => canvasPlacements(seen, wallBottom), [seen, wallBottom]));
  const follows = followsCanvas(layer);
  const locked = follows && !!layer.locked;
  const alone = follows && seen.length < 2;
  const bounds = contentBounds(seen);
  const offCanvas =
    !!bounds &&
    (bounds.x < 0 || bounds.y < 0 || bounds.x + bounds.width > canvas.width || bounds.y + bounds.height > canvas.height);

  return (
    <>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={follows}
          onChange={(e) => {
            commit();
            // Letting go starts from where it already stands, so nothing jumps.
            // Taking hold again keeps the depth and turn, which the canvas has no say in.
            const turned = placement.z !== 0 || placement.rotation !== 0;
            updateLayer(layer.id, {
              stage: e.target.checked && !turned ? undefined : { ...placement, linked: e.target.checked },
            });
          }}
        />
        <span>Follow the canvas</span>
      </label>
      <div className="grid2">
        {!alone && !locked && (
          <label className="field">
            <span>Across (m)</span>
            <NumberInput min={-500} max={500} step={0.1} value={round2(placement.x)} onChange={(x) => placeOnStage(layer.id, { x })} />
          </label>
        )}
        {!locked && (
          <label className="field">
            <span>Off the floor (m)</span>
            <NumberInput min={0} max={100} step={0.1} value={round2(placement.elevation)} onChange={(elevation) => placeOnStage(layer.id, { elevation })} />
          </label>
        )}
        <label className="field">
          <span>Forward (m)</span>
          <NumberInput min={-500} max={500} step={0.1} value={round2(placement.z)} onChange={(z) => placeOnStage(layer.id, { z })} />
        </label>
        <label className="field">
          <span>Turn (°)</span>
          <NumberInput min={-180} max={180} step={5} value={round2(placement.rotation)} onChange={(rotation) => placeOnStage(layer.id, { rotation })} />
        </label>
      </div>
      <p className="note">
        Across is measured from the middle of the rig to the audience&rsquo;s right, forward is toward them, and a
        positive turn faces the screen toward stage left.{' '}
        {locked
          ? 'This screen is locked on the canvas, so only its depth and turn can change.'
          : alone
            ? 'A screen on its own is always in the middle.'
            : follows
              ? 'Across and off the floor move the screen on the canvas, and so on the pixel map and its exports. Untick to place it here without moving the map.'
              : 'The pixel map and the export do not move.'}
      </p>
      {follows && offCanvas && (
        <>
          <p className="note note--warn">Part of the rig is now outside the canvas and would be cut off an export.</p>
          <div className="btn-row">
            <button className="btn btn--secondary" type="button" onClick={fitCanvasToContent}>
              Fit canvas to the screens
            </button>
          </div>
        </>
      )}
    </>
  );
}
