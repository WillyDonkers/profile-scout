import { $, all, clip, center, store, grab, tint, esc, temporary } from './core.js';
import { initialMotion, decode, timeline, frameAt, paint, wrap } from './effects.js';
const keys = ['avatar', 'banner'];
const option = (s, c) =>
  '<option value="' + s + '" ' + (s === c ? 'selected' : '') + '>' + s + ' s</option>';
const sec = (n) => (n / 1000).toFixed(2) + 's';
const canvasFor = (el, w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  el.replaceChildren(c);
  return c.getContext('2d');
};
export async function motion({
  looks,
  media,
  card,
  modal,
  cleanup,
  use,
  read,
  put,
  active = 'avatar',
  slot,
  notify,
}) {
  const l = looks[0],
    group = looks.length > 1;
  const ctrl = new AbortController(),
    signal = ctrl.signal;
  let now = 0,
    delay = 0,
    speed = 1,
    anim,
    worker,
    playing = !matchMedia('(prefers-reduced-motion: reduce)').matches,
    source = group,
    seam = false,
    prev = 0,
    locked = false;
  const tracks = [],
    opt = {},
    snapshots = {};
  const pref = 'motion-' + slot;
  const config = read(pref, {});
  for (const k of keys) {
    const saved = config[k],
      o = initialMotion(k);
    if (
      saved?.id === l[k] &&
      /^#[0-9a-f]{6}$/i.test(saved.tint) &&
      [3, 5, 7].includes(saved.seconds) &&
      [1, -1].includes(saved.dir) &&
      ['wind', 'dust', 'light', 'fade'].every(
        (p) => Number.isFinite(saved[p]) && saved[p] >= 0 && saved[p] <= 100,
      )
    )
      Object.assign(o, saved);
    opt[k] = { ...o, id: l[k], edge: tint(l.theme[0], 0.4) };
  }
  modal(
    group ? 'Compare motion' : 'Motion studio',
    '<div class="motionBoard ' +
      (group ? 'compareMotion' : '') +
      '"><div class="reel"><div class="sync">' +
      looks
        .map(
          (look, i) =>
            '<div class="syncCard"><small>' +
            esc(group ? look.name + ' · ' + (i + 1) : 'LIVE PROFILE') +
            '</small>' +
            card({ ...look, fx: 'none', frame: 'none', deco: 'none' }) +
            '</div>',
        )
        .join('') +
      '</div><div class="transport"><div class="row"><button id="playback">Play</button><button id="previous" title="Previous frame">‹</button><button id="next" title="Next frame">›</button><button id="seam">Loop seam</button><span class="spacer"></span><select id="rate" aria-label="Playback speed"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div><input id="scrub" aria-label="Timeline" type="range" min="0" value="0" step="1"><div class="row spread"><output id="clock">Preparing tracks…</output><span id="timing"></span></div></div><div class="lanes">' +
      keys
        .map(
          (k) =>
            '<button data-track="' +
            k +
            '"><strong>' +
            k +
            '</strong><span></span><small>Loading</small></button>',
        )
        .join('') +
      '</div><label class="slip">Banner delay <input type="range" id="slip" min="-1500" max="1500" step="10" value="0"><output>0 ms</output></label><p>Delay is for preview only. Discord starts each file independently. Cosmetics are hidden so you can check the artwork.</p></div>' +
      (group
        ? ''
        : '<div class="mix"><section id="knobs"></section><div id="renderActions"><button class="primary fill" id="render">Render new version</button><button class="fill" id="renderBoth">Render both tracks</button><div id="job" role="status">' +
          (temporary
            ? 'Your GIF stays in this tab. Use it and save a copy to keep it.'
            : 'A new GIF will be saved in Library. The original stays intact.') +
          '</div></div></div>') +
      '</div>',
    'wide',
  );
  cleanup(() => {
    ctrl.abort();
    cancelAnimationFrame(anim);
    worker?.terminate();
    tracks.forEach((t) => t.dispose());
  });
  $('.motionBoard').inert = true;
  try {
    for (const [n, look] of looks.entries()) {
      for (const k of keys) {
        const r = media.get(look[k]),
          head = k === 'avatar';
        const el = all('.syncCard')[n].querySelector(head ? '.portrait' : '.banner'),
          w = head ? 320 : 680,
          h = head ? 320 : 238;
        const blob = r.blob || (await grab(r.url));
        signal.throwIfAborted();
        const rect = clip(r, k, look[k[0] + 'c']).rect;
        const decoded = await decode(blob, rect, w, h, {
          signal,
          preview: true,
          ready: (i, total) => {
            $('#clock').textContent = k + ' · ' + i + ' / ' + total;
          },
        });
        const t = { ...decoded, blob, k, n, rect, ctx: canvasFor(el, w, h) };
        tracks.push(t);
        if (!n) snapshots[k] = t;
      }
    }
  } catch (e) {
    if (!signal.aborted) {
      $('.motionBoard').inert = false;
      $('.motionBoard').textContent = e.message;
    }
    return;
  }
  $('.motionBoard').inert = false;
  const main = () => snapshots[active];
  function reset() {
    tracks.forEach((t) => {
      t.tl = timeline(t.delays, opt[t.k].seconds);
      t.i = -1;
    });
    const t = main();
    $('#scrub').max = t.tl.total - 1;
    for (const k of keys) {
      const a = snapshots[k],
        b = $('[data-track=' + k + ']');
      b.setAttribute('aria-pressed', k === active);
      b.querySelector('small').textContent =
        sec(a.tl.total) +
        (a.frames.length > 1 ? ' · ' + a.frames.length + ' fr' : group ? ' · still' : ' · loop');
      b.onclick = () => {
        active = k;
        reset();
        controls();
        draw();
      };
    }
  }
  function draw() {
    const t = main(),
      offset = active === 'banner' ? delay : 0;
    for (const tr of tracks) {
      const tl = tr.tl,
        ms = now - (tr.k === 'banner' ? delay : 0),
        i = frameAt(tl, ms);
      if (i !== tr.i) {
        tr.i = i;
        paint(
          tr.ctx,
          tr.frames[i % tr.frames.length],
          tl.start[i] / tl.total,
          source ? null : opt[tr.k],
          tr.k,
        );
      }
      if (!tr.n)
        $('[data-track=' + tr.k + '] span').style.setProperty(
          '--pos',
          (100 * wrap(ms, tl.total)) / tl.total + '%',
        );
    }
    $('#playback').textContent = playing ? 'Pause' : 'Play';
    $('#clock').textContent = sec(wrap(now - offset, t.tl.total)) + ' / ' + sec(t.tl.total);
    $('#timing').textContent = 'Frame ' + (t.i + 1) + ' / ' + t.tl.start.length;
    $('#scrub').value = Math.floor(wrap(now - offset, t.tl.total));
    $('#seam').setAttribute('aria-pressed', seam);
  }
  function seek(ms) {
    playing = seam = false;
    now = ms + (active === 'banner' ? delay : 0);
    draw();
  }
  function tick(time) {
    if (playing && prev) {
      now += Math.min(200, time - prev) * speed;
      if (seam) {
        const duration = main().tl.total,
          offset = active === 'banner' ? delay : 0,
          d = Math.min(440, duration / 3);
        if (wrap(now - offset, duration) >= d && wrap(now - offset, duration) < duration - d)
          now = duration - d + offset;
      }
      draw();
    }
    prev = time;
    anim = requestAnimationFrame(tick);
  }
  $('#playback').onclick = () => {
    playing = !playing;
    seam = false;
    draw();
  };
  $('#seam').onclick = () => {
    seam = !seam;
    playing = true;
    if (seam)
      now =
        main().tl.total - Math.min(440, main().tl.total / 3) + (active === 'banner' ? delay : 0);
    draw();
  };
  $('#rate').onchange = (e) => (speed = +e.target.value);
  $('#scrub').oninput = (e) => seek(+e.target.value);
  $('#slip').oninput = (e) => {
    delay = +e.target.value;
    $('.slip output').textContent = delay + ' ms';
    draw();
  };
  for (const [id, dir] of [
    ['previous', -1],
    ['next', 1],
  ])
    $('#' + id).onclick = () => {
      const t = main();
      seek(t.tl.start[wrap(t.i + dir, t.tl.start.length)]);
    };
  function controls() {
    if (group) return;
    const k = active,
      t = main(),
      o = opt[k];
    $('#knobs').innerHTML =
      '<div class="row spread"><h3>' +
      (k === 'avatar' ? 'Avatar' : 'Banner') +
      ' effects</h3><button id="raw" aria-pressed="' +
      source +
      '">Original</button></div><div class="row recipes">' +
      ['Breeze', 'Glimmer', 'Aurora', 'Clear'].map((s) => '<button>' + s + '</button>').join('') +
      '</div>' +
      Object.entries({
        light: 'Light sweep',
        wind: 'Wind trails',
        dust: 'Stardust',
        ...(k === 'banner' ? { fade: 'Blend lower edge' } : {}),
      })
        .map(
          ([p, s]) =>
            '<label class="knob">' +
            s +
            '<output>' +
            o[p] +
            '%</output><input data-fx="' +
            p +
            '" type="range" min="0" max="100" value="' +
            o[p] +
            '"></label>',
        )
        .join('') +
      '<div class="row spread"><label>Tint<input type="color" data-fx="tint" value="' +
      o.tint +
      '"></label><label>Direction<select data-fx="dir"><option value="1">Right</option><option value="-1">Left</option></select></label><label>Loop' +
      (t.frames.length === 1
        ? '<select data-fx="seconds">' +
          [3, 5, 7].map((n) => option(n, o.seconds)).join('') +
          '</select>'
        : '<strong>' + sec(t.tl.total) + '</strong>') +
      '</label></div><label class="tick"><input data-fx="protect" type="checkbox" ' +
      (o.protect ? 'checked' : '') +
      '>Protect ' +
      (k === 'avatar' ? 'the face' : 'the avatar area') +
      '</label><button id="together">Copy motion to ' +
      (k === 'avatar' ? 'banner' : 'avatar') +
      '</button>';
    $('[data-fx=dir]').value = o.dir;
    const up = () => {
      source = false;
      $('#raw').setAttribute('aria-pressed', 'false');
      reset();
      draw();
      try {
        put(pref, opt);
      } catch {
        notify('Motion settings could not be saved.');
      }
    };
    $('#raw').onclick = () => {
      source = !source;
      $('#raw').setAttribute('aria-pressed', source);
      reset();
      draw();
    };
    all('[data-fx]').forEach(
      (el) =>
        (el.oninput = () => {
          const key = el.dataset.fx;
          o[key] = el.type === 'checkbox' ? el.checked : key === 'tint' ? el.value : +el.value;
          if (el.type === 'range')
            el.parentElement.querySelector('output').textContent = o[key] + '%';
          up();
        }),
    );
    all('.recipes button').forEach(
      (b, i) =>
        (b.onclick = () => {
          const [light, wind, dust, tint] = [
            [30, 74, 26, '#9beada'],
            [68, 0, 86, '#ffda97'],
            [84, 64, 55, '#baa1ff'],
            [0, 0, 0, o.tint],
          ][i];
          Object.assign(o, { light, wind, dust, tint, fade: 0 });
          up();
          controls();
        }),
    );
    $('#together').onclick = () => {
      const other = opt[keys.find((x) => x !== k)];
      for (const p of ['light', 'wind', 'dust', 'tint', 'seconds', 'dir']) other[p] = o[p];
      up();
      notify('Both tracks now share the effect settings.');
    };
  }
  reset();
  controls();
  draw();
  tick(performance.now());
  if (group) return;
  const btn = $('#render'),
    job = $('#job');

  const pair = $('#renderBoth');
  const lock = (b) => {
    locked = b;
    $('#knobs').inert = b;
    $('.lanes').inert = b;
    pair.hidden = b;
    btn.disabled = false;
    btn.textContent = b ? 'Cancel render' : 'Render new version';
  };
  let stopJob;
  function encode(k, n, total) {
    return new Promise((resolve, reject) => {
      const t = snapshots[k],
        r = media.get(l[k]),
        settings = { ...opt[k] };
      worker = new Worker('/encode.js');
      const fail = (message) => {
        worker.terminate();
        reject(Error(message));
      };
      stopJob = () => fail('Render cancelled.');
      worker.onerror = () => fail('The renderer could not start. Try refreshing the page.');
      worker.onmessage = ({ data: d }) => {
        if (signal.aborted) return;
        if (d.error) return fail(d.error);
        if (!d.output) {
          job.innerHTML =
            '<progress max="' +
            total +
            '" value="' +
            (n + d.progress) +
            '"></progress>' +
            k +
            ' · ' +
            (d.width ? d.width + ' px · ' + d.index + ' / ' + d.total : 'Decoding…');
          return;
        }
        worker.terminate();
        resolve({
          id: 'motion-' + crypto.randomUUID(),
          name: r.name.slice(0, 65) + ' · ' + k + ' loop',
          local: true,
          rendered: true,
          credit: r.credit,
          source: r.source,
          license: r.license,
          blob: d.output,
          w: d.width,
          h: d.height,
          frames: d.frames,
          duration: d.duration,
          settings,
          track: k,
          origin: r.id,
        });
      };
      worker.postMessage({ blob: t.blob, rect: t.rect, kind: k, settings });
    });
  }
  async function renderSet(list) {
    if (locked) {
      stopJob?.();
      return;
    }
    source = false;
    reset();
    draw();
    controls();
    lock(true);
    job.textContent = 'Preparing artwork…';
    const entries = [];
    try {
      for (const k of list) {
        entries.push(await encode(k, entries.length, list.length));
        signal.throwIfAborted();
      }
      btn.disabled = true;
      btn.textContent = 'Saving…';
      await store(entries);
      const result = { ...l };
      let preview = '';
      for (const entry of entries) {
        const url = URL.createObjectURL(entry.blob),
          k = entry.track;
        media.set(entry.id, { ...entry, url });
        result[k] = entry.id;
        result[k[0] + 'c'] = center();
        preview +=
          '<div class="rendered"><img src="' +
          url +
          '" alt="Rendered ' +
          k +
          '"><div>' +
          entry.w +
          ' × ' +
          entry.h +
          ' · ' +
          (entry.blob.size / 1048576).toFixed(2) +
          ' MiB<br>' +
          entry.frames +
          ' frames · ' +
          sec(entry.duration) +
          '<br><a href="' +
          url +
          '" download="' +
          k +
          '.gif">Download ' +
          k +
          '</a></div></div>';
      }
      if (signal.aborted) return;
      job.innerHTML =
        preview +
        '<button id="useLoop" class="primary fill">' +
        (list.length === 2 ? 'Use both versions' : 'Use ' + list[0] + ' version') +
        '</button>';
      $('#useLoop').onclick = () => use(result);
    } catch (e) {
      if (!signal.aborted)
        job.textContent = e.message || 'Could not save these GIFs. Check browser storage.';
    } finally {
      stopJob = null;
      if (!signal.aborted) lock(false);
    }
  }
  btn.onclick = () => renderSet([active]);
  pair.onclick = () => renderSet(keys);
}
