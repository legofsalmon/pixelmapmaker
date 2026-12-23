'use client';

import { useMemo } from 'react';
import { useEditor } from '@/state/store';
import { planForLayer } from '@/lib/curve';
import { supportForProject } from '@/lib/support';
import { sharedTrusses } from '@/lib/sharedTruss';
import { canvasPlacements, placementFor, wallSolid } from '@/lib/stage';
import SupportFields, { SUPPORT_MODES } from './SupportFields';
import Dialog from './Dialog';

const kg = (n: number) => `${Math.round(n).toLocaleString('en-GB')} kg`;

export default function SupportPanel({ onClose }: { onClose: () => void }) {
  const name = useEditor((s) => s.name);
  const layers = useEditor((s) => s.layers);
  const support = useEditor((s) => s.support);

  const results = useMemo(() => supportForProject(layers, support), [layers, support]);
  /*
   * Which screens stand in line is a question about where they are on the
   * stage, so it is read from the same placements the 3D view draws: a screen
   * turned or set upstage there drops off the shared truss here.
   */
  const trusses = useMemo(() => {
    const fromCanvas = canvasPlacements(layers, support.wallBottom);
    return sharedTrusses(layers, layers.map((l) => wallSolid(l, placementFor(l, fromCanvas))), support);
  }, [layers, support]);
  const onShared = useMemo(() => new Set(trusses.flatMap((t) => t.walls.map((w) => w.layerId))), [trusses]);
  const mode = SUPPORT_MODES.find((m) => m.value === support.mode)!;

  return (
    <Dialog
      title="Support structure"
      onClose={onClose}
      wide
      actions={<button className="btn" type="button" onClick={() => window.print()}>Print / PDF</button>}
    >
        <div className="sheet__body">
          <h3 className="sheet__title">{name}</h3>
          <p className="sheet__sub">{mode.blurb}</p>

          <section className="no-print">
            <h4>How it is built</h4>
            <div className="opt-grid">
              <SupportFields />
            </div>
          </section>

          {trusses.map((t) => (
            <section key={t.id} className="support-result">
              <h4>{t.walls.map((w) => w.name).join(' + ')} — one truss, {t.lengthM.toFixed(2)} m</h4>
              <dl className="stats stats--wide">
                <div><dt>Hang points</dt><dd>{t.points.length}</dd></div>
                <div><dt>Worst point</dt><dd>{kg(t.maxPointLoadKg)}</dd></div>
                <div><dt>Screens</dt><dd>{kg(t.screenMassKg)}</dd></div>
                <div><dt>Truss</dt><dd>{kg(t.trussMassKg)}</dd></div>
                <div><dt>Total flown</dt><dd>{kg(t.totalMassKg)}</dd></div>
              </dl>
              <p className="note">
                Point loads, left to right as the audience sees it:{' '}
                {t.points.map((p) => kg(p.loadKg)).join(', ')}. Each point is given the truss and
                screen between the midpoints to its neighbours, which is a first pass and not a
                beam analysis.
              </p>
              {t.warnings.map((w, i) => <p key={i} className="note note--warn">{w}</p>)}
            </section>
          ))}

          {results.map((r) => (
            <section key={r.layerId} className="support-result">
              <h4>{r.layerName} — {r.widthM.toFixed(2)} × {r.heightM.toFixed(2)} m</h4>

              {r.unavailable && <p className="note note--warn">{r.unavailable}</p>}

              {r.ground && (
                <>
                  <dl className="stats stats--wide">
                    <div><dt>Uprights</dt><dd>{r.ground.uprights}</dd></div>
                    <div><dt>Spacing</dt><dd>{r.ground.spacing.toFixed(2)} m</dd></div>
                    <div><dt>Ballast per plate</dt><dd>{kg(r.ground.ballastNeededPerUpright)}</dd></div>
                    <div><dt>Ballast total</dt><dd>{kg(r.ground.ballastNeededPerUpright * r.ground.uprights)}</dd></div>
                    <div><dt>Load per upright</dt><dd>{kg(r.ground.loadPerUpright)}</dd></div>
                    <div><dt>Total mass</dt><dd>{kg(r.ground.totalMass)}</dd></div>
                    <div>
                      <dt>Holds to</dt>
                      <dd>{r.ground.limitingWindSpeed.toFixed(1)} m/s</dd>
                    </div>
                    <div>
                      <dt>Goes over at</dt>
                      <dd>{r.ground.tippingWindSpeed.toFixed(1)} m/s</dd>
                    </div>
                  </dl>
                  {/* Two separate questions: does it stay up in the design wind,
                      and can the scheme physically be built as configured. */}
                  <p className={r.ground.passes ? 'verdict verdict--ok' : 'verdict verdict--bad'}>
                    <strong>Wind:</strong>{' '}
                    {r.ground.passes
                      ? `holds at ${support.windSpeed} m/s, margin ${r.ground.worstRatio.toFixed(2)} against the ${r.ground.safetyFactor} required.`
                      : `does not hold at ${support.windSpeed} m/s — margin ${r.ground.worstRatio.toFixed(2)} against the ${r.ground.safetyFactor} required. Needs ${kg(r.ground.ballastNeededPerUpright)} per plate.`}
                  </p>
                  <p className={r.ground.buildable ? 'verdict verdict--ok' : 'verdict verdict--bad'}>
                    <strong>Buildable:</strong>{' '}
                    {r.ground.buildable
                      ? `${r.ground.uprights} uprights at ${r.ground.spacing.toFixed(2)} m fit as configured.`
                      : 'not as configured — see below.'}
                  </p>
                  {r.ground.errors.map((e, i) => <p key={i} className="note note--warn">{e}</p>)}
                  {r.ground.warnings.map((w, i) => <p key={i} className="note note--warn">{w}</p>)}
                </>
              )}

              {r.hanging && onShared.has(r.layerId) && (
                <>
                  <dl className="stats stats--wide">
                    <div><dt>Hangs from</dt><dd>the shared truss above</dd></div>
                    <div><dt>Total mass</dt><dd>{kg(r.hanging.totalMassKg)}</dd></div>
                    <div><dt>Panels per column</dt><dd>{r.hanging.panelsPerColumn}</dd></div>
                  </dl>
                  {r.hanging.warnings
                    .filter((w) => !w.startsWith('Point capacity'))
                    .map((w, i) => <p key={i} className="note note--warn">{w}</p>)}
                </>
              )}

              {r.hanging && !onShared.has(r.layerId) && (
                <>
                  <dl className="stats stats--wide">
                    <div><dt>Hang points</dt><dd>{r.hanging.points}</dd></div>
                    <div><dt>Load per point</dt><dd>{kg(r.hanging.loadPerPointKg)}</dd></div>
                    <div><dt>Total mass</dt><dd>{kg(r.hanging.totalMassKg)}</dd></div>
                    <div><dt>Panels per column</dt><dd>{r.hanging.panelsPerColumn}</dd></div>
                  </dl>
                  {r.hanging.warnings.map((w, i) => <p key={i} className="note note--warn">{w}</p>)}
                </>
              )}
            </section>
          ))}

          {/*
            A curve changes the two numbers the solver cares about most — the
            wind area is the distance across the ends rather than the width of
            screen, and the footprint is far deeper — and it is a flat-wall
            solver. Saying so is the only honest option until the curved case is
            built; a figure that looks right and is not is worse than no figure.
          */}
          {layers.some((l) => !planForLayer(l).flat) && (
            <p className="note note--warn">
              One or more of these screens is curved or angled, and these figures treat every
              screen as flat. A curved wall presents less to the wind and stands on a deeper
              footprint, so take the numbers below as the flat-wall case, not as this build.
            </p>
          )}

          <p className="note">
            Ballast and overturning come from the{' '}
            <a href="https://github.com/legofsalmon/tipping-point" target="_blank" rel="noopener noreferrer">
              tipping-point
            </a>{' '}
            solver. This is a first pass and a sanity check on someone else&rsquo;s numbers — not a
            substitute for a structural engineer. Ground support is life-safety kit, and real designs
            are signed off against the manufacturer&rsquo;s load data and a wind standard.
          </p>
        </div>
    </Dialog>
  );
}
