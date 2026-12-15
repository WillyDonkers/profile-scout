'use strict';
window.ScoutCalibrate = (() => {
  let ctx,
    version = 0;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function init(options) {
    ctx = options;
    const { $ } = ctx;
    $('#autoAlign').onclick = () =>
      locate().catch(() => {
        $('#calStatus').textContent = 'Could not sample that image. Drag it to line up the banner.';
      });
    $('#difference').onclick = () => {
      const on = $('#difference').getAttribute('aria-pressed') !== 'true';
      $('#difference').setAttribute('aria-pressed', String(on));
      $('#proof').classList.toggle('diff', on);
    };
    $('#environment').addEventListener(
      'close',
      () => {
        version++;
      },
      { once: true },
    );
  }
  function sync() {
    const { $, img } = ctx;
    version++;
    $('#difference').disabled = $('#autoAlign').disabled = !img();
    $('#proof').classList.toggle('diff', $('#difference').getAttribute('aria-pressed') === 'true');
    $('#calStatus').textContent = img()
      ? 'Find card looks for this banner in your screenshot. In Difference, darker pixels are a closer match.'
      : 'Load a screenshot of this look to check the alignment.';
  }
  function sample(image, w, h, box, soft = false) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (box) {
      const b = image.getBoundingClientRect(),
        r = box.getBoundingClientRect();
      g.drawImage(
        image,
        ((b.left - r.left) * w) / r.width,
        ((b.top - r.top) * h) / r.height,
        (b.width * w) / r.width,
        (b.height * h) / r.height,
      );
    } else if (soft) {
      const small = document.createElement('canvas');
      small.width = Math.ceil(w / 3);
      small.height = Math.ceil(h / 3);
      const s = small.getContext('2d');
      s.imageSmoothingQuality = 'high';
      s.drawImage(image, 0, 0, small.width, small.height);
      g.drawImage(small, 0, 0, w, h);
    } else g.drawImage(image, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  }
  async function locate() {
    const { $, img, place } = ctx,
      ref = img(),
      box = $('#proof .banner'),
      art = box?.querySelector('img,canvas');
    if (!ref || !art) return;
    const run = ++version;
    $('#calStatus').textContent = 'Looking for your banner…';
    await Promise.all([ref.decode(), art.decode?.()]);
    if (!ref.isConnected || run !== version) return;
    let ratio = Math.min(1, 690 / ref.naturalWidth, 700 / ref.naturalHeight);
    let w = Math.round(ref.naturalWidth * ratio),
      h = Math.round(ref.naturalHeight * ratio);
    const pw = box.getBoundingClientRect().width;
    let template = sample(art, 60, 21, box),
      frame = sample(ref, w, h, null, true);
    let samples = [];
    for (let j = 2; j < 19; j += 2)
      for (let i = 3; i < 59; i += 3) {
        if (i < 25 && j > 9) continue;
        const k = 4 * (j * 60 + i);
        samples.push([
          (i + 0.5) / 60,
          (j + 0.5) / 60,
          template[k],
          template[k + 1],
          template[k + 2],
        ]);
      }
    let best = { cost: Infinity };
    function measure(x, y, width) {
      if (x < 0 || y < 0 || x + width > w || y + width * 0.35 > h + 0.49) return;
      let sum = 0;
      for (const v of samples) {
        const i = 4 * ((y + Math.floor(v[1] * width)) * w + x + Math.floor(v[0] * width));
        sum +=
          Math.abs(frame[i] - v[2]) + Math.abs(frame[i + 1] - v[3]) + Math.abs(frame[i + 2] - v[4]);
        if (sum > best.cost) return;
      }
      if (sum < best.cost) best = { cost: sum, x, y, width };
    }
    const widths = new Set(
      [pw, 400, 340, 320, 360, 420, 480, 500, 600, 800].map((px) => Math.round(px * ratio)),
    );
    for (
      let size = Math.max(35, Math.ceil((pw * ratio) / 2.4));
      size <= Math.min(w, h / 0.35);
      size += Math.max(3, Math.floor(size * 0.047))
    )
      widths.add(size);
    for (const size of widths) {
      const step = Math.max(3, Math.floor(size * 0.018));
      for (let y = 0; y + size * 0.35 <= h + 1; y += step)
        for (let x = 0; x + size <= w; x += step) measure(x, y, size);
    }
    if (!Number.isFinite(best.cost))
      return void ($('#calStatus').textContent =
        'Use a larger screenshot with the whole banner visible.');
    for (const step of [4, 2, 1]) {
      const { x, y, width } = best;
      for (let a = -5; a <= 5; a++)
        for (let b = -5; b <= 5; b++)
          for (let c = -5; c <= 5; c++) measure(x + a * step, y + b * step, width + c * step);
    }
    // Recover single-pixel placement after the coarse search. The avatar and
    // bottom-right status text occlude the lower edge on real Discord captures.
    const refine = Math.min(1, 2048 / ref.naturalWidth, 1550 / ref.naturalHeight);
    const scale = refine / ratio;
    w = Math.round(ref.naturalWidth * refine);
    h = Math.round(ref.naturalHeight * refine);
    ratio = refine;
    frame = sample(ref, w, h);
    template = sample(art, 320, 112, box);
    samples = [];
    for (let j = 4; j < 108; j += 4)
      for (let i = 6; i < 315; i += 6) {
        if ((i < 140 && j > 51) || (i > 117 && j > 97)) continue;
        const k = 4 * (j * 320 + i);
        samples.push([
          (i + 0.5) / 320,
          (j + 0.5) / 320,
          template[k],
          template[k + 1],
          template[k + 2],
        ]);
      }
    const x0 = Math.round(scale * best.x),
      y0 = Math.round(scale * best.y),
      w0 = Math.round(scale * best.width);
    best = { cost: Infinity };
    for (let z = -12; z <= 12; z++)
      for (let y = -6; y <= 6; y++) for (let x = -9; x <= 9; x++) measure(x0 + x, y0 + y, w0 + z);
    const err = best.cost / (3 * samples.length);
    if (err > 36 || best.width < (pw * ratio) / 2.41)
      return void ($('#calStatus').textContent =
        'No clear match. Check that the same banner is loaded, or line it up by hand.');
    const zoom = clamp(Math.round((1000 * pw * ratio) / best.width) / 10, 10, 240);
    const s = zoom / (100 * ratio);
    const parent = $('#proof').getBoundingClientRect(),
      target = box.getBoundingClientRect();
    place(target.left - parent.left - best.x * s, target.top - parent.top - best.y * s, zoom);
    $('#calStatus').textContent =
      'Banner ≈ ' +
      Math.round(best.width / ratio) +
      ' px wide · Mean RGB difference ' +
      err.toFixed(1) +
      ' / 255 on ' +
      samples.length +
      ' banner samples. Adjust for motion if needed.';
  }
  return { init, sync };
})();
