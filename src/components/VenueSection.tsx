'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '@/state/store';
import { canSaveToFeed, saveToFeed } from '@/lib/venue/feed';
import { packVenue } from '@/lib/venue/file';
import { VENUE_ACCEPT, importVenue, type ImportedVenue } from '@/lib/venue/importVenue';
import { findVenue, forgetVenue, keepVenue, listVenues, rememberSettings } from '@/lib/venue/library';
import { middleOf, planExtent, shownIn } from '@/lib/venue/plan';
import type { LayerUse, VenueDef, VenueGeometry, VenueLayer, VenuePlacement } from '@/lib/venue/types';
import ConfirmDialog from './ConfirmDialog';
import NumberInput from './NumberInput';
import Section from './Section';
import VenueFeed from './VenueFeed';

const round2 = (n: number) => Math.round(n * 100) / 100;

const UNITS = [
  { value: 0.001, label: 'Millimetres' },
  { value: 0.01, label: 'Centimetres' },
  { value: 1, label: 'Metres' },
  { value: 0.0254, label: 'Inches' },
  { value: 0.3048, label: 'Feet' },
];

const USES: Array<{ value: LayerUse; label: string }> = [
  { value: 'lines', label: 'Lines' },
  { value: 'walls', label: 'Walls' },
  { value: 'platform', label: 'Platform' },
  { value: 'hidden', label: 'Hidden' },
];

export type VenueState =
  | { id: string; state: 'missing' }
  | { id: string; state: 'failed'; why: string }
  /** `size` is a model's x, y and z in its own units. */
  | { id: string; state: 'ready'; geometry: VenueGeometry; size?: [number, number, number] };

/** The building: bring one in, get it to size, stand its walls up and put the rig in it. */
export default function VenueSection({
  loaded,
  moving,
  onMove,
  onShowAll,
  onAdopt,
}: {
  loaded: VenueState | null;
  moving: boolean;
  onMove: (on: boolean) => void;
  onShowAll: () => void;
  /** A venue was brought in, perhaps the one already named but missing until now. */
  onAdopt: () => void;
}) {
  const venue = useEditor((s) => s.venue);
  const setVenue = useEditor((s) => s.setVenue);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [kept, setKept] = useState<Array<{ id: string; name: string }>>([]);

  const [sending, setSending] = useState(false);
  /** The settings last saved to the library, so it can say so until something changes. */
  const [sent, setSent] = useState<VenueDef | null>(null);
  const [, feedRead] = useState(0);
  const onFeedRead = useCallback(() => feedRead((n) => n + 1), []);

  const id = venue?.def.id;
  useEffect(() => {
    let live = true;
    void listVenues().then((all) => live && setKept(all));
    return () => { live = false; };
  }, [id, busy]);

  const adopt = (def: VenueDef) => {
    setVenue({ def, placement: { x: 0, z: 0, elevation: 0, rotation: 0 }, opacity: 0.15 });
    onMove(false);
    onAdopt();
  };

  const bringIn = async (get: () => Promise<ImportedVenue>) => {
    setBusy(true);
    setError(null);
    setNotes([]);
    try {
      const { def, geometry, notes: said } = await get();
      try {
        await keepVenue(def, geometry);
      } catch {
        said.push('This browser would not store the venue, so it will be gone when the page closes. Save it as a venue file to keep it.');
      }
      adopt(def);
      setNotes(said);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That file could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const changeDef = (patch: Partial<VenueDef>) => {
    if (!venue) return;
    const def = { ...venue.def, ...patch };
    setVenue({ ...venue, def });
    void rememberSettings(def);
  };
  const changeLayer = (name: string, patch: Partial<VenueLayer>) =>
    changeDef({ layers: venue!.def.layers.map((l) => (l.name === name ? { ...l, ...patch } : l)) });
  const place = (patch: Partial<VenuePlacement>) => venue && setVenue({ ...venue, placement: { ...venue.placement, ...patch } });

  const ready = loaded?.state === 'ready' && loaded.id === id ? loaded : null;
  const def = venue?.def;
  const plan = ready?.geometry.kind === 'plan' ? ready.geometry.layers : null;
  const layerSettings = def?.layers;
  const extent = useMemo(
    () => (plan && layerSettings ? planExtent(plan, shownIn({ layers: layerSettings })) : null),
    [plan, layerSettings]
  );
  const m = def?.metresPerUnit ?? 1;
  const across = (extent ? extent.maxX - extent.minX : ready?.size?.[0] ?? 0) * m;
  const deep = (extent ? extent.maxY - extent.minY : ready?.size?.[def?.zUp ? 1 : 2] ?? 0) * m;
  const tall = (ready?.size?.[def?.zUp ? 2 : 1] ?? 0) * m;

  const saveBack = async (d: VenueDef) => {
    setSending(true);
    setError(null);
    try {
      await saveToFeed(d);
      setSent(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The corrections could not be saved.');
    } finally {
      setSending(false);
    }
  };

  const saveFile = async () => {
    const found = def && (await findVenue(def.id));
    if (!def || !found) return setError('The drawing for this venue is not in this browser, so there is nothing to save.');
    download(new Blob([JSON.stringify(packVenue(def, found.geometry))], { type: 'application/json' }), 'venue.json');
  };

  const download = (blob: Blob, ending: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${def!.name.replace(/[^a-z0-9-_]+/gi, '_') || 'venue'}.${ending}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  /** Where it stands here, so it lands in the same place round the same stage. */
  const saveMvr = async () => {
    if (!venue || !ready) return;
    setError(null);
    try {
      const [{ drawModel, drawPlan, readModel }, { mvrOf, objectsIn }] = await Promise.all([import('@/lib/venue/draw'), import('@/lib/venue/mvr')]);
      const { def: d, placement: at } = venue;
      const g = ready.geometry;
      const drawn = g.kind === 'plan' ? drawPlan(d, g.layers, 1) : drawModel(d, await readModel(g.glb), 1);
      drawn.position.set(at.x, at.elevation, at.z);
      drawn.rotation.y = (at.rotation * Math.PI) / 180;
      const objects = objectsIn(drawn);
      if (!objects.length) return setError('An MVR holds solid things only. Set a layer as walls or a platform first.');
      download(new Blob([mvrOf(d.name, d.id, objects)], { type: 'application/octet-stream' }), 'mvr');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The MVR could not be made.');
    }
  };

  const others = kept.filter((k) => k.id !== id);

  return (
    <section>
      <h4 className="viewer3d__heading">The venue</h4>
      {!venue && (
        <p className="note">
          Bring in the building as a DWG or DXF plan, or a GLB model or phone scan, to see the rig standing in it.
        </p>
      )}
      <div className="btn-row">
        <button className="btn btn--secondary" type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Reading it…' : venue ? 'Import another…' : 'Import a venue…'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={VENUE_ACCEPT}
          hidden
          aria-label="Venue file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void bringIn(async () => importVenue(file.name, await file.arrayBuffer()));
          }}
        />
      </div>
      {others.length > 0 && (
        <label className="field">
          <span>Kept in this browser</span>
          <select
            className="input"
            value=""
            onChange={async (e) => {
              const found = await findVenue(e.target.value);
              setError(found ? null : 'That venue could not be read from this browser.');
              setNotes([]);
              if (found) adopt(found.def);
            }}
          >
            <option value="">Use one you have…</option>
            {others.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </label>
      )}
      <VenueFeed busy={busy} onPick={bringIn} onRead={onFeedRead} />
      {error && <p className="note note--warn" role="alert">{error}</p>}
      {notes.map((n) => <p key={n} className="note note--warn">{n}</p>)}

      {venue && def && (
        <>
          {loaded?.id === id && loaded?.state === 'missing' && (
            <p className="note note--warn">
              The drawing for {def.name} is not in this browser. Import {def.fileName || 'it'} again to see it.
            </p>
          )}
          {loaded?.id === id && loaded?.state === 'failed' && <p className="note note--warn">{loaded.why}</p>}

          <label className="field">
            <span>Name</span>
            <input className="input" value={def.name} onChange={(e) => changeDef({ name: e.target.value })} />
          </label>
          <div className="grid2">
            <label className="field">
              <span>Drawn in</span>
              <select className="input" value={UNITS.some((u) => u.value === m) ? m : ''} onChange={(e) => changeDef({ metresPerUnit: Number(e.target.value) })}>
                {!UNITS.some((u) => u.value === m) && <option value="">Set by width</option>}
                {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </label>
            {across > 0 && (
              <label className="field">
                <span>Width (m)</span>
                <NumberInput min={0.1} max={5000} step={0.1} value={round2(across)} onChange={(w) => changeDef({ metresPerUnit: (m * w) / across })} />
              </label>
            )}
          </div>
          {ready && (
            <p className="note">
              {across.toFixed(2)} m wide and {deep.toFixed(2)} m deep{tall > 0 ? `, ${tall.toFixed(2)} m tall` : ''}. If you know one
              real size, type the width and the rest follows.
            </p>
          )}
          {def.kind === 'model' && (
            <label className="checkbox">
              <input type="checkbox" checked={def.zUp} onChange={(e) => changeDef({ zUp: e.target.checked })} />
              It is lying on its back: stand it up
            </label>
          )}

          <div className="grid2">
            <label className="field">
              <span>Across (m)</span>
              <NumberInput min={-5000} max={5000} step={0.1} value={round2(venue.placement.x)} onChange={(x) => place({ x })} />
            </label>
            <label className="field">
              <span>Forward (m)</span>
              <NumberInput min={-5000} max={5000} step={0.1} value={round2(venue.placement.z)} onChange={(z) => place({ z })} />
            </label>
            <label className="field">
              <span>Floor level (m)</span>
              <NumberInput min={-200} max={200} step={0.1} value={round2(venue.placement.elevation)} onChange={(elevation) => place({ elevation })} />
            </label>
            <label className="field">
              <span>Turn (°)</span>
              <NumberInput min={-360} max={360} step={5} value={round2(venue.placement.rotation)} onChange={(rotation) => place({ rotation })} />
            </label>
          </div>
          <p className="note">
            This moves the building round the rig. If the screens stand on a stage 1.2 m high, set the floor level to −1.2.
          </p>
          <label className="checkbox">
            <input type="checkbox" checked={moving} onChange={(e) => onMove(e.target.checked)} />
            Move it with the handles
          </label>
          <label className="field">
            <span>How much shows of a wall in the way</span>
            <input
              className="input"
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={venue.opacity}
              onChange={(e) => setVenue({ ...venue, opacity: Number(e.target.value) }, false)}
            />
          </label>

          {def.layers.length > 0 && (
            <Section id="venue-layers" title="Layers" hint={`${def.layers.length} in the drawing`} defaultOpen>
              {def.layers.map((l) => (
                <div key={l.name} className="grid2">
                  <label className="field">
                    <span>{l.name}</span>
                    <select className="input" value={l.use} onChange={(e) => changeLayer(l.name, { use: e.target.value as LayerUse })}>
                      {USES.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                    </select>
                  </label>
                  {(l.use === 'walls' || l.use === 'platform') && (
                    <label className="field">
                      <span>Height (m)</span>
                      <NumberInput min={0.01} max={200} step={0.1} value={l.height} onChange={(height) => changeLayer(l.name, { height })} />
                    </label>
                  )}
                </div>
              ))}
            </Section>
          )}

          {canSaveToFeed(def.id) && (
            <>
              <div className="btn-row">
                <button className="btn btn--secondary" type="button" disabled={sending || sent === def} onClick={() => void saveBack(def)}>
                  {sending ? 'Saving…' : sent === def ? 'Saved to the library' : 'Save corrections to the library'}
                </button>
              </div>
              <p className="note" role="status">
                {sent === def
                  ? 'Everyone who opens this venue from now on gets it like this.'
                  : 'Its size, layers and middle go to the venue library for everyone. Its name here and where it stands in this map do not.'}
              </p>
            </>
          )}

          <div className="btn-row">
            <button className="btn btn--secondary" type="button" disabled={!ready} onClick={onShowAll}>Show all of it</button>
            {extent && (
              <button className="btn btn--secondary" type="button" onClick={() => changeDef({ origin: middleOf(extent) })}>
                Centre on what is shown
              </button>
            )}
            <button className="btn btn--secondary" type="button" disabled={!ready} onClick={saveFile}>Save as a venue file</button>
            <button className="btn btn--secondary" type="button" disabled={!ready} title="For Light and other software that reads MVR. Lines on the floor are left out." onClick={saveMvr}>Save as MVR</button>
            <button className="btn btn--quiet" type="button" onClick={() => { setVenue(null); onMove(false); setNotes([]); }}>
              Take it out of this map
            </button>
            {loaded?.id === id && loaded?.state === 'missing' ? null : (
              <button
                className="btn btn--quiet"
                type="button"
                onClick={() => setDeleting(true)}
              >
                Delete from this browser
              </button>
            )}
          </div>
          {deleting && (
            <ConfirmDialog
              title="Delete this venue?"
              body={`“${def.name}” will be removed from this browser. Any map that uses it will need the file again.`}
              confirmLabel="Delete it"
              onConfirm={async () => {
                setVenue(null);
                onMove(false);
                await forgetVenue(def.id).catch(() => setError('The browser would not delete it.'));
                setKept(await listVenues());
              }}
              onCancel={() => setDeleting(false)}
            />
          )}
        </>
      )}
    </section>
  );
}
