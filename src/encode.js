import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { decode, timeline, paint } from './effects.js';
const cap = 10485760;
self.onmessage = async ({ data: { blob, rect, kind, settings } }) => {
  let track;
  try {
    const head = kind === 'avatar',
      w = head ? 400 : 800,
      h = head ? 400 : 280;
    track = await decode(blob, rect, w, h, {
      preview: true,
      ready: (i, total) => postMessage({ progress: (0.12 * i) / total }),
    });
    const tl = timeline(track.delays, settings?.seconds || 3);
    for (const scale of [1, 0.85, 0.7, 0.55, 0.45]) {
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      const g = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
      const gif = GIFEncoder();
      let large = false;
      for (let i = 0; i < tl.start.length; i++) {
        paint(g, track.frames[i % track.frames.length], tl.start[i] / tl.total, settings, kind);
        const p = g.getImageData(0, 0, width, height).data;
        const palette = quantize(p, 256, { format: 'rgba4444', oneBitAlpha: true }),
          a = palette.findIndex((c) => c[3] === 0);
        gif.writeFrame(applyPalette(p, palette, 'rgba4444'), width, height, {
          palette,
          delay: tl.delays[i],
          transparent: a >= 0,
          transparentIndex: Math.max(a, 0),
          dispose: 2,
          repeat: 0,
        });
        if (gif.bytesView().length > cap) {
          large = true;
          break;
        }
        postMessage({
          progress: 0.12 + (0.86 * (i + 1)) / tl.start.length,
          width,
          height,
          index: i + 1,
          total: tl.start.length,
        });
      }
      if (large) continue;
      gif.finish();
      const output = new Blob([gif.bytesView()], { type: 'image/gif' });
      if (output.size <= cap) {
        postMessage({ output, width, height, frames: tl.start.length, duration: tl.total });
        return;
      }
    }
    throw Error('Could not fit this animation in 10 MiB. Try a shorter loop or fewer effects.');
  } catch (e) {
    postMessage({ error: e.message || 'Rendering failed. Try a smaller image.' });
  } finally {
    track?.dispose();
  }
};
