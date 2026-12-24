'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { feedLabel, fetchFeedVenue, listFeed, readFeedLink, saveFeed, savedFeed, type VenueFeed as Feed } from '@/lib/venue/feed';
import type { ImportedVenue } from '@/lib/venue/importVenue';

const said = (err: unknown) => (err instanceof Error ? err.message : 'The venue library could not be read.');

/** Venues from a company's own library, by a private link pasted in once. */
export default function VenueFeed({ busy, onPick, onRead }: {
  busy: boolean;
  onPick: (get: () => Promise<ImportedVenue>) => Promise<void>;
  /** The list was read or let go, which is when it is known whether this link can save. */
  onRead: () => void;
}) {
  const [link, setLink] = useState(savedFeed);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState('');
  const [checking, setChecking] = useState(false);

  const load = useCallback(async (from: string) => {
    setChecking(true);
    setError(null);
    try {
      setFeed(await listFeed(from));
      return true;
    } catch (err) {
      setError(said(err));
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    const kept = savedFeed();
    if (!kept) return;
    let live = true;
    listFeed(kept).then((f) => { if (live) { setFeed(f); onRead(); } }, (err) => live && setError(said(err)));
    return () => { live = false; };
  }, [onRead]);

  const connect = async (e: FormEvent) => {
    e.preventDefault();
    let next: string;
    try {
      next = readFeedLink(text);
    } catch (err) {
      return setError(said(err));
    }
    if (!(await load(next))) return;
    setLink(next);
    setText('');
    setAsking(false);
    const kept = saveFeed(next);
    onRead();
    if (!kept) setError('This browser would not remember the link, so it will need pasting again next time.');
  };

  const disconnect = () => {
    saveFeed(null);
    setLink(null);
    setFeed(null);
    setError(null);
    onRead();
  };

  if (!link) {
    return (
      <>
        {!asking ? (
          <div className="btn-row">
            <button className="btn btn--quiet" type="button" onClick={() => setAsking(true)}>Connect a venue library…</button>
          </div>
        ) : (
          <form onSubmit={connect}>
            <label className="field">
              <span>Venue library link</span>
              <input className="input" type="url" autoFocus autoComplete="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <p className="note">
              A private link from Session Hire, made under Admin, Connections. It is kept in this browser only, not in your maps.
            </p>
            <div className="btn-row">
              <button className="btn btn--secondary" type="submit" disabled={checking || !text.trim()}>{checking ? 'Connecting…' : 'Connect'}</button>
              <button className="btn btn--quiet" type="button" onClick={() => { setAsking(false); setError(null); }}>Cancel</button>
            </div>
          </form>
        )}
        {error && <p className="note note--warn" role="alert">{error}</p>}
      </>
    );
  }

  return (
    <>
      {feed && (feed.venues.length ? (
        <label className="field">
          <span>From {feed.from}</span>
          <select
            className="input"
            value=""
            disabled={busy}
            onChange={(e) => {
              const v = feed.venues.find((o) => o.id === e.target.value);
              if (v) void onPick(() => fetchFeedVenue(link, v.id, v.updated));
            }}
          >
            <option value="">{busy ? 'Fetching it…' : 'Choose a venue…'}</option>
            {feed.venues.map((v) => <option key={v.id} value={v.id}>{feedLabel(v, feed.venues)}</option>)}
          </select>
        </label>
      ) : (
        <p className="note">There are no 3D plans in {feed.from} yet. Add one on a venue’s page there.</p>
      ))}
      {!feed && !error && <p className="note">Reading the venue library…</p>}
      {error && <p className="note note--warn" role="alert">{error}</p>}
      <div className="btn-row">
        <button className="btn btn--quiet" type="button" disabled={checking} onClick={() => void load(link).then(onRead)}>{checking ? 'Checking…' : 'Check for new venues'}</button>
        <button className="btn btn--quiet" type="button" onClick={disconnect}>Disconnect</button>
      </div>
    </>
  );
}
