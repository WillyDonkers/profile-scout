import { $ } from './core.js';
// The catalog includes a grid of averaged alpha, never the source pixels.
// Compare it to the actual text and face rectangles in the current preview.
export async function sampleOverlay(l, samples, card, signal) {
  const box = $('#overlayTest');
  box.innerHTML =
    '<p>Measuring the effect over your portrait and text…</p>' +
    card({ ...l, fx: 'none', frame: 'none' }, true);
  await document.fonts.ready;
  signal.throwIfAborted();
  const profile = box.querySelector('.card'),
    rect = profile.getBoundingClientRect();
  const w = 180,
    h = Math.ceil((w * rect.height) / rect.width);
  function bounds(selector) {
    const area = profile.querySelector(selector)?.getBoundingClientRect();
    if (!area) return null;
    return [
      Math.round((w * (area.x - rect.x)) / rect.width),
      Math.round((w * (area.y - rect.y)) / rect.width),
      Math.ceil((w * area.width) / rect.width),
      Math.ceil((w * area.height) / rect.width),
    ];
  }
  const regions = [bounds('.portrait'), bounds('.name'), l.bio ? bounds('.bio p') : null];
  if (h > 720 || !h) throw Error('Use a shorter bio to scan this profile.');
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.className = 'overlayScan';
  const g = c.getContext('2d', { willReadFrequently: true }),
    small = new OffscreenCanvas(9, 22).getContext('2d');
  function draw(s) {
    small.clearRect(0, 0, 9, 22);
    for (let n = 0; n < s.length; n++) {
      const a = parseInt(s[n], 16) / 15;
      small.fillStyle = 'rgba(255,133,61,' + a + ')';
      small.fillRect(n % 9, Math.floor(n / 9), 1, 1);
    }
    g.clearRect(0, 0, w, h);
    g.drawImage(small.canvas, 0, 0, w, 352);
  }
  let worst = -1,
    best;
  const peaks = [0, 0, 0];
  for (const frame of samples) {
    draw(frame);
    for (const [i, b] of regions.entries()) {
      if (!b || b[2] < 1 || b[3] < 1) continue;
      const data = g.getImageData(...b).data;
      let sum = 0,
        count = 0;
      for (let n = 0; n < data.length / 4; n++) {
        if (
          i === 0 &&
          ((n % b[2]) / b[2] - 0.5) ** 2 + (Math.floor(n / b[2]) / b[3] - 0.5) ** 2 > 0.105
        )
          continue;
        sum += data[n * 4 + 3];
        count++;
      }
      const value = sum / Math.max(1, count) / 255;
      peaks[i] = Math.max(peaks[i], Math.round(value * 100));
      if (value > worst) {
        worst = value;
        best = frame;
      }
    }
  }
  draw(best);
  profile.append(c);
  box.querySelector('p').textContent =
    'Estimated peak opacity over face ' +
    peaks[0] +
    '%, name ' +
    peaks[1] +
    '%' +
    (l.bio ? ', bio ' + peaks[2] + '%' : '') +
    '. Orange marks the strongest of ' +
    samples.length +
    ' layer samples. Brief flashes and overlapping layers can differ.';
  const toggle = document.createElement('button');
  toggle.textContent = 'Hide opacity map';
  toggle.onclick = () => {
    c.hidden = !c.hidden;
    toggle.textContent = c.hidden ? 'Show opacity map' : 'Hide opacity map';
  };
  box.append(toggle);
}
