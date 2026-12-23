import * as THREE from 'three';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isFeed, whyNot } from './liveVideo';

export interface LiveSource {
  /** One texture for every screen. */
  texture: THREE.VideoTexture;
  kind: 'input' | 'window' | 'file';
  label: string;
  deviceId?: string;
  width: number;
  height: number;
}

const stopStream = (stream: MediaStream | null) => stream?.getTracks().forEach((t) => t.stop());

/** One video source at a time, let go of when it is replaced, stopped or the view closes. */
export function useLiveVideo() {
  const [source, setSource] = useState<LiveSource | null>(null);
  const [inputs, setInputs] = useState<Array<{ id: string; label: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Lets go of whatever is playing. */
  const release = useRef<(() => void) | null>(null);
  /** Counts requests, so an answer that comes after a newer one, or after closing, is dropped. */
  const turn = useRef(0);

  const stop = useCallback(() => {
    turn.current++;
    release.current?.();
    release.current = null;
    setSource(null);
    setBusy(false);
  }, []);

  useEffect(
    () => () => {
      turn.current++;
      release.current?.();
      release.current = null;
    },
    []
  );

  /** Play a source, and take it up once its first frame is here. */
  const play = useCallback(async (from: MediaStream | string, about: Pick<LiveSource, 'kind' | 'label' | 'deviceId'>, mine: number) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    const letGo = () => {
      texture.dispose();
      video.pause();
      if (typeof from === 'string') URL.revokeObjectURL(from);
      else stopStream(from);
      video.srcObject = null;
      video.removeAttribute('src');
    };
    try {
      await new Promise<void>((resolve, reject) => {
        const late = setTimeout(() => reject(new Error('No picture is arriving from that source. Check that it is sending, then try again.')), 10_000);
        video.onloadeddata = () => {
          clearTimeout(late);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(late);
          reject(new Error('This browser cannot play that file. Export it as an H.264 MP4 or a WebM; DXV and HAP only play in media servers.'));
        };
        if (typeof from === 'string') video.src = from;
        else video.srcObject = from;
        video.play().catch(() => {});
      });
      if (!video.videoWidth) throw new Error('There is no picture in that file.');
    } catch (err) {
      letGo();
      throw err;
    }
    if (turn.current !== mine) return letGo();

    release.current?.();
    release.current = letGo;
    const now = () => ({ ...about, texture, width: video.videoWidth, height: video.videoHeight });
    // A shared window can be resized, and an NDI source can change format.
    video.onresize = () => release.current === letGo && setSource(now());
    if (typeof from !== 'string') {
      from.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (release.current !== letGo) return;
        release.current = null;
        letGo();
        setSource(null);
        setError(`${about.label} stopped sending.`);
      });
    }
    setSource(now());
  }, []);

  const attempt = useCallback(async (what: 'input' | 'window', body: (mine: number) => Promise<void>) => {
    const mine = ++turn.current;
    setBusy(true);
    setError(null);
    try {
      await body(mine);
    } catch (err) {
      if (turn.current === mine) setError(err instanceof DOMException ? whyNot(err, what) : err instanceof Error ? err.message : whyNot(err, what));
    } finally {
      if (turn.current === mine) setBusy(false);
    }
  }, []);

  const openInput = useCallback(
    (deviceId?: string) =>
      attempt('input', async (mine) => {
        const media = navigator.mediaDevices;
        if (!media?.getUserMedia) throw new Error('This browser cannot open video inputs on this page.');
        // Ask for the most it has: browsers otherwise settle for 640 × 480.
        const open = (id?: string) =>
          media.getUserMedia({
            audio: false,
            video: { width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 60 }, ...(id ? { deviceId: { exact: id } } : {}) },
          });
        let stream = await open(deviceId);
        try {
          // Names are only given once an input has been allowed.
          const found = (await media.enumerateDevices()).filter((d) => d.kind === 'videoinput');
          if (turn.current !== mine) return stopStream(stream);
          setInputs(found.map((d, i) => ({ id: d.deviceId, label: d.label || `Input ${i + 1}` })));
          let id = stream.getVideoTracks()[0]?.getSettings().deviceId;
          const feed = found.find((d) => isFeed(d.label));
          const given = found.find((d) => d.deviceId === id);
          // Left to itself a browser opens the webcam, when it is the feed that is wanted.
          if (!deviceId && feed && given && !isFeed(given.label)) {
            stopStream(stream);
            stream = await open(feed.deviceId);
            id = feed.deviceId;
          }
          const label = stream.getVideoTracks()[0]?.label || 'The video input';
          await play(stream, { kind: 'input', label, deviceId: id }, mine);
        } catch (err) {
          stopStream(stream);
          throw err;
        }
      }),
    [attempt, play]
  );

  const openWindow = useCallback(
    () =>
      attempt('window', async (mine) => {
        const media = navigator.mediaDevices;
        if (!media?.getDisplayMedia) throw new Error('This browser cannot share a window. Use Chrome, Edge, Firefox or Safari on a computer.');
        // `cursor` is in the standard but not yet in TypeScript's idea of it.
        const video = { cursor: 'never', frameRate: { ideal: 60 } } as MediaTrackConstraints;
        const stream = await media.getDisplayMedia({ audio: false, video });
        await play(stream, { kind: 'window', label: 'The shared window' }, mine);
      }),
    [attempt, play]
  );

  const openFile = useCallback(
    (file: File) => attempt('input', (mine) => play(URL.createObjectURL(file), { kind: 'file', label: file.name }, mine)),
    [attempt, play]
  );

  return { source, inputs, busy, error, openInput, openWindow, openFile, stop };
}
