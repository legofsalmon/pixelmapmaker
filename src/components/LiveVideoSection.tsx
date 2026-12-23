'use client';

import { useRef } from 'react';
import { FRAMINGS, mapInPicture, sharpness, type Framing } from '@/lib/liveVideo';
import type { useLiveVideo } from '@/lib/useLiveVideo';
import NumberInput from './NumberInput';

export interface LiveSettings {
  framing: Framing;
  custom: { x: number; y: number; width: number; height: number };
  /** 0 to 1: how much of the map's drawing shows over the video. */
  over: number;
}

/** Video from Resolume, or anything else, on the screens. */
export default function LiveVideoSection({
  live,
  map,
  settings,
  onChange,
}: {
  live: ReturnType<typeof useLiveVideo>;
  map: { width: number; height: number };
  settings: LiveSettings;
  onChange: (patch: Partial<LiveSettings>) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const { source, inputs, busy, error } = live;
  const part = source && mapInPicture(settings.framing, source, map, settings.custom);
  const [across, down] = part ? sharpness(part, map) : [1, 1];
  const size = (s: { width: number; height: number }) => `${s.width} × ${s.height}`;
  const spills = part && (part.x < -0.5 || part.y < -0.5 || part.x + part.width > source.width + 0.5 || part.y + part.height > source.height + 0.5);

  return (
    <section>
      <h4 className="viewer3d__heading">Live video</h4>
      {!source && (
        <p className="note">
          Play Resolume, or any other video, on the screens. Set its composition to {size(map)}, the size of this map.
        </p>
      )}
      <div className="btn-row">
        <button className="btn btn--secondary" type="button" disabled={busy} onClick={() => void live.openInput()}>
          NDI or capture input
        </button>
        <button className="btn btn--secondary" type="button" disabled={busy} onClick={() => void live.openWindow()}>
          Share a window…
        </button>
        <button className="btn btn--secondary" type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
          Play a file…
        </button>
        {(source || busy) && (
          <button className="btn btn--quiet" type="button" onClick={live.stop}>{source ? 'Stop the video' : 'Cancel'}</button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          hidden
          aria-label="Video file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void live.openFile(file);
          }}
        />
      </div>
      {busy && <p className="note" role="status">Waiting for a picture…</p>}
      {error && <p className="note note--warn" role="alert">{error}</p>}
      {!source && (
        <p className="note">
          For NDI, install the free NDI Tools, open Virtual Input on a Mac or Webcam on Windows, and choose Resolume in
          it. For Syphon or Spout, use OBS with its virtual camera. A capture card needs nothing else. The video stays
          on this computer.
        </p>
      )}

      {inputs.length > 1 && source?.kind === 'input' && (
        <label className="field">
          <span>Input</span>
          <select className="input" value={source.deviceId ?? ''} disabled={busy} onChange={(e) => void live.openInput(e.target.value)}>
            {inputs.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
      )}

      {source && part && (
        <>
          <p className="note" role="status">{source.label}, {size(source)}. The map is {size(map)}.</p>
          <label className="field">
            <span>The map in the picture is</span>
            <select
              className="input"
              value={settings.framing}
              onChange={(e) => {
                const framing = e.target.value as Framing;
                // By hand starts from what was showing, so there is only a nudge to make.
                const custom = { x: Math.round(part.x), y: Math.round(part.y), width: Math.round(part.width), height: Math.round(part.height) };
                onChange(framing === 'custom' ? { framing, custom } : { framing });
              }}
            >
              {FRAMINGS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </label>
          {settings.framing === 'custom' && (
            <div className="grid2">
              {([['x', 'Left (px)'], ['y', 'Top (px)'], ['width', 'Width (px)'], ['height', 'Height (px)']] as const).map(([key, label]) => (
                <label key={key} className="field">
                  <span>{label}</span>
                  <NumberInput
                    min={key === 'width' || key === 'height' ? 1 : -16384}
                    max={16384}
                    step={1}
                    value={settings.custom[key]}
                    onChange={(v) => onChange({ custom: { ...settings.custom, [key]: Math.round(v) } })}
                  />
                </label>
              ))}
            </div>
          )}
          {spills && <p className="note note--warn">Part of the map is outside the picture, so those pixels are black.</p>}
          {Math.abs(across / down - 1) > 0.01 && (
            <p className="note note--warn">The picture and the map are different shapes, so the video is being squashed to fit.</p>
          )}
          {Math.min(across, down) < 0.99 && (
            <p className="note">
              The map arrives at {Math.round(Math.min(across, down) * 100)}% of its size, so it looks softer here than on the wall.
            </p>
          )}
          <label className="field">
            <span>Show the map over the video</span>
            <input
              className="input"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.over}
              onChange={(e) => onChange({ over: Number(e.target.value) })}
            />
          </label>
          <p className="note">
            Play the exported map PNG in Resolume and the numbers should land on themselves. Keep this window in sight:
            a hidden tab stops drawing.
          </p>
        </>
      )}
    </section>
  );
}
