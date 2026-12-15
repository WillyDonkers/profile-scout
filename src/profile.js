import { esc, clip, fonts, colors, tint } from './core.js';
export function templates(media, catalog) {
  function art(l, k) {
    const r = media.get(l[k]),
      p = clip(r, k, l[k[0] + 'c']);
    return (
      '<span class="cut ' +
      (k === 'avatar' ? 'portrait' : 'banner') +
      '"><img draggable="false" alt="' +
      k +
      '" style="' +
      p.css +
      '" src="' +
      esc(r.url || r.thumb) +
      '"></span>'
    );
  }
  function face(l, size, badge = false) {
    const d = catalog.get(l.deco);
    return (
      '<span class="face" style="--sz:' +
      size +
      '">' +
      art(l, 'avatar') +
      (d
        ? '<img class="aura" alt="" src="' +
          d.image +
          '?size=' +
          (parseInt(size) <= 80 && size.includes('px') ? 96 : 256) +
          '">'
        : '') +
      (badge
        ? '<em title="' + esc(l.presence) + '" style="--dot:' + colors[l.presence] + '"></em>'
        : '') +
      '</span>'
    );
  }
  function name(l) {
    const gradient =
      l.effect === 'Prism'
        ? [...l.prism, ...l.prism, l.prism[0]]
        : ['Solid', 'Neon', 'Toon', 'Pop'].includes(l.effect)
          ? [l.prism[0], l.prism[0]]
          : l.prism.slice(0, 2);
    return (
      '<b class="name ' +
      l.effect +
      '" style="--one:' +
      l.prism[0] +
      ';font-family:' +
      fonts[l.font] +
      ',Inter,sans-serif;--shine:linear-gradient(100deg,' +
      gradient.join(',') +
      ')">' +
      esc(l.name || l.handle || 'Display name') +
      '</b>'
    );
  }
  function cosmetics(l) {
    const rim = catalog.get(l.frame),
      fx = catalog.get(l.fx);
    const parts = (rim?.layers || [])
      .map((r) => {
        const w = Math.min(22, (100 * r.left) / r.frameWidth),
          y = Math.min(42, (100 * r.top) / r.frameWidth);
        return (
          '<span class="rim" style="width:' +
          (100 + 2 * w) +
          '%;left:' +
          -w +
          '%;' +
          (r.bottom ? 'bottom' : 'top') +
          ':' +
          -y +
          'cqw"><img alt="" src="' +
          r.src +
          '"></span>'
        );
      })
      .join('');
    const effect = (fx?.layers || [])
      .map((r) => {
        const cycle = (r.duration || 5200) + (r.gap || 0);
        return (
          '<img alt="" class="fx" data-start="' +
          r.start +
          '" data-loop="' +
          (r.loop ? cycle : 0) +
          '" data-duration="' +
          r.duration +
          '" data-src="' +
          r.src +
          '" style="width:' +
          r.width / 4.5 +
          '%;left:' +
          r.x / 4.5 +
          '%;top:' +
          r.y / 4.5 +
          'cqw">'
        );
      })
      .join('');
    return [parts, effect];
  }
  function card(l, full = false) {
    const [f, fx] = cosmetics(l);
    return (
      '<div class="cardOuter ' +
      (f ? 'framed' : '') +
      '"><div class="card" style="--top:' +
      tint(l.theme[0], 0.4) +
      ';--bottom:' +
      tint(l.theme[1], 0.35) +
      '">' +
      art(l, 'banner') +
      face(l, '30cqw', true) +
      '<div class="bio">' +
      name(l) +
      '<div class="handle">' +
      esc(l.handle) +
      (l.tag ? ' <span class="tag">' + esc(l.tag) + '</span>' : '') +
      (l.pronouns ? ' &nbsp;·&nbsp; ' + esc(l.pronouns) : '') +
      '</div>' +
      (l.status ? '<div class="customStatus">' + esc(l.status) + '</div>' : '') +
      '<div class="msg"><span>Message</span><span>•••</span></div>' +
      (full && l.bio ? '<h4>Bio</h4><p>' + esc(l.bio) + '</p>' : '') +
      (full && l.since ? '<h4>Member Since</h4><p>' + esc(l.since) + '</p>' : '') +
      '</div>' +
      fx +
      '</div>' +
      f +
      '</div>'
    );
  }
  function chat(l, v = 0) {
    const plate = catalog.get(l.plate);
    const role =
      l.roleStyle === 'Gradient'
        ? [l.role, l.roleEnd || '#daaafb']
        : l.roleStyle === 'Holographic'
          ? ['#c2a0ff', '#a2edff', '#ffc4db', '#c2a0ff']
          : null;
    const ink = role
      ? 'background:linear-gradient(105deg,' +
        role.join(',') +
        ');background-clip:text;color:transparent'
      : 'color:' + l.role;
    return (
      '<div class="chat ' +
      (v === 2 ? 'member' : '') +
      '">' +
      (v === 2 && plate
        ? '<img alt="" class="plate" src="' + (plate.layers?.[0]?.src || plate.image) + '">'
        : '') +
      face(l, v === 2 ? '34px' : '40px', v === 2) +
      '<div>' +
      (v === 2
        ? '<strong style="' + ink + '">' + esc(l.name) + '</strong>'
        : name(l) + '<small>Today at 8:32 PM</small><p>' + esc(l.message) + '</p>') +
      '</div></div>'
    );
  }
  return { art, face, card, chat, name };
}
const timers = new Map();
export function play() {
  for (const [el, ids] of timers)
    if (!el.isConnected) {
      ids.forEach(clearTimeout);
      timers.delete(el);
    }
  for (const el of document.querySelectorAll('.fx')) {
    if (timers.has(el)) continue;
    const ids = [];
    timers.set(el, ids);
    if (
      el.closest('.frozen') ||
      (!el.closest('.running') && matchMedia('(prefers-reduced-motion: reduce)').matches)
    )
      continue;
    const time = Number(el.dataset.duration),
      loop = Number(el.dataset.loop);
    const run = () => {
      if (!el.isConnected) {
        timers.delete(el);
        return;
      }
      el.src = el.dataset.src;
      el.style.opacity = 1;
      if (time)
        ids[1] = setTimeout(() => {
          el.style.opacity = 0;
          el.removeAttribute('src');
        }, time);
      if (loop && time) ids[0] = setTimeout(run, loop);
    };
    ids[0] = setTimeout(run, Number(el.dataset.start));
  }
}
