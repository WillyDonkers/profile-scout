// The timeline and the encoder use the same periodic curves and frame times.
export const initialMotion = (kind = 'avatar') => ({
  light: 56,
  wind: kind === 'avatar' ? 38 : 60,
  dust: 55,
  tint: '#a6f3ed',
  seconds: 3,
  dir: 1,
  protect: kind === 'avatar',
  fade: 0,
});
export const defaultCrop = () => [0.5, 0.5, 1];
export const wrap = (n, d) => ((n % d) + d) % d;
export function timeline(times, seconds) {
  const delays = times.length > 1 ? times : Array(seconds * 20).fill(50);
  let total = 0;
  const start = delays.map((d) => {
    const t = total;
    total += d;
    return t;
  });
  return { start, delays, total };
}
export function frameAt(tl, t) {
  const time = wrap(t, tl.total);
  let i = tl.start.length - 1;
  while (i > 0 && tl.start[i] > time) i--;
  return i;
}
export function paint(g, img, t, o, kind) {
  const { width: w, height: h } = g.canvas;
  g.clearRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  if (!o) return;
  const phase = t * 2 * Math.PI,
    dir = o.dir;
  if (!g.layer) g.layer = new OffscreenCanvas(w, h).getContext('2d');
  const layer = g.layer;
  layer.clearRect(0, 0, w, h);
  const col = o.tint;
  layer.save();
  layer.globalCompositeOperation = 'lighter';
  if (o.light) {
    const x = w * (0.49 + 0.54 * Math.cos(phase) * dir),
      y = h * (0.42 + Math.sin(phase) * 0.31);
    let gr = layer.createRadialGradient(x, y, 0, x, y, w * 0.54);
    gr.addColorStop(0, col + 'eb');
    gr.addColorStop(0.5, col + '4c');
    gr.addColorStop(1, col + '00');
    layer.globalAlpha = o.light / 110;
    layer.fillStyle = gr;
    layer.fillRect(0, 0, w, h);
    layer.save();
    layer.translate(w * (0.5 + 0.73 * dir * Math.sin(phase)), 0);
    layer.rotate(0.34);
    gr = layer.createLinearGradient(-w * 0.18, 0, w * 0.18, 0);
    gr.addColorStop(0, col + '00');
    gr.addColorStop(0.48, col + '6a');
    gr.addColorStop(1, col + '00');
    layer.fillStyle = gr;
    layer.fillRect(-w * 0.2, -h, w * 0.4, h * 3);
    layer.restore();
  }
  if (o.wind) {
    layer.lineCap = 'round';
    layer.shadowColor = col;
    layer.shadowBlur = w * 0.011;
    for (let i = 0; i < 6; i++) {
      const x = (((t + i * 0.182) % 1) * 1.86 - 0.43) * w,
        y = (0.11 + i * 0.16) * h;
      layer.save();
      if (dir === -1) {
        layer.translate(w, 0);
        layer.scale(-1, 1);
      }
      const gr = layer.createLinearGradient(x - 0.38 * w, 0, x + 0.22 * w, 0);
      gr.addColorStop(0, col + '00');
      gr.addColorStop(0.55, col + '66');
      gr.addColorStop(0.83, col);
      gr.addColorStop(1, col + '00');
      layer.strokeStyle = gr;
      for (let n = 0; n < 2; n++) {
        layer.beginPath();
        layer.lineWidth = Math.max(0.85, h * (n ? 0.003 : 0.007));
        for (let z = 0; z <= 46; z++) {
          const u = x / w - 0.38 + (z * 0.6) / 46,
            v =
              y +
              h *
                (0.062 * Math.sin(phase + i + u * 6.2) +
                  n * 0.018 +
                  0.017 * Math.cos(u * 9 - i + phase));
          if (z === 0) layer.moveTo(u * w, v);
          else layer.lineTo(u * w, v);
        }
        layer.globalAlpha = (o.wind / 115) * (n ? 0.48 : 1);
        layer.stroke();
      }
      layer.restore();
    }
  }
  if (o.dust) {
    layer.shadowColor = col;
    layer.shadowBlur = h * 0.022;
    layer.fillStyle = col;
    for (let i = 0; i < (kind === 'avatar' ? 30 : 54); i++) {
      const f = (t + i * 0.6179) % 1,
        x = (((i * 0.753) % 1) + dir * 0.15 * (f - 0.5) + 0.039 * Math.cos(phase + i)) * w,
        y = (((i * 0.4284) % 1) + 0.32 * (0.5 - f)) * h;
      const r = (0.0025 + (i % 4) * 0.0018) * h;
      layer.globalAlpha = (Math.sin(Math.PI * f) ** 2 * o.dust) / 100;
      layer.beginPath();
      layer.arc(x, y, Math.max(r, 0.65), 0, 2 * Math.PI);
      layer.fill();
      if (i % 6 === 0) {
        layer.globalAlpha *= 0.84;
        layer.fillRect(x - 2.5 * r, y - 0.42 * r, 5 * r, 0.84 * r);
        layer.fillRect(x - 0.4 * r, y - 2.5 * r, 0.8 * r, 5 * r);
      }
    }
  }
  layer.restore();
  if (o.protect) {
    layer.save();
    layer.globalCompositeOperation = 'destination-out';
    const x = (kind === 'avatar' ? 0.5 : 0.23) * w,
      y = (kind === 'avatar' ? 0.45 : 1) * h;
    const mask = layer.createRadialGradient(x, y, 0.16 * h, x, y, 0.53 * h);
    mask.addColorStop(0, 'rgba(0,0,0,.97)');
    mask.addColorStop(0.55, 'rgba(0,0,0,.7)');
    mask.addColorStop(1, 'transparent');
    layer.fillStyle = mask;
    layer.fillRect(0, 0, w, h);
    layer.restore();
  }
  g.save();
  g.globalCompositeOperation = 'screen';
  g.drawImage(layer.canvas, 0, 0);
  g.restore();
  // Do not paint new color outside a transparent cutout.
  g.save();
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0, w, h);
  g.restore();
  if (o.fade && kind === 'banner') {
    const grad = g.createLinearGradient(0, h * (1 - o.fade / 100), 0, h);
    grad.addColorStop(0, o.edge + '00');
    grad.addColorStop(0.93, o.edge);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }
}
export async function decode(
  blob,
  rect,
  width,
  height,
  { ready, signal, limit = 250, preview = false } = {},
) {
  let decoder,
    frames = [],
    delays = [];
  const mime = blob.type;
  try {
    if (
      typeof ImageDecoder !== 'undefined' &&
      mime !== 'image/jpeg' &&
      (await ImageDecoder.isTypeSupported(mime))
    ) {
      decoder = new ImageDecoder({
        type: mime,
        data: await blob.arrayBuffer(),
        preferAnimation: true,
      });
      await decoder.tracks.ready;
    } else if (mime === 'image/gif')
      throw Error('Open this animated GIF in a browser with ImageDecoder, such as Chrome or Edge.');
    const count = decoder?.tracks.selectedTrack?.frameCount || 1;
    if (count > limit)
      throw Error('This loop has ' + count + ' frames. Use up to ' + limit + ' frames per track.');
    if (preview && width * height * count > 14500000) {
      const k = Math.sqrt(14500000 / (width * height * count));
      width = Math.max(1, Math.round(width * k));
      height = Math.max(1, Math.round(height * k));
    }
    const g = new OffscreenCanvas(width, height).getContext('2d');
    g.imageSmoothingQuality = 'high';
    for (let i = 0; i < count; i++) {
      signal?.throwIfAborted();
      const image =
        count === 1
          ? await createImageBitmap(blob)
          : (await decoder.decode({ frameIndex: i })).image;
      try {
        const w = image.displayWidth || image.width,
          h = image.displayHeight || image.height;
        if (w * h * count > 120000000 || w * h > 25000000)
          throw Error('Choose a smaller animation to stay within the decoded pixel limit.');
        g.clearRect(0, 0, width, height);
        g.drawImage(image, ...rect, 0, 0, width, height);
        frames.push(g.canvas.transferToImageBitmap());
        delays.push(Math.max(10, Math.round((image.duration || 50000) / 10000) * 10));
      } finally {
        image.close();
      }
      ready?.(i + 1, count);
    }
    signal?.throwIfAborted();
    return { frames, delays, dispose: () => frames.forEach((img) => img.close()) };
  } catch (e) {
    frames.forEach((f) => f.close());
    throw e;
  } finally {
    decoder?.close();
  }
}
