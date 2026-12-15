import './calibration.js';
import { $, all, esc, photo, kinds } from './core.js';
import { play } from './profile.js';
const views = [
  'Profile',
  'Compact',
  'Mobile',
  'Server',
  'Group chat',
  'DM',
  'Voice',
  'Account',
  'Motion showcase',
  'Align screenshot',
];
const opts = (list, selected) =>
  list
    .map((v) => '<option ' + (v === selected ? 'selected' : '') + '>' + esc(v) + '</option>')
    .join('');
export function room({ look, shop, card, chat, face, modal, cleanup, read, put, notify, use }) {
  const l = structuredClone(look),
    cfg = read('room', {});
  let view = 0,
    ref,
    x = 0,
    y = 0,
    zoom = 100,
    walk,
    pressed = false,
    epoch = 0;
  const mode =
    cfg.mode ||
    (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Reduced motion' : 'Always play');
  modal(
    'Preview room',
    '<div id="environment"><div class="viewMenu">' +
      views.map((v, i) => '<button data-view="' + i + '">' + v + '</button>').join('') +
      '</div><div class="proofGrid"><div class="backdrop"><div id="full"></div></div><div id="roomControls"><div class="row"><button id="replay">Replay</button><button id="walk">Walkthrough</button></div><label>Cosmetic playback<select id="playMode">' +
      opts(['Always play', 'On interaction', 'Reduced motion'], mode) +
      '</select></label><label>Preview width <output id="widthOut"></output><input type="range" min="280" max="480" step="10" value="400" id="proofWidth"></label>' +
      Object.entries({
        light: 'Light background',
        square: 'Square avatars',
        prompt: 'Profile prompt',
        shimmer: 'Studio shimmer',
        still: 'Still artwork',
      })
        .map(
          ([k, v]) =>
            '<label class="tick"><input type="checkbox" data-pref="' +
            k +
            '" ' +
            (cfg[k] ? 'checked' : '') +
            '>' +
            v +
            '</label>',
        )
        .join('') +
      '<div id="roomSub"></div><p>Widths and timing are estimates. Studio shimmer is a preview of motion on still frames.</p></div></div></div>',
    'wide',
  );
  const root = $('#environment'),
    proof = $('#full');
  cleanup(() => {
    epoch++;
    clearInterval(walk);
    root.dispatchEvent(new Event('close'));
    if (ref) URL.revokeObjectURL(ref.src);
    play();
  });
  const place = (left, top, z) => {
    x = left;
    y = top;
    zoom = z;
    if (!ref) return;
    Object.assign(ref.style, {
      left: x + 'px',
      top: y + 'px',
      width: (ref.naturalWidth * z) / 100 + 'px',
    });
    $('#refZoom').value = z;
  };
  const slotFields = () =>
    Object.entries(kinds)
      .map(
        ([key, label]) =>
          '<label>' +
          label +
          '<select data-motion="' +
          key +
          '"><option value="none">None</option>' +
          shop
            .filter((a) => a.kind === key && (key === 'deco' || a.layers?.length))
            .map(
              (a) =>
                '<option value="' +
                a.id +
                '" ' +
                (a.id === l[key] ? 'selected' : '') +
                '>' +
                esc(a.title) +
                '</option>',
            )
            .join('') +
          '</select></label>',
      )
      .join('');
  const member = () => chat(l, 2),
    full = () => card(l, true);
  function screen() {
    const w = +$('#proofWidth').value;
    $('#widthOut').textContent = w + ' px';
    proof.style.width = (view === 2 ? Math.min(330, w) : w) + 'px';
    $('.backdrop').className =
      'backdrop' + (cfg.light ? ' daylight' : '') + (cfg.square ? ' squareMode' : '');
    const animate =
      !cfg.still && (cfg.mode === 'Always play' || (cfg.mode === 'On interaction' && pressed));
    proof.className = (cfg.shimmer && animate ? 'shimmer ' : '') + (animate ? 'running' : 'frozen');
    const content = [
      () => full() + chat(l) + member(),
      () => card(l),
      () => full() + member(),
      () => '<h3># general</h3>' + chat(l) + '<h4>Online</h4>' + member(),
      () => '<h3>Group chat</h3>' + member() + chat(l),
      () => '<h3>Direct messages</h3><div class="dmRow">' + member() + '</div>' + chat(l),
      () =>
        '<h3>Voice connected</h3><div class="talk">' +
        face(l, '80px') +
        '<strong>' +
        esc(l.name) +
        '</strong></div>' +
        member(),
      () =>
        '<div class="account">' +
        face(l, '36px', true) +
        '<div><strong>' +
        esc(l.name) +
        '</strong><small>' +
        esc(l.status || l.presence) +
        '</small></div><span class="spacer"></span>⚙</div>',
      () => full() + member() + '<div class="dmRow">' + member() + '</div>',
      () => '<div id="proof">' + full() + '</div>',
    ];
    proof.innerHTML = content[view]();
    if (cfg.prompt)
      proof
        .querySelector('.card')
        ?.insertAdjacentHTML('beforeend', '<span class="prompt">＋ What’s your hot take?</span>');
    if (view === 9 && ref) {
      $('#proof').append(ref);
      place(x, y, zoom);
      window.ScoutCalibrate.sync();
    }
    const iteration = ++epoch;
    if (!animate) {
      for (const img of proof.querySelectorAll('.aura,.plate,.portrait img,.banner img')) {
        if (!cfg.still && img.closest('.cut')) continue;
        img
          .decode()
          .then(() => {
            if (iteration !== epoch || !img.isConnected) return;
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            if (c.width * c.height > 8e6) return;
            c.getContext('2d').drawImage(img, 0, 0);
            c.className = img.className;
            c.style.cssText = img.style.cssText;
            img.replaceWith(c);
          })
          .catch(() => {});
      }
    }
    play();
  }
  function align() {
    $('#roomSub').innerHTML =
      '<label>Local screenshot<input id="refFile" type="file" accept="image/png,image/jpeg,image/webp"></label><label>Zoom<input id="refZoom" type="range" min="10" max="240" value="' +
      zoom +
      '"></label><label>Opacity<input type="range" id="opacity" value="50"></label><div class="row"><button id="autoAlign">Find card</button><button id="difference" aria-pressed="false">Difference</button></div><p id="calStatus"></p>';
    window.ScoutCalibrate.init({ $, img: () => ref, place });
    window.ScoutCalibrate.sync();
    $('#refFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file || file.size > 20 * 1024 * 1024 || !/^image\/(jpeg|webp|png)$/.test(file.type))
        return notify('Choose a screenshot under 20 MB.');
      const url = URL.createObjectURL(file);
      try {
        const image = await photo(url);
        if (!root.isConnected || view !== 9) {
          URL.revokeObjectURL(url);
          return;
        }
        if (ref) URL.revokeObjectURL(ref.src);
        ref = image;
        ref.className = 'screen';
        ref.draggable = false;
        ref.style.opacity = 0.5;
        ref.onpointerdown = (e) => {
          ref.setPointerCapture(e.pointerId);
          const a = e.clientX - x,
            b = e.clientY - y;
          ref.onpointermove = (ev) => {
            if (ref.hasPointerCapture(ev.pointerId)) place(ev.clientX - a, ev.clientY - b, zoom);
          };
        };
        $('#proof').append(ref);
        place(0, 0, 100);
        window.ScoutCalibrate.sync();
      } catch (e) {
        URL.revokeObjectURL(url);
        notify(e.message);
      }
    };
    $('#opacity').oninput = (e) => {
      if (ref) ref.style.opacity = e.target.value / 100;
    };
    $('#refZoom').oninput = (e) => place(x, y, +e.target.value);
  }
  function render() {
    all('[data-view]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.view === view));
    $('#roomSub').replaceChildren();
    screen();
    if (view === 8) {
      $('#roomSub').innerHTML =
        slotFields() + '<button class="primary fill" id="keepMotion">Use selection</button>';
      all('[data-motion]').forEach(
        (s) =>
          (s.onchange = () => {
            l[s.dataset.motion] = s.value;
            screen();
          }),
      );
      $('#keepMotion').onclick = () => use(l);
    }
    if (view === 9) align();
  }
  function stop() {
    clearInterval(walk);
    walk = null;
    $('#walk').textContent = 'Walkthrough';
  }
  all('[data-view]').forEach(
    (el) =>
      (el.onclick = () => {
        stop();
        view = +el.dataset.view;
        render();
      }),
  );
  $('#walk').onclick = () => {
    if (walk) return stop();
    $('#walk').textContent = 'Stop tour';
    walk = setInterval(() => {
      view = (view + 1) % 8;
      render();
    }, 3000);
  };
  $('#replay').onclick = () => {
    pressed = true;
    screen();
  };
  proof.onpointerenter = () => {
    if (cfg.mode === 'On interaction') {
      pressed = true;
      screen();
    }
  };
  proof.onpointerleave = () => {
    if (cfg.mode === 'On interaction') {
      pressed = false;
      screen();
    }
  };
  $('#proofWidth').oninput = screen;
  const save = () => {
    try {
      put('room', cfg);
    } catch {}
    screen();
  };
  cfg.mode = $('#playMode').value;
  $('#playMode').onchange = (e) => {
    cfg.mode = e.target.value;
    pressed = false;
    save();
  };
  all('[data-pref]').forEach(
    (el) =>
      (el.onchange = () => {
        cfg[el.dataset.pref] = el.checked;
        save();
      }),
  );
  render();
}
