'use client';

import { useEditor } from '@/state/store';
import { CF_PRESETS, TRUSS_PRESETS, type SupportMode } from '@/lib/support';
import NumberInput from './NumberInput';

export const SUPPORT_MODES: Array<{ value: SupportMode; label: string; blurb: string }> = [
  {
    value: 'truss-baseplates',
    label: 'Truss and baseplates',
    blurb:
      'Vertical truss uprights, each on its own ballasted baseplate, with the screen on the front face.',
  },
  {
    value: 'ground-support',
    label: 'Ground support system',
    blurb:
      'Modelled the same way — ballasted uprights carrying the screen. A proprietary system is signed off against its own load data, so treat this as a sanity check on the ballast, not a design.',
  },
  {
    value: 'hanging',
    label: 'Hanging / flown',
    blurb:
      'Flown from rigging points. Works out how many points the weight and spacing need, and checks the column height against the panel’s own hanging rating.',
  },
];

/** How the rig is held up. The support report and the 3D view both show these, on the same settings. */
export default function SupportFields() {
  const support = useEditor((s) => s.support);
  const setSupport = useEditor((s) => s.setSupport);
  const ballasted = support.mode !== 'hanging';

  return (
    <>
              <label className="field">
                <span>Support</span>
                <select
                  className="input"
                  value={support.mode}
                  onChange={(e) => setSupport({ mode: e.target.value as SupportMode })}
                >
                  {SUPPORT_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </label>

              {ballasted ? (
                <>
                  <label className="field">
                    <span>Truss</span>
                    <select
                      className="input"
                      value={support.trussDepth}
                      onChange={(e) => {
                        const preset = TRUSS_PRESETS.find((p) => p.depth === Number(e.target.value));
                        if (preset) setSupport({ trussDepth: preset.depth!, trussLinearMass: preset.value });
                      }}
                    >
                      {TRUSS_PRESETS.map((p) => (
                        <option key={p.label} value={p.depth}>{p.label} · {p.value} kg/m</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Upright height (m)</span>
                    <NumberInput step="0.5" min={1} value={support.trussHeight}
                      onChange={(trussHeight) => setSupport({ trussHeight })} />
                  </label>
                  <label className="field">
                    <span>Screen bottom (m)</span>
                    <NumberInput step="0.1" min={0} value={support.wallBottom}
                      onChange={(wallBottom) => setSupport({ wallBottom })} />
                  </label>
                  <label className="field">
                    <span>Plate front / back (m)</span>
                    <NumberInput step="0.1" min={0.1} max={5} value={support.plateFront}
                      onChange={(reach) => setSupport({ plateFront: reach, plateBack: reach })} />
                  </label>
                  <label className="field">
                    <span>Plate width (m)</span>
                    <NumberInput step="0.1" min={0.1} value={support.plateWidth}
                      onChange={(plateWidth) => setSupport({ plateWidth })} />
                  </label>
                  <label className="field">
                    <span>Plate mass (kg)</span>
                    <NumberInput step="5" min={0} value={support.plateMass}
                      onChange={(plateMass) => setSupport({ plateMass })} />
                  </label>
                  <label className="field">
                    <span>Ballast per plate (kg)</span>
                    <NumberInput step="25" min={0} value={support.ballastMass}
                      onChange={(ballastMass) => setSupport({ ballastMass })} />
                  </label>
                  <label className="field">
                    <span>Design wind (m/s)</span>
                    <NumberInput step="1" min={0} value={support.windSpeed}
                      onChange={(windSpeed) => setSupport({ windSpeed })} />
                  </label>
                  <label className="field">
                    <span>Force coefficient</span>
                    <select className="input" value={support.forceCoefficient}
                      onChange={(e) => setSupport({ forceCoefficient: Number(e.target.value) })}>
                      {CF_PRESETS.map((p) => <option key={p.label} value={p.value}>{p.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Safety factor</span>
                    <NumberInput step="0.1" min={1} value={support.safetyFactor}
                      onChange={(safetyFactor) => setSupport({ safetyFactor })} />
                  </label>
                  <label className="field">
                    <span>Max upright spacing (m)</span>
                    <NumberInput step="0.5" min={0.5} value={support.maxSpacing}
                      onChange={(maxSpacing) => setSupport({ maxSpacing })} />
                  </label>
                </>
              ) : (
                <>
                  <label className="field">
                    <span>Point capacity (kg)</span>
                    <NumberInput step="50" min={1} value={support.pointCapacityKg}
                      onChange={(pointCapacityKg) => setSupport({ pointCapacityKg })} />
                  </label>
                  <label className="field">
                    <span>Max point spacing (m)</span>
                    <NumberInput step="0.5" min={0.5} value={support.maxPointSpacing}
                      onChange={(maxPointSpacing) => setSupport({ maxPointSpacing })} />
                  </label>
                  <label className="checkbox">
                    <input type="checkbox" checked={support.shareTruss}
                      onChange={(e) => setSupport({ shareTruss: e.target.checked })} />
                    <span>Screens in line share one truss</span>
                  </label>
                  {support.shareTruss && (
                    <>
                      <label className="field">
                        <span>Join across gaps up to (m)</span>
                        <NumberInput step="0.5" min={0} value={support.shareTrussMaxGap}
                          onChange={(shareTrussMaxGap) => setSupport({ shareTrussMaxGap })} />
                      </label>
                      <label className="field">
                        <span>Truss</span>
                        <select
                          className="input"
                          value={support.trussDepth}
                          onChange={(e) => {
                            const preset = TRUSS_PRESETS.find((p) => p.depth === Number(e.target.value));
                            if (preset) setSupport({ trussDepth: preset.depth!, trussLinearMass: preset.value });
                          }}
                        >
                          {TRUSS_PRESETS.map((p) => (
                            <option key={p.label} value={p.depth}>{p.label} · {p.value} kg/m</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                </>
              )}
    </>
  );
}
