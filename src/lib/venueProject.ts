import { packVenue, unpackVenue } from './venue/file';
import { findVenue, keepVenue } from './venue/library';
import type { ShowVenue } from './venue/types';

/**
 * A map names its venue and the browser keeps the drawing, so a map on its
 * own would open elsewhere without one. A downloaded map carries both.
 */
export async function withVenueInside(json: string): Promise<{ json: string; missing: boolean }> {
  const project = JSON.parse(json) as { venue?: ShowVenue | null };
  if (!project.venue) return { json, missing: false };
  const found = await findVenue(project.venue.def.id);
  if (!found) return { json, missing: true };
  // Not indented: a drawing is hundreds of thousands of numbers, and each would get its own line.
  return { json: JSON.stringify({ ...project, venueFile: packVenue(project.venue.def, found.geometry) }), missing: false };
}

/** Take the venue out of an opened map and keep it in this browser. */
export async function takeVenueOut<T extends object>(project: T): Promise<T> {
  const { venueFile, ...rest } = project as T & { venueFile?: unknown };
  if (!venueFile) return project;
  const { def, geometry } = unpackVenue(venueFile);
  // Still usable this session if the browser will not store it.
  await keepVenue(def, geometry).catch(() => {});
  return rest as unknown as T;
}
