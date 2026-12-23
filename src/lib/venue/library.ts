import type { VenueDef, VenueGeometry } from './types';

/**
 * The venues kept in this browser.
 *
 * Their own database: a drawing is megabytes, a map is saved every few
 * hundred milliseconds, and the two must not travel together. This is also
 * the one file to replace when venues come from a shared server.
 */
const DB = 'letissier-venues';
const STORE = 'venues';

interface Kept {
  id: string;
  def: VenueDef;
  geometry: VenueGeometry;
  savedAt: string;
}

/** What has been read or imported this session, which also carries on working where storage is blocked. */
const inHand = new Map<string, Kept>();
let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('This browser is not allowing storage.'));
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => {
      // Let a later version of the app in another tab upgrade it.
      request.result.onversionchange = () => {
        request.result.close();
        opening = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error('The venue store could not be opened.'));
  });
  opening.catch(() => { opening = null; });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, body: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = body(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('The venue could not be stored.'));
  });
}

/** Keep a venue. Rejects if the browser would not store it, though it can still be used until the page closes. */
export async function keepVenue(def: VenueDef, geometry: VenueGeometry) {
  const kept: Kept = { id: def.id, def, geometry, savedAt: new Date().toISOString() };
  inHand.set(def.id, kept);
  await run('readwrite', (s) => s.put(kept));
}

export async function findVenue(id: string): Promise<{ def: VenueDef; geometry: VenueGeometry } | null> {
  const here = inHand.get(id);
  if (here) return here;
  try {
    const kept = (await run('readonly', (s) => s.get(id))) as Kept | undefined;
    if (kept) inHand.set(id, kept);
    return kept ?? null;
  } catch {
    return null;
  }
}

/** Remember scale and layer choices, so the next show there starts from them. */
export async function rememberSettings(def: VenueDef) {
  const kept = await findVenue(def.id);
  if (!kept) return;
  try {
    await keepVenue(def, kept.geometry);
  } catch {
    // The map keeps its own copy of the settings; only the next show loses out.
  }
}

export async function listVenues(): Promise<Array<{ id: string; name: string }>> {
  let stored: Kept[] = [];
  try {
    stored = (await run('readonly', (s) => s.getAll())) as Kept[];
  } catch {
    // Whatever is in hand is all there is.
  }
  const byId = new Map([...stored, ...inHand.values()].map((k) => [k.id, { id: k.id, name: k.def.name }]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function forgetVenue(id: string) {
  inHand.delete(id);
  await run('readwrite', (s) => s.delete(id));
}
