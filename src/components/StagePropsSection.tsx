'use client';

import { useEditor } from '@/state/store';
import {
  PROP_GROUPS,
  PROP_KINDS,
  clearSpot,
  djSetup,
  makeProp,
  propLabel,
  type StageProp,
  type StagePropKind,
} from '@/lib/stageProps';
import NumberInput from './NumberInput';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** People, decks, risers and gear: add one, pick one, and set where it stands and how big it is. */
export default function StagePropsSection({
  pickedId,
  onPick,
  spot,
}: {
  pickedId: string | null;
  onPick: (id: string | null) => void;
  /** Where a new prop goes if nothing is there yet. */
  spot: { x: number; z: number };
}) {
  const props = useEditor((s) => s.stageProps);
  const addProps = useEditor((s) => s.addProps);
  const updateProp = useEditor((s) => s.updateProp);
  const removeProp = useEditor((s) => s.removeProp);
  const picked = props.find((p) => p.id === pickedId) ?? null;

  const add = (what: string) => {
    if (!what) return;
    const kinds = what === 'dj-setup' ? null : (what as StagePropKind);
    const at = clearSpot(props, kinds ? PROP_KINDS[kinds].width : 4, spot.x, spot.z);
    const added = kinds ? [makeProp(kinds, at)] : djSetup(at.x, at.z);
    addProps(added);
    onPick(added[0].id);
  };

  const duplicate = (prop: StageProp) => {
    const at = clearSpot(props, prop.width, prop.x + prop.width + 0.2, prop.z);
    const copy = { ...makeProp(prop.kind), ...prop, ...at, id: makeProp(prop.kind).id };
    addProps([copy]);
    onPick(copy.id);
  };

  const field = (label: string, key: keyof Omit<StageProp, 'id' | 'kind'>, min: number, max: number, step = 0.1) =>
    picked && (
      <label className="field">
        <span>{label}</span>
        <NumberInput
          min={min}
          max={max}
          step={step}
          value={round2(picked[key])}
          onChange={(v) => updateProp(picked.id, { [key]: v })}
        />
      </label>
    );

  return (
    <section>
      <h4 className="viewer3d__heading">People, decks and staging</h4>
      <label className="field">
        <span>Add to the stage</span>
        <select className="input" value="" onChange={(e) => add(e.target.value)}>
          <option value="">Choose what to add…</option>
          <option value="dj-setup">DJ set-up: riser, decks and DJ</option>
          {PROP_GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {Object.entries(PROP_KINDS)
                .filter(([, spec]) => spec.group === group)
                .map(([kind, spec]) => <option key={kind} value={kind}>{spec.label}</option>)}
            </optgroup>
          ))}
        </select>
      </label>

      {props.length > 0 && (
        <label className="field">
          <span>On the stage</span>
          <select className="input" value={picked?.id ?? ''} onChange={(e) => onPick(e.target.value || null)}>
            <option value="">Choose one to change…</option>
            {props.map((p) => <option key={p.id} value={p.id}>{propLabel(props, p)}</option>)}
          </select>
        </label>
      )}

      {picked && (
        <>
          <div className="grid2">
            {field('Across (m)', 'x', -500, 500)}
            {field('Forward (m)', 'z', -500, 500)}
            {field('Raised (m)', 'elevation', 0, 100)}
            {field('Turn (°)', 'rotation', -360, 360, 5)}
            {!PROP_KINDS[picked.kind].heightOnly && field('Width (m)', 'width', 0.05, 100)}
            {field('Height (m)', 'height', 0.05, 100)}
            {!PROP_KINDS[picked.kind].heightOnly && field('Depth (m)', 'depth', 0.05, 100)}
          </div>
          <div className="btn-row">
            <button className="btn btn--secondary" type="button" onClick={() => duplicate(picked)}>Duplicate</button>
            <button
              className="btn btn--quiet"
              type="button"
              onClick={() => {
                removeProp(picked.id);
                onPick(null);
              }}
            >
              Remove
            </button>
          </div>
          {!PROP_KINDS[picked.kind].platform && (
            <p className="note">Raised is measured from what it stands on: put it over a riser or a box and it stands on top.</p>
          )}
        </>
      )}
      <p className="note">For the picture only. Nothing here is on the pixel map or in the weights.</p>
    </section>
  );
}
