'use client';

import { useEditor } from '@/state/store';
import { MAX_CABINETS, cabinetsForMetres, metresForCabinets } from '@/lib/geometry';
import type { Layer } from '@/lib/types';
import NumberInput from './NumberInput';

/** How big a screen is, in cabinets and in metres. Goes inside a `grid2`. */
export default function ScreenSizeFields({ layer }: { layer: Layer }) {
  const updateLayer = useEditor((s) => s.updateLayer);
  const commit = useEditor((s) => s.commit);
  const cabWidth = layer.spec.cabinet.width;
  const cabHeight = layer.spec.cabinet.height;
  const change = (key: 'cols' | 'rows', value: number) => {
    commit();
    updateLayer(layer.id, { [key]: value });
  };

  return (
    <>
          <label className="field">
            <span>Cabinets across</span>
            <NumberInput min={1} max={MAX_CABINETS} value={layer.cols} onChange={(cols) => change('cols', cols)} />
          </label>
          <label className="field">
            <span>Cabinets down</span>
            <NumberInput min={1} max={MAX_CABINETS} value={layer.rows} onChange={(rows) => change('rows', rows)} />
          </label>
          {/*
            Sizing by the metre is how a wall is asked for — "five by three" —
            while cabinets across and down are how it is built. Both are here
            because both are the real unit for someone: the salesperson quotes
            metres, the crew counts cabinets. Typing either updates the other.
          */}
          <label className="field">
            <span>Width (m)</span>
            <NumberInput
              min={metresForCabinets(1, cabWidth)}
              max={metresForCabinets(MAX_CABINETS, cabWidth)}
              step={0.1}
              value={metresForCabinets(layer.cols, cabWidth)}
              snap={(m) => metresForCabinets(cabinetsForMetres(m, cabWidth, MAX_CABINETS), cabWidth)}
              onChange={(m) => change('cols', cabinetsForMetres(m, cabWidth, MAX_CABINETS))}
            />
          </label>
          <label className="field">
            <span>Height (m)</span>
            <NumberInput
              min={metresForCabinets(1, cabHeight)}
              max={metresForCabinets(MAX_CABINETS, cabHeight)}
              step={0.1}
              value={metresForCabinets(layer.rows, cabHeight)}
              snap={(m) => metresForCabinets(cabinetsForMetres(m, cabHeight, MAX_CABINETS), cabHeight)}
              onChange={(m) => change('rows', cabinetsForMetres(m, cabHeight, MAX_CABINETS))}
            />
          </label>
    </>
  );
}
