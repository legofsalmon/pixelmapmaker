import * as THREE from 'three';

/**
 * Live video on the screens: one picture of the whole pixel map, with every
 * screen showing the part of it that its own pixels cover, as the processors
 * would cut it up.
 */

interface Size {
  width: number;
  height: number;
}
interface Box extends Size {
  x: number;
  y: number;
}

/** Where the pixel map sits in the picture coming in. */
export type Framing = 'fit' | 'stretch' | 'corner' | 'custom';

export const FRAMINGS: Array<{ value: Framing; label: string }> = [
  { value: 'fit', label: 'Fitted, black round it' },
  { value: 'stretch', label: 'Stretched to fill it' },
  { value: 'corner', label: 'Pixel for pixel, top left' },
  { value: 'custom', label: 'Set by hand' },
];

/** The part of the picture that is the pixel map, in the picture's own pixels. */
export function mapInPicture(framing: Framing, picture: Size, map: Size, custom: Box): Box {
  if (framing === 'custom') return custom;
  if (framing === 'corner') return { x: 0, y: 0, width: map.width, height: map.height };
  if (framing === 'stretch') return { x: 0, y: 0, width: picture.width, height: picture.height };
  const scale = Math.min(picture.width / map.width, picture.height / map.height);
  const width = map.width * scale;
  const height = map.height * scale;
  return { x: (picture.width - width) / 2, y: (picture.height - height) / 2, width, height };
}

/** Video pixels to each pixel of the map, across and down. */
export const sharpness = (part: Box, map: Size): [number, number] => [part.width / map.width, part.height / map.height];

/**
 * A face's own texture coordinates turned into places on the whole map, 0 to 1
 * with v up the way textures have it.
 */
export function mapUvs(uv: ArrayLike<number>, rect: Box, map: Size): Float32Array {
  const out = new Float32Array(uv.length);
  for (let i = 0; i < uv.length; i += 2) {
    out[i] = (rect.x + uv[i] * rect.width) / map.width;
    out[i + 1] = 1 - (rect.y + (1 - uv[i + 1]) * rect.height) / map.height;
  }
  return out;
}

/** What every live screen shares, so a slider moves without rebuilding a wall. */
export interface LiveLook {
  /** Left, top, width and height of the map as shares of the picture. */
  part: { value: THREE.Vector4 };
  /** How much of the map's own drawing shows over the video. */
  over: { value: number };
}

export const liveLook = (): LiveLook => ({ part: { value: new THREE.Vector4(0, 0, 1, 1) }, over: { value: 0 } });

/** The face of a live screen. Its geometry needs `mapUvs` in `uv1`. */
export function liveMaterial(video: THREE.Texture, drawing: THREE.Texture, look: LiveLook) {
  const material = new THREE.MeshBasicMaterial({ map: video });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { livePart: look.part, liveOver: look.over, liveDrawing: { value: drawing } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFace;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvFace = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vFace;\nuniform vec4 livePart;\nuniform float liveOver;\nuniform sampler2D liveDrawing;'
      )
      .replace(
        '#include <map_fragment>',
        `vec2 onMap = vec2( vMapUv.x, 1.0 - vMapUv.y );
        vec2 inPicture = livePart.xy + onMap * livePart.zw;
        vec4 live = texture2D( map, vec2( inPicture.x, 1.0 - inPicture.y ) );
        #ifdef DECODE_VIDEO_TEXTURE
          live = sRGBTransferEOTF( live );
        #endif
        // Nothing is sent to pixels off the map or off the picture, so they stay dark.
        vec2 inside = step( vec2( 0.0 ), onMap ) * step( onMap, vec2( 1.0 ) ) * step( vec2( 0.0 ), inPicture ) * step( inPicture, vec2( 1.0 ) );
        live.rgb *= inside.x * inside.y;
        diffuseColor.rgb *= mix( live.rgb, texture2D( liveDrawing, vFace ).rgb, liveOver );`
      );
  };
  // `map.channel` is part of the texture, and every live face reads the map's coordinates.
  video.channel = 1;
  return material;
}

/** Inputs that carry a programme feed, not the webcam looking at the person. */
const FEEDS = /ndi|obs|spout|syphon|resolume|decklink|blackmagic|ultrastudio|magewell|cam ?link|capture|hdmi|sdi|vmix/i;
export const isFeed = (label: string) => FEEDS.test(label);

/** What to do about a source the browser would not give. */
export function whyNot(err: unknown, what: 'input' | 'window'): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError') {
    return what === 'input'
      ? 'The browser was not allowed to use video inputs. Allow the camera for this site in the address bar, then try again.'
      : 'Nothing was shared. If no list of windows appeared, allow screen recording for this browser in your computer’s privacy settings.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No video input was found. Start NDI Virtual Input (NDI Webcam on Windows) or OBS Virtual Camera, or plug in the capture card, then try again.';
  }
  if (name === 'NotReadableError') {
    return what === 'input'
      ? 'That input is in use by another program. Close it there, then try again.'
      : 'Your computer would not let that window be captured. Allow screen recording for this browser in its privacy settings, then try again.';
  }
  return what === 'input' ? 'That input could not be opened.' : 'That window could not be shared.';
}
