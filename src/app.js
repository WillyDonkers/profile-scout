import './tray.js';
import { anime, animeArt } from './anilist.js';
import './site.css';
import './tray.css';
import './suite.css';
import './sharing.css';
import './tour.css';
import { installTour } from './tour.js';
import { temporary } from './core.js';
import { openLink, saveCopy } from './links.js';
import { shareDialog, privacyView, openFailure } from './sharing.js';
import { sampleOverlay } from './scan.js';
import { motion } from './motion.js';
import { sample, styles } from './core.js';
import { room } from './room.js';
import { restore } from './restore.js';
import {
  $,
  all,
  esc,
  center,
  clamp,
  fresh,
  kinds,
  fonts,
  providers,
  colors,
  clip,
  photo,
  grab,
  store,
  inspect,
  pack,
  framing,
} from './core.js';
import { templates, play } from './profile.js';
import {
  ShieldCheck,
  Share2,
  Search,
  Upload,
  CircleHelp,
  Download,
  Heart,
  Grid3x3,
  LayoutGrid,
  Circle,
  Info,
  ExternalLink,
  Undo2,
  Redo2,
  Maximize2,
  ChevronDown,
  ScanLine,
  ScanFace,
  Crop,
  RotateCcw,
  ArrowRight,
  PanelRight,
  X,
  Check,
  Plus,
  Image,
  Bookmark,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Palette,
  Star,
  ChevronRight,
  RefreshCw,
  Copy,
} from 'lucide';
const icons = {
  ShieldCheck,
  Share2,
  Search,
  Upload,
  CircleHelp,
  Download,
  Heart,
  Grid3x3,
  LayoutGrid,
  Circle,
  Info,
  ExternalLink,
  Undo2,
  Redo2,
  Maximize2,
  ChevronDown,
  ScanLine,
  ScanFace,
  Crop,
  RotateCcw,
  ArrowRight,
  PanelRight,
  X,
  Check,
  Plus,
  Image,
  Bookmark,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Palette,
  Star,
  ChevronRight,
  RefreshCw,
  Copy,
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  icons[k]
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([key, v]) => key + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('') +
  '</svg>';
for (const el of all('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
const clone = structuredClone,
  pressed = (b, v) => b.setAttribute('aria-pressed', String(!!v)),
  dialog = $('#dialog'),
  body = $('#body');
const option = (key, title, value) =>
  '<option value="' +
  esc(key) +
  '" ' +
  (key === value ? 'selected' : '') +
  '>' +
  esc(title) +
  '</option>';
const link = (url, title) =>
  url?.startsWith('https://')
    ? '<a target="_blank" rel="noopener noreferrer" href="' +
      esc(url) +
      '">' +
      esc(title) +
      ' ↗</a>'
    : '';
let timer, onClose;
const toast = $('#toast');
document.addEventListener(
  'load',
  (e) => {
    const i = e.target;
    if (i.matches?.('.rim img') && i.naturalHeight > i.naturalWidth * 1.1)
      i.parentElement.classList.add('spanning');
  },
  true,
);
function notify(text) {
  clearTimeout(timer);
  const el = toast;
  (document.querySelector('dialog[open]') || document.body).append(el);
  el.hidden = false;
  el.textContent = text;
  timer = setTimeout(() => (el.hidden = true), 4100);
}
const error = (e) => notify(e?.message || 'Unable to finish. Please try again.');
function modal(title, content, cls = '') {
  onClose?.();
  onClose = null;
  dialog.className = cls;
  $('#modalHead h2').textContent = title;
  body.innerHTML = content;
  body.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  play();
}
$('#dismiss').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  if (!dialog.open) {
    body.replaceChildren();
    onClose?.();
    onClose = null;
    play();
  }
});
const [stock, shop, local] = await Promise.all([
  fetch('/starters.json').then((r) => r.json()),
  fetch('/items.json').then((r) => r.json()),
  store().catch(() => {
    notify('Browser storage unavailable. Keep this tab open.');
    return [];
  }),
]);
const media = new Map(stock.map((r) => [r.id, { ...r, url: '/art/' + r.id + '.webp' }]));
const neutral = document.createElement('canvas');
neutral.width = 1000;
neutral.height = 350;
const bg = neutral.getContext('2d');
bg.fillStyle = '#5865f2';
bg.fillRect(0, 0, 1000, 350);
const blank = await new Promise((ok) => neutral.toBlob(ok));
media.set('plain', {
  id: 'plain',
  name: 'Default banner',
  w: 1000,
  h: 350,
  url: URL.createObjectURL(blank),
  blob: blank,
});
const defaults = ['Blurple', 'Gray', 'Green', 'Yellow', 'Red', 'Pink'].map((name, i) => ({
  id: 'discord' + i,
  name: 'Discord · ' + name,
  w: 256,
  h: 256,
  url: 'https://cdn.discordapp.com/embed/avatars/' + i + '.png',
  credit: 'Discord',
}));
for (const r of defaults) media.set(r.id, r);
for (const r of local) media.set(r.id, { ...r, url: URL.createObjectURL(r.blob) });
const catalog = new Map(shop.map((r) => [r.id, r]));
const { card, face, chat, art } = templates(media, catalog);
// A shared URL never boots the regular autosave workspace.
const sessionData = new Map();
let shareError = '';
if (temporary) {
  document.body.classList.add('temporary');
  $('#guestBar').hidden = false;
  $('[data-tab=library]').textContent = 'Session';
  $('main').inert = $('#top').inert = true;
  try {
    const { look, missing } = await openLink(media, catalog);
    sessionData.set('draft', look);
    sessionData.set('prefs', { tab: 'studio' });
    sessionData.set('moonwatchUpgrade', true);
    sessionData.set('workshop', {
      slot: 0,
      studioStarted: true,
      slots: [{ look, undo: [], redo: [] }],
    });
    $('#guestInfo').textContent =
      'Temporary Studio · Edits stay in this tab.' +
      (missing.length ? ' Unavailable: ' + missing.join(', ') + '.' : '');
  } catch (e) {
    shareError = e.message || 'Could not open this shared look.';
  } finally {
    $('main').inert = $('#top').inert = false;
  }
}
const read = (k, f) => {
  if (temporary) return clone(sessionData.get(k) ?? f);
  try {
    return JSON.parse(localStorage.getItem('ps1.' + k)) ?? f;
  } catch {
    return f;
  }
};
const put = (k, v) =>
  temporary ? sessionData.set(k, clone(v)) : localStorage.setItem('ps1.' + k, JSON.stringify(v));
$('#accountNotice').hidden = read('noticeDismissed', false);
$('#hideNotice').onclick = () => {
  $('#accountNotice').hidden = true;
  try {
    put('noticeDismissed', true);
  } catch {}
};
const valid = (l) =>
  l &&
  media.has(l.avatar) &&
  media.has(l.banner) &&
  ['ac', 'bc', 'prism', 'theme'].every((k) => Array.isArray(l[k])) &&
  [...l.prism, ...l.theme, l.role].every((c) => /^#[0-9a-f]{6}$/i.test(c)) &&
  Object.hasOwn(fonts, l.font) &&
  styles.includes(l.effect) &&
  l.theme.length === 2 &&
  l.prism.length === 5 &&
  ['ac', 'bc'].every((k) => l[k].length === 3 && l[k].every(Number.isFinite)) &&
  Object.hasOwn(colors, l.presence) &&
  (!l.roleEnd || /^#[\da-f]{6}$/i.test(l.roleEnd));
// Only replace an untouched copy of the former starter. Saved looks, undo
// entries, snapshots and pins are deliberate copies and stay as selected.
const sameLook = (look, template) =>
  look != null &&
  Object.keys(look).length === Object.keys(template).length &&
  Object.entries(template).every(([key, v]) => JSON.stringify(look[key]) === JSON.stringify(v));
const oldPortrait = 'face8';
const oldStarter = { ...sample(), avatar: oldPortrait };
function upgradeStarter() {
  if (read('moonwatchUpgrade', false) || !media.has(sample().avatar)) return;
  try {
    for (const key of ['draft', 'trying']) {
      const look = read(key, null);
      if (sameLook(look, oldStarter)) put(key, sample());
    }
    const previous = read('workshop', null);
    if (Array.isArray(previous?.slots)) {
      let changed = false;
      for (const s of previous.slots) {
        if (sameLook(s?.look, oldStarter)) {
          s.look = sample();
          changed = true;
        }
      }
      if (changed) put('workshop', previous);
    }
    put('moonwatchUpgrade', true);
  } catch {
    notify(
      'Could not update the starter in browser storage. Use Moonwatch in Studio to update the avatar.',
    );
  }
}
const isNewVisitor =
  !temporary &&
  !read('tour', null) &&
  !read('prefs', null) &&
  !read('moonwatchUpgrade', false) &&
  !read('draft', null) &&
  !read('workshop', null) &&
  !read('library', null) &&
  !local.length;
upgradeStarter();
const previousDraft = read('draft', null);
let draft = valid(previousDraft) ? previousDraft : fresh();
let tab = 'art',
  kind = 'avatar',
  trial = null,
  term = '',
  phase = 0,
  progress = '',
  paused = false,
  liked = false,
  square = false,
  circular = false,
  busy = false;
let current = () => trial || draft,
  results = [],
  active = [],
  replies = {},
  bookmarks = new Set(read('favorites', [])),
  seen = new Set(read('seen', [])),
  baseline = new Set(),
  owned = new Set(read('owned', [])),
  stars = new Set(read('stars', []));
const tray = read('tray', []).filter(valid).slice(0, 3),
  saved = read('library', []).filter((s) => valid(s.look)),
  pending = new Map(),
  frames = new Map();
const session = read('workshop', {}),
  prefs = read('prefs', {});
const slots = [0, 1].map((i) => {
  const s = session?.slots?.[i],
    look = valid(s?.look) ? s.look : i === 0 ? draft : fresh();
  const stack = (k) => (Array.isArray(s?.[k]) ? s[k].filter(valid).slice(-35) : []);
  return { look, undo: stack('undo'), redo: stack('redo') };
});
let slot = session.slot === 1 ? 1 : 0,
  undo = slots[slot].undo,
  redo = slots[slot].redo,
  stored = true;
draft = slots[slot].look;
// Find artwork starts with the Discord placeholder. The first visit to an
// unused Studio draft A opens the featured look. B stays blank for comparison.
const previousA = session.slots?.[0]?.look ?? previousDraft;
let startWithSample =
  session.studioStarted !== true &&
  (!previousA || sameLook(previousA, fresh())) &&
  !slots[0].undo.length &&
  !slots[0].redo.length &&
  media.has(sample().avatar);
const locks = new Set(read('locks', []));
const stamp = () => {
  if ($('#saveState'))
    $('#saveState').textContent = temporary
      ? 'Your drafts are untouched'
      : stored
        ? 'Saved in this browser'
        : 'Not saved · export a copy';
};
function persist() {
  slots[slot] = { look: draft, undo, redo };
  try {
    put('workshop', { slots, slot, studioStarted: !startWithSample });
    put('draft', draft);
    stored = true;
  } catch {
    stored = false;
    notify('Storage is full. Export a copy before closing this tab.');
  }
  stamp();
}
function swap(n, copy = false) {
  if (n === slot) return;
  const from = clone(draft);
  trial = null;
  slot = n;
  ({ look: draft, undo, redo } = slots[slot]);
  edit.last = null;
  if (copy) {
    if (n === 0) startWithSample = false;
    edit(from);
  }
  persist();
  go('studio');
}
let scratch = '',
  clearing = false;
function rememberTrial() {
  const snap = trial ? JSON.stringify(trial) : '';
  if (scratch === snap) return;
  const pick = trial && clone(trial);
  if (pick && [pick.avatar, pick.banner].some((id) => !media.get(id)?.url)) return;
  scratch = snap;
  try {
    if (!pick) {
      put('trying', null);
      for (const k of ['avatar', 'banner']) store('trying-' + k, true).catch(() => {});
      return;
    }
    const items = [...new Set([pick.avatar, pick.banner])]
      .map((id) => media.get(id))
      .filter((r) => r.provider && !r.local);
    if (!items.length) {
      put('trying', pick);
      for (const k of ['avatar', 'banner']) store('trying-' + k, true).catch(() => {});
      return;
    }
    Promise.all(
      items.map((r) => {
        const { url, thumb, full, ...row } = r;
        return store({
          ...row,
          id: 'trying-' + (r.id === pick.avatar ? 'avatar' : 'banner'),
          original: r.id,
          temporary: true,
        });
      }),
    )
      .then(() => {
        if (scratch === snap) put('trying', pick);
      })
      .catch(() => {
        if (scratch === snap) notify('Could not save this temporary selection.');
      });
  } catch {
    stored = false;
    stamp();
  }
}
const selectedSources = new Set(
  read('sources', Object.keys(providers)).filter((k) => Object.hasOwn(providers, k)),
);
if (!selectedSources.size) Object.keys(providers).forEach((k) => selectedSources.add(k));
let recent = [],
  pinLink = false,
  listed = !!prefs.list,
  gridData = [];
const display = Object.fromEntries(Object.keys(providers).map((k) => [k, providers[k]]));
const itemLabel = (id) => catalog.get(id)?.title || 'None';
const price = (r) =>
  r?.currency === 'USD'
    ? '$' + Number(r.price).toFixed(2)
    : r?.currency === 'Orbs'
      ? Number(r.price).toLocaleString() + ' Orbs'
      : 'Price unavailable';
function cost(l) {
  const a = Object.keys(kinds)
    .map((k) => catalog.get(l[k]))
    .filter((r) => r && !owned.has(r.id));
  const sum = (k) => a.filter((r) => r.currency === k).reduce((s, r) => s + r.price, 0);
  const usd = sum('USD'),
    orbs = sum('Orbs');
  return (
    [
      usd ? '$' + usd.toFixed(2) : '',
      orbs ? orbs.toLocaleString() + ' Orbs' : '',
      a.some((r) => !r.currency) ? 'Unpriced' : '',
    ]
      .filter(Boolean)
      .join(' + ') || 'No extras'
  );
}
async function keep(id) {
  const r = media.get(id);
  if (!r || !r.url) throw Error('Wait for the original image or try again.');
  if (!r.provider || r.local) return;
  if (!r.blob) throw Error('The original is unavailable.');
  const { url, thumb, full, ...copy } = r;
  await store({ ...copy, local: true });
  r.local = true;
}
async function retain(l) {
  await Promise.all([keep(l.avatar), keep(l.banner)]);
}
const comparison = window.createLookTray({
  compareMotion: () => openMotion(clone(tray)),
  root: document.body,
  items: tray,
  save: () => put('tray', tray),
  apply: (l) => commit(l),
  card,
  face,
  chat,
  esc,
  notify,
  describe: (l) => itemLabel(l.deco) + ' · ' + cost(l),
  review: (l) => inspect(l, media, catalog),
});
const enablePin = comparison.bind($('#dock'), async () => {
  const snap = clone(current());
  await retain(snap);
  return snap;
});
new MutationObserver(play).observe($('#lookTray'), { childList: true });
function edit(l, group = '') {
  if (JSON.stringify(l) === JSON.stringify(draft)) return;
  if (!group || group !== edit.last || Date.now() - edit.time > 900) undo.push(clone(draft));
  if (undo.length > 35) undo.shift();
  edit.last = group;
  edit.time = Date.now();
  redo.length = 0;
  draft = clone(l);
  try {
    persist();
  } catch {
    notify('Draft only saved for this tab. Check browser storage.');
  }
}
function change(l, group = '') {
  if (tab === 'art') trial = clone(l);
  else edit(l, group);
  preview();
}
function commit(l) {
  if (slot === 0 && startWithSample) {
    startWithSample = false;
    if (sameLook(l, draft)) persist();
  }
  edit(l);
  trial = null;
  go('studio');
  document.body.classList.remove('peek');
  notify('In Studio. Undo restores the last draft.');
}
async function adopt(l) {
  try {
    const picked = clone(l);
    await retain(picked);
    commit(picked);
  } catch (e) {
    error(e);
  }
}
function preview() {
  $('.sidehead h2').textContent = trial ? 'Trying artwork' : 'Live preview';
  $('#peek').setAttribute(
    'aria-label',
    document.body.classList.contains('peek')
      ? temporary && tab === 'studio'
        ? 'Edit in Studio'
        : 'Back to workspace'
      : 'Live preview',
  );
  const l = current(),
    source = media.get(l[kind]),
    ready = !!source.url && !!media.get(l.avatar).url && !!media.get(l.banner).url;
  $('#mock').innerHTML = card(l, temporary);
  $('.first').hidden = !l.avatar.startsWith('discord');
  rememberTrial();
  savePrefs();
  $('#sizes').innerHTML = [80, 48, 32]
    .map((n) => '<div>' + face(l, n + 'px') + '<small>' + n + ' px</small></div>')
    .join('');
  $('#sizes').classList.toggle('squareMode', square);
  $('#chat').innerHTML = chat(l) + (l.plate !== 'none' ? chat(l, 2) : '');
  $('#decotitle').textContent = itemLabel(l.deco);
  $('#toggle').innerHTML = icon(l.deco === 'none' ? 'ToggleLeft' : 'ToggleRight');
  pressed($('#toggle'), l.deco !== 'none');
  const w = Math.round(clip(source, kind, l[kind[0] + 'c']).rect[2]);
  const small = w < (kind === 'avatar' ? 128 : 400);
  $('#quality').textContent = source.fail
    ? 'Thumbnail only'
    : !ready
      ? 'Loading original…'
      : small
        ? 'Small crop · ' + w + ' px'
        : source.w + ' × ' + source.h + ' · ' + (kind === 'avatar' ? 'Avatar' : 'Banner');
  $('#quality').classList.toggle('warn', !!source.fail || small);
  $('#retry').hidden = !source.fail;
  $('#commit').innerHTML =
    tab === 'art'
      ? 'Use in Studio ' + icon('ArrowRight')
      : icon('Bookmark') + (temporary ? ' Save a copy' : ' Save look');
  for (const b of all('#auto,#edit,#check,#commit,#export,#share')) b.disabled = !ready;
  enablePin(ready);
  $('[data-act="undo"]').disabled = !trial && !undo.length;
  $('[data-act="redo"]').disabled = !!trial || !redo.length;
  $('#tip').textContent =
    source.name + '  ·  ' + (display[source.provider] || source.credit || 'On this device');
  $('#peek').innerHTML =
    icon('PanelRight') +
    (document.body.classList.contains('peek')
      ? temporary && tab === 'studio'
        ? 'Edit in Studio'
        : 'Back to workspace'
      : 'Live preview');
  for (const tile of all('.tile.selected')) tile.classList.remove('selected');
  for (const tile of all('.tile')) if (tile.dataset.id === l[kind]) tile.classList.add('selected');
  play();
}
async function original(r) {
  if (r.url) return r;
  if (pending.has(r.id)) return pending.get(r.id);
  const disposable = [...media.values()].filter(
    (a) =>
      a.provider &&
      a.url &&
      !a.local &&
      a.id !== current().avatar &&
      a.id !== current().banner &&
      !pending.has(a.id),
  );
  let bytes = disposable.reduce((s, a) => s + (a.blob?.size || 0), 0);
  while (disposable.length > 6 || bytes > 32000000) {
    const old = disposable.shift();
    bytes -= old.blob?.size || 0;
    URL.revokeObjectURL(old.url);
    delete old.blob;
    delete old.url;
    const rendered = $('.tile[data-id="' + old.id + '"] img');
    if (rendered) rendered.src = old.thumb;
  }
  const job = (async () => {
    r.fail = false;
    try {
      const blob = await grab(r.full),
        url = URL.createObjectURL(blob);
      let i;
      try {
        i = await photo(url);
      } catch {
        URL.revokeObjectURL(url);
        throw Error('Cannot decode the full-size artwork.');
      }
      Object.assign(r, { blob, url, w: i.naturalWidth, h: i.naturalHeight });
      return r;
    } catch (e) {
      r.fail = true;
      throw e;
    } finally {
      pending.delete(r.id);
    }
  })();
  pending.set(r.id, job);
  return job;
}
let loadingTimer = {};
function select(r) {
  const l = clone(current());
  l[kind] = r.id;
  l[kind[0] + 'c'] = frames.get(kind + r.id) || center();
  trial = l;
  if (r.provider) remember(r.id);
  if (innerWidth <= 800) document.body.classList.add('peek');
  preview();
  clearTimeout(loadingTimer[kind]);
  if (!r.url)
    loadingTimer[kind] = setTimeout(async () => {
      try {
        await original(r);
      } catch (e) {
        if (current()[kind] === r.id) error(e);
      }
      if ([current().avatar, current().banner].includes(r.id)) preview();
    }, 160);
}
$('#retry').onclick = () => {
  const r = media.get(current()[kind]);
  r.fail = false;
  select(r);
};
window.addEventListener('pagehide', () => {
  if (clearing) return;
  try {
    put('seen', [...seen]);
  } catch {}
});
function remember(id) {
  if (prefs.history === false || !id.startsWith('art-') || seen.has(id)) return;
  seen.add(id);
  if (seen.size > 4000) seen.delete(seen.keys().next().value);
  clearTimeout(remember.t);
  remember.t = setTimeout(() => {
    try {
      put('seen', [...seen]);
    } catch {}
  }, 350);
}
// A horizontal fingerprint plus luminance bins catches mirrored and recompressed art.
const prints = new Map();
function repeated(img, id) {
  if (prints.has(id)) return false;
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 8;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, 9, 8);
  const p = ctx.getImageData(0, 0, 9, 8).data;
  const lum = Array.from(
    { length: 72 },
    (_, n) => p[4 * n] * 0.3 + p[4 * n + 1] * 0.59 + p[4 * n + 2] * 0.11,
  );
  const flipped = lum.map((_, n) => lum[n + 8 - 2 * (n % 9)]);
  const agrees = (a, b) => {
    let distance = 0,
      changes = 0;
    for (let i = 0; i < 72; i++) {
      distance += Math.abs(a[i] - b[i]);
      if (distance > 660) return false;
      if (i % 9 !== 8 && a[i] > a[i + 1] !== b[i] > b[i + 1] && Math.abs(a[i] - a[i + 1]) > 5)
        changes++;
    }
    return changes <= 6;
  };
  for (const [key, other] of prints)
    if (key !== id && (agrees(lum, other) || agrees(flipped, other))) return true;
  prints.set(id, lum);
  if (prints.size > 1200) prints.delete(prints.keys().next().value);
  return false;
}
const watch = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const tile = e.target;
      clearTimeout(tile.timer);
      if (e.intersectionRatio >= 0.5)
        tile.timer = setTimeout(() => {
          if (tile.isConnected && tab === 'art' && !document.hidden) remember(tile.dataset.id);
        }, 400);
    }
  },
  { root: $('#scroll'), threshold: 0.5 },
);
function tile(r) {
  const selected = r.id === current()[kind],
    title = (display[r.provider] || 'Studio') + ' · ' + r.name;
  const t = document.createElement('article');
  t.className = 'tile' + (selected ? ' selected' : '');
  t.dataset.id = r.id;
  t.innerHTML =
    '<button class="shot" aria-label="' +
    esc(title) +
    '"><img draggable="false" alt="" loading="lazy"><span>' +
    esc(title) +
    '</span></button><button class="love" title="Save artwork" aria-label="Save artwork" aria-pressed="' +
    bookmarks.has(r.id) +
    '">' +
    icon('Heart') +
    '</button><i>' +
    icon('Check') +
    '</i>';
  const i = t.querySelector('img');
  i.onerror = () => {
    if (r.thumb && !i.dataset.tried) {
      i.dataset.tried = 1;
      i.src = r.full;
    } else {
      t.hidden = true;
      moreSoon();
    }
  };
  i.onload = () => {
    if (!r.w || r.w === 1) {
      r.w = i.naturalWidth;
      r.h = i.naturalHeight;
    }
    if (
      t.isConnected &&
      ['Match colors', 'Motion ideas', 'Quiet palette'].includes($('#sort').value)
    )
      analyzeTile(r, i);
    if (
      t.isConnected &&
      r.provider &&
      !liked &&
      !r.local &&
      current()[kind] !== r.id &&
      repeated(i, r.id)
    ) {
      t.hidden = true;
      r.duplicate = true;
      moreSoon();
      $('#count').textContent = all('.tile:not([hidden])').length + ' images';
    }
  };
  if (r.provider === 'anilist' && !r.url) i.crossOrigin = 'anonymous';
  i.src = r.url || r.thumb;
  t.querySelector('.shot').onclick = () => select(r);
  t.querySelector('.shot').ondblclick = async () => {
    try {
      await original(r);
      if (current()[kind] === r.id) cropEditor();
    } catch (e) {
      error(e);
    }
  };
  t.insertAdjacentHTML(
    'beforeend',
    '<div class="listInfo"><strong>' +
      esc(r.name) +
      '</strong><small>' +
      esc(r.credit || display[r.provider] || 'Studio') +
      '</small>' +
      link(r.source, 'View source ↗') +
      '</div>',
  );
  t.querySelector('.love').onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      if (bookmarks.has(r.id)) bookmarks.delete(r.id);
      else {
        await original(r);
        await keep(r.id);
        bookmarks.add(r.id);
      }
      put('favorites', [...bookmarks]);
      pressed(b, bookmarks.has(r.id));
      if (liked) showGrid();
    } catch (e) {
      error(e);
    } finally {
      b.disabled = false;
    }
  };
  if (r.provider) watch.observe(t);
  return t;
}
function showGrid(reset = false) {
  const grid = $('#grid');
  watch.disconnect();
  const target = kind === 'avatar';
  const official = results.find(
    (r) =>
      r.provider === 'genshin' &&
      r.name.toLowerCase().includes(
        term
          .toLowerCase()
          .replace(/\b(genshin impact|genshin|portrait|fanart|avatar|pfp|banner|wallpaper)\b/gi, '')
          .trim(),
      ),
  );
  const focused =
    (!!official ||
      !!(
        busy &&
        /^(venti|kazuha|zhongli|furina|nahida|lumine|xiao|raiden|wanderer|childe|ayaka|alhaitham|arlecchino|ganyu|neuvillette)$/i.test(
          term,
        )
      )) &&
    $('#source').value === 'all' &&
    !!term &&
    !liked;
  $('#focusLabel').hidden = !focused;
  let a = liked
    ? [...bookmarks]
        .reverse()
        .map((id) => media.get(id))
        .filter(Boolean)
    : term
      ? results.filter((r) => !r.duplicate && (!$('#hideSeen').checked || !baseline.has(r.id)))
      : stock.filter((r) => r.kind === kind).map((r) => media.get(r.id));
  if (!term && !liked && target) {
    const first = new Set([30, 0, 3, 9, 27, 4, 10, 12, 13, 24].map((i) => 'face' + i));
    a = [
      ...[...first].filter((id) => media.has(id)).map((id) => media.get(id)),
      ...a.filter((r) => !first.has(r.id)),
    ];
  }
  if (focused && $('#focusResults').checked)
    a = a.filter((r) => !['anilist', 'mangadex', 'openverse'].includes(r.provider));
  if (term && !liked && $('#sort').value !== 'As found') {
    const recognised = ['safebooru', 'konachan', 'genshin'].some((n) =>
      a.some((r) => r.provider === n),
    );
    const score = (r) =>
      (recognised && ['openverse', 'anilist', 'mangadex'].includes(r.provider) ? 2.5 : 0) +
      Math.abs(Math.log((r.w || 1) / (r.h || 1) / (target ? 1 : 2.86))) +
      (r.provider === 'genshin' ? -1 : 0) +
      (target && r.provider === 'safebooru' ? -0.55 : 0);
    a.sort(
      $('#sort').value === 'Best fit'
        ? (a, b) => score(a) - score(b)
        : (a, b) => b.w * b.h - a.w * a.h,
    );
  }
  $('#heading').textContent = liked ? 'Saved artwork' : term || 'Starter collection';
  $('#count').textContent = a.length + ' ' + (a.length === 1 ? 'image' : 'images');
  $('#startOver').hidden = !term && !liked;
  gridData = a;
  grid.className = kind + (circular && target ? ' circleGrid' : '') + (listed ? ' listGrid' : '');
  pressed($('#onlyHeart'), liked);
  const old = new Map([...grid.children].map((t) => [t.dataset.id, t]));
  const next = a.map((r) => old.get(r.id) || tile(r));
  grid.replaceChildren(...next);
  for (const t of next) if (t.dataset.id.startsWith('art-')) watch.observe(t);
  if (reset) $('#scroll').scrollTop = 0;
  $('#pause').hidden = !term || liked;
  $('#pause').textContent = paused ? 'Resume' : 'Pause loading';
  $('#pinterest').hidden = !pinLink;
  $('#pinterest').href = 'https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(term);
  if (['Match colors', 'Motion ideas', 'Quiet palette'].includes($('#sort').value)) {
    for (const t of next) {
      const img = t.querySelector('.shot img');
      if (img.naturalWidth) analyzeTile(media.get(t.dataset.id), img);
    }
    rankTiles();
  } else for (const t of next) t.style.order = '';

  $('#loading').textContent =
    progress ||
    (!a.length
      ? liked
        ? 'Tap a heart on a result to save it here.'
        : results.length
          ? 'These results were seen before. Turn off Hide seen or load more.'
          : 'No results. Try another term or check Sources.'
      : '');
  $('#more').hidden = !term || liked || busy || !active.length;
  if (!busy && (a.length > 0 || active.some((s) => s.page <= 4))) moreSoon();
}
function moreSoon() {
  clearTimeout(moreSoon.t);
  moreSoon.t = setTimeout(() => {
    const el = $('#scroll');
    if (
      tab === 'art' &&
      !liked &&
      term &&
      !busy &&
      !paused &&
      active.length &&
      el.scrollHeight - el.scrollTop < el.clientHeight * 2 &&
      results.length < 1300
    )
      loadMore();
  }, 170);
}
$('#scroll').onscroll = moreSoon;
function search(value) {
  phase++;
  $('#sourceInfo').classList.remove('partial');
  $('#sourceInfo').title = 'Source results';
  $('#focusResults').checked = true;
  term = value.trim();
  $('#term').value = term;
  liked = false;
  busy = false;
  results = [];
  baseline = new Set(prefs.history === false ? [] : seen);
  replies = {};
  progress = '';
  paused = false;
  const provider = $('#source').value;
  if (term && prefs.recent) {
    recent = [term, ...recent.filter((x) => x !== term)].slice(0, 10);
    $('#recentSearch').innerHTML = recent.map((v) => option(v, v)).join('');
  }
  for (const [key, r] of media) {
    if (
      !r.provider ||
      r.local ||
      current().avatar === key ||
      current().banner === key ||
      pending.has(key)
    )
      continue;
    if (r.url) URL.revokeObjectURL(r.url);
    media.delete(key);
    frames.delete('avatar' + key);
    frames.delete('banner' + key);
  }
  prints.clear();
  const groups = {
    all: Object.keys(providers),
    custom: [...selectedSources],
    wide: ['wallhaven', 'konachan', 'openverse'],
    fan: ['safebooru', 'konachan', 'anilist', 'mangadex'],
  };
  active = (groups[provider] || [provider]).map((id) => ({ id, page: 1 }));
  go('art');
  $('#scroll').scrollTop = 0;
  if (term) loadMore();
}
async function loadMore() {
  if (busy || !term || !active.length) return;
  const id = phase;
  busy = true;
  progress = 'Finding artwork…';
  showGrid();
  const found = new Set(results.map((r) => r.id)),
    next = [];
  const pending = active.map(async (src) => {
    const name = src.id;
    try {
      let result;
      if (name === 'anilist') result = await anime(term, src.page);
      else {
        const url =
          '/api/search?' + new URLSearchParams({ provider: name, q: term, page: src.page });
        let res = await fetch(url, { signal: AbortSignal.timeout(16000) });
        // Keep other sources interactive. Never retry a denial or rate limit.
        if ([502, 503, 504].includes(res.status) && id === phase) {
          await new Promise((ok) => setTimeout(ok, 950 + Math.random() * 650));
          if (id !== phase) return;
          res = await fetch(url, { signal: AbortSignal.timeout(16000) });
        }
        if (!res.ok) throw Error(res.status === 429 ? 'Cooling down' : 'Unavailable');
        result = await res.json();
      }
      const { items, more } = result;
      if (phase !== id) return;
      let count = 0;
      for (const m of items) {
        if (
          !/^art-[a-f0-9]{64}$/.test(m.id) ||
          !(name === 'anilist'
            ? animeArt(m.full) && animeArt(m.thumb)
            : m.thumb.startsWith('/api/image?') && m.full.startsWith('/api/image?')) ||
          found.has(m.id)
        )
          continue;
        found.add(m.id);
        const r = media.get(m.id) || { ...m, w: m.w || 1, h: m.h || 1 };
        if (!r.url) Object.assign(r, { full: m.full, thumb: m.thumb, fail: false });
        media.set(r.id, r);
        results.push(r);
        count++;
      }
      replies[name] = (Number(replies[name]) || 0) + count;
      if (more && src.page < 500) next.push({ id: name, page: src.page + 1 });
      if (count) showGrid();
    } catch (e) {
      if (phase === id) replies[name] = e.message === 'Cooling down' ? e.message : 'Unavailable';
    }
  });
  await Promise.all(pending);
  if (id !== phase) return;
  busy = false;
  progress = '';
  active = next;
  const missed = Object.values(replies).filter((v) => typeof v === 'string').length;
  $('#sourceInfo').title = missed
    ? missed + ' sources unavailable. Open for details.'
    : 'Source results';
  $('#sourceInfo').classList.toggle('partial', missed > 0);
  showGrid();
}
$('#search').onsubmit = (e) => {
  e.preventDefault();
  search($('#term').value);
};
$('#startOver').onclick = $('#brand').onclick = () => search('');
$('#more').onclick = loadMore;
$('#pause').onclick = () => {
  paused = !paused;
  showGrid();
};
$('#layout').onclick = (e) => {
  listed = !listed;
  pressed(e.currentTarget, listed);
  prefs.list = listed;
  savePrefs();
  showGrid();
};
pressed($('#layout'), listed);
$('#scale').ondblclick = () => {
  $('#scale').value = 181;
  $('#scale').oninput({ target: $('#scale') });
  savePrefs();
};
$('#source').onchange = () => {
  if ($('#term').value.trim()) search($('#term').value);
};
$('#sort').onchange = $('#focusResults').onchange = $('#hideSeen').onchange = () => showGrid(true);
$('#onlyHeart').onclick = () => {
  liked = !liked;
  showGrid(true);
};
$('#circles').onclick = () => {
  circular = !circular;
  pressed($('#circles'), circular);
  showGrid();
};
$('#scale').oninput = (e) => $('#grid').style.setProperty('--size', e.target.value + 'px');
$('#peek').onclick = () => {
  document.body.classList.toggle('peek');
  preview();
};
function chooseKind(k) {
  kind = k;
  all('[data-kind]').forEach((b) => pressed(b, b.dataset.kind === k));
  $('#circles').hidden = k === 'banner';
  showGrid(true);
  preview();
}
for (const b of all('[data-kind]')) b.onclick = () => chooseKind(b.dataset.kind);

function go(page) {
  leave();
  if (page === 'studio' && slot === 0 && startWithSample) {
    startWithSample = false;
    if (sameLook(draft, fresh())) {
      draft = sample();
      prior = draft.deco;
      persist();
    }
  }
  tab = page;
  if (page !== 'art') trial = null;
  document.body.classList.remove('peek');
  all('[data-tab]').forEach((b) => pressed(b, b.dataset.tab === page));
  $('#discover').hidden = page !== 'art';
  $('#studio').hidden = page !== 'studio';
  $('#library').hidden = page !== 'library';
  if (page === 'art') showGrid();
  else if (page === 'studio') studio();
  else library();
  preview();
}
all('[data-tab]').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
const field = (k, title, max = 32) =>
  '<label>' +
  title +
  '<input data-field="' +
  k +
  '" maxlength="' +
  max +
  '" value="' +
  esc(draft[k]) +
  '"></label>';
const selectField = (k, title, list) =>
  '<label>' +
  title +
  '<select data-field="' +
  k +
  '">' +
  list.map((x) => option(x, x, draft[k])).join('') +
  '</select></label>';
const swatches = (k, title) =>
  '<div class="swatches"><small>' +
  title +
  '</small><div>' +
  draft[k]
    .map(
      (c, n) =>
        '<label><input type="color" data-color="' +
        k +
        '" data-index="' +
        n +
        '" value="' +
        c +
        '" aria-label="' +
        title +
        ' ' +
        (n + 1) +
        '"><span>' +
        c +
        '</span></label>',
    )
    .join('') +
  '</div></div>';
function studio() {
  const l = draft;
  $('#studio').innerHTML =
    '<div class="pageTitle"><div><h1>Studio</h1><p><span id="saveState">Saved in this browser</span></p></div><button id="stash" class="primary">' +
    icon('Bookmark') +
    'Save look</button></div>' +
    '<div class="workbar"><div class="seg">' +
    [0, 1]
      .map(
        (n) =>
          '<button data-slot="' +
          n +
          '" aria-pressed="' +
          (n === slot) +
          '">Draft ' +
          (n ? 'B' : 'A') +
          '</button>',
      )
      .join('') +
    '</div><button id="motion">' +
    icon('SlidersHorizontal') +
    'Motion studio</button><button data-act="expand">Preview room</button><button id="suggest">Find matches</button><button id="extras">More tools</button></div>' +
    '<section><h2>Artwork</h2>' +
    (l.avatar === oldPortrait
      ? '<button id="useMoonwatch" class="row"><img width="28" height="28" src="/art/face30.webp" alt="">Use Moonwatch avatar</button>'
      : '') +
    '<div class="artwork">' +
    ['avatar', 'banner']
      .map(
        (k) =>
          '<div class="slot"><button class="slotImage" data-edit="' +
          k +
          '">' +
          art(l, k) +
          '</button><div><h3>' +
          k +
          '</h3><p>' +
          esc(media.get(l[k]).name) +
          '</p><div class="row"><button data-change="' +
          k +
          '">Find art</button><button data-edit="' +
          k +
          '">Crop</button><button data-file="' +
          k +
          '" aria-label="Upload ' +
          k +
          '">' +
          icon('Upload') +
          '</button></div></div></div>',
      )
      .join('') +
    '</div></section>' +
    '<section><h2>Profile</h2><p class="safetyHint">These fields are for display only. Use any name you like. Keep passwords, tokens and login codes out of your profile.</p><div class="form">' +
    field('name', 'Display name') +
    field('handle', 'Username') +
    field('pronouns', 'Pronouns', 40) +
    selectField('presence', 'Status', Object.keys(colors)) +
    '<label class="whole">Bio<textarea maxlength="190" data-field="bio">' +
    esc(l.bio) +
    '</textarea></label>' +
    field('status', 'Custom status', 80) +
    field('tag', 'Server tag', 4) +
    field('since', 'Member since', 24) +
    selectField('roleStyle', 'Role style', ['Solid', 'Gradient', 'Holographic']) +
    '<label>Second role color<input type="color" data-field="roleEnd" value="' +
    (l.roleEnd || '#daaafb') +
    '"></label>' +
    field('message', 'Chat sample', 108) +
    '<label>Role color<input type="color" data-field="role" value="' +
    l.role +
    '"></label></div></section>' +
    '<section><div class="row spread"><h2>Color & type</h2><button id="match">' +
    icon('Palette') +
    'Match artwork</button></div><div class="form">' +
    selectField('font', 'Name style', Object.keys(fonts)) +
    selectField('effect', 'Name effect', styles) +
    '</div>' +
    swatches('theme', 'Profile colors') +
    swatches('prism', 'Name colors') +
    '<p>Solid uses the first swatch, Gradient and Glow use two, Prism uses all five.</p></section>' +
    '<section><div class="row spread"><h2>Cosmetics</h2><small>Estimated · ' +
    cost(l) +
    '</small></div><div class="form">' +
    Object.entries(kinds)
      .map(
        ([k, title]) =>
          '<button class="item" data-shop="' +
          k +
          '">' +
          (catalog.get(l[k])
            ? '<img src="' + catalog.get(l[k]).image + '" alt="">'
            : icon('Plus')) +
          '<div><small>' +
          title +
          '</small><span>' +
          esc(itemLabel(l[k])) +
          '</span></div>' +
          icon('ChevronRight') +
          '</button>',
      )
      .join('') +
    '</div></section>' +
    '<div class="row spread draftActions"><button data-act="expand">Preview full profile</button>' +
    (slot === 0 ? '<button id="blankDraft">Start blank</button>' : '') +
    '<button id="fresh">Reset draft</button></div>';
  stamp();
  all('[data-slot]').forEach((b) => (b.onclick = () => swap(+b.dataset.slot)));
  $('#motion').onclick = () => openMotion();
  $('#suggest').onclick = matches;
  $('#extras').onclick = toolbox;
  if (temporary) $('#stash').innerHTML = icon('Bookmark') + 'Save a copy';
  $('#stash').onclick = saveLook;
  const replaceDraft = (l) => {
    edit(l);
    prior = draft.deco;
    studio();
    preview();
  };
  $('#fresh').onclick = () => replaceDraft(slot === 0 ? sample() : fresh());
  if ($('#blankDraft')) $('#blankDraft').onclick = () => replaceDraft(fresh());
  if ($('#useMoonwatch'))
    $('#useMoonwatch').onclick = () =>
      replaceDraft({ ...draft, avatar: sample().avatar, ac: center() });
  $('#match').onclick = async () => {
    try {
      const l = clone(draft),
        t = await inspect(l, media, catalog);
      edit({ ...l, theme: t.theme, prism: t.prism });
      studio();
      preview();
      notify('Colors matched to both crops.');
    } catch (e) {
      error(e);
    }
  };
  const box = $('#studio');
  box.oninput = (e) => {
    const el = e.target,
      k = el.dataset.field,
      c = el.dataset.color,
      n = Number(el.dataset.index);
    const l = clone(draft);
    if (k) l[k] = el.value;
    else if (c) {
      l[c][n] = el.value;
      el.nextElementSibling.textContent = el.value;
    } else return;
    edit(l, k || c + n);
    preview();
  };
  box.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { edit: k, change: find, shop: s, file } = b.dataset;
    if (k) {
      chooseKind(k);
      cropEditor();
    }
    if (find) {
      chooseKind(find);
      go('art');
    }
    if (file) {
      chooseKind(file);
      $('#file').click();
    }
    if (s) shopDialog(s);
  };
}
function saveLook() {
  modal(
    'Save a copy',
    '<p>Keep this version in your browser library.</p><label>Look name<input maxlength="60" id="saveTitle" value="' +
      esc(draft.name + ' · ' + media.get(draft.avatar).name) +
      '"></label><button class="primary fill" id="doSave">Save to library</button>',
    'narrow',
  );
  $('#saveTitle').select();
  if (temporary)
    $('#body p').textContent =
      'Add a new look to your Library. Your current drafts, pins and existing saved looks will stay as they are.';
  $('#doSave').onclick = async (e) => {
    const entry = {
      id: crypto.randomUUID(),
      created: Date.now(),
      title: $('#saveTitle').value.trim() || 'Untitled',
      look: clone(draft),
    };
    if (temporary) {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        await saveCopy(entry, media);
        if (!button.isConnected) return notify('Copy saved to your Library.');
        modal(
          'Copy saved',
          '<p>Open Library in your regular workshop to find this look. Your original drafts are unchanged.</p><a class="openPreview" href="/" target="_blank" rel="noopener noreferrer">Open my workshop ↗</a><button id="keepTrying" class="fill">Keep trying this look</button>',
          'narrow',
        );
        $('#keepTrying').onclick = () => dialog.close();
      } catch (err) {
        button.disabled = false;
        error(err);
      }
      return;
    }
    try {
      put('library', [entry, ...saved]);
      saved.unshift(entry);
      dialog.close();
      notify('Saved in Library.');
      if (tab === 'library') library();
    } catch {
      notify('Storage is full. Remove an older look first.');
    }
  };
  $('#saveTitle').onkeydown = (e) => {
    if (e.key === 'Enter') $('#doSave').click();
  };
}
$('#commit').onclick = () => (tab !== 'art' ? saveLook() : trial ? adopt(trial) : go('studio'));
function library() {
  const stored = [...media.values()].filter((r) => r.local || bookmarks.has(r.id)).reverse();
  const b = $('#library');
  b.innerHTML =
    '<div class="pageTitle"><div><h1>Library</h1><p>Saved only in this browser on this device.</p></div><div class="row"><button data-zip>Import ZIP</button><button id="libUpload">' +
    icon('Upload') +
    'Add image</button></div></div><h2>Saved looks</h2><div class="looks">' +
    saved
      .map(
        (s, n) =>
          '<div>' +
          card(s.look) +
          '<div class="row spread"><strong>' +
          esc(s.title) +
          '</strong><button data-delete="' +
          n +
          '" aria-label="Remove saved look">' +
          icon('Trash2') +
          '</button></div><button class="fill" data-restore="' +
          n +
          '">Open in Studio</button></div>',
      )
      .join('') +
    '</div>' +
    (saved.length ? '' : '<p>Save a look in Studio to keep it here.</p>') +
    '<h2>My artwork</h2><div class="files">' +
    stored
      .map(
        (r) =>
          '<button data-use="' +
          r.id +
          '"><img alt="" loading="lazy" src="' +
          esc(r.url) +
          '"><span>' +
          esc(r.name) +
          '</span></button>',
      )
      .join('') +
    '</div>' +
    (stored.length
      ? ''
      : '<p>Uploads, saved images and artwork used in your looks appear here.</p>') +
    '<button id="dataSettings">Manage browser data</button>';
  if (temporary) {
    b.querySelector('h1').textContent = 'Session artwork';
    b.querySelector('.pageTitle p').textContent =
      'Only images in this temporary tab appear here. Saved copies go to your regular Library.';
    b.querySelectorAll('h2,.looks,.looks+p').forEach((el) => (el.hidden = true));
    $('#dataSettings').textContent = 'Privacy';
    b.querySelector('.files+p')?.replaceChildren('Artwork you add here will stay in this tab.');
  }
  $('#library .looks').insertAdjacentHTML(
    'beforebegin',
    '<input type="search" id="lookup" aria-label="Search library" placeholder="Search saved looks, artwork and decorations">',
  );
  all('[data-restore]').forEach((btn, i) => {
    btn.insertAdjacentHTML(
      'beforebegin',
      '<button class="fill libraryShare" data-share-saved="' +
        i +
        '">' +
        icon('Share2') +
        'Share look</button>',
    );
    btn.textContent = 'Open in ' + (slot ? 'B' : 'A');
    btn.insertAdjacentHTML(
      'afterend',
      '<div class="row version"><button data-other="' +
        i +
        '">Open in ' +
        (slot ? 'A' : 'B') +
        '</button><button data-variation="' +
        i +
        '">Save variation</button></div>',
    );
  });
  if (temporary) $('#lookup').placeholder = 'Search session artwork';
  $('#lookup').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    all('[data-restore]').forEach((b, i) => {
      const { look: l, title } = saved[i];
      b.parentElement.hidden = ![
        title,
        l.name,
        media.get(l.avatar).name,
        media.get(l.banner).name,
        ...Object.keys(kinds).map((k) => itemLabel(l[k])),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    all('[data-use]').forEach((b) => (b.hidden = !b.textContent.toLowerCase().includes(q)));
  };
  $('#libUpload').onclick = () => $('#file').click();
  $('#dataSettings').onclick = privacy;
  b.onclick = (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const attr = el.dataset;
    if (attr.shareSaved) return share(saved[+attr.shareSaved].look);
    if (attr.other) {
      swap(1 - slot);
      commit(saved[+attr.other].look);
    }
    if (attr.variation) {
      const s = saved[+attr.variation];
      saveLook();
      $('#saveTitle').value = s.title.slice(0, 46) + ' · variation';
      const save = $('#doSave').onclick;
      $('#doSave').onclick = () => {
        const count = saved.length;
        save();
        if (saved.length > count) {
          saved[0].parent = s.id || s.title;
          put('library', saved);
        }
      };
    }
    if (attr.restore) commit(saved[+attr.restore].look);
    if (
      attr.delete &&
      confirm('Remove this saved version? Your draft and pinned copies will stay.')
    ) {
      saved.splice(+attr.delete, 1);
      put('library', saved);
      library();
    }
    if (attr.use) {
      const r = media.get(attr.use);
      modal(
        'Use artwork',
        '<img class="filePreview" alt="" src="' +
          esc(r.url) +
          '"><h3>' +
          esc(r.name) +
          '</h3><p>' +
          esc(r.credit || 'On this device') +
          '</p><div class="row"><button data-use-as="avatar">Try as avatar</button><button data-use-as="banner">Try as banner</button></div>',
        'narrow',
      );
      all('[data-use-as]').forEach(
        (btn) =>
          (btn.onclick = () => {
            dialog.close();
            chooseKind(btn.dataset.useAs);
            go('art');
            select(r);
          }),
      );
    }
  };
  play();
}
let prior = draft.deco;
$('#toggle').onclick = () => {
  const l = clone(current());
  if (l.deco === 'none') {
    if (prior === 'none') return shopDialog('deco');
    l.deco = prior;
  } else {
    prior = l.deco;
    l.deco = 'none';
  }
  change(l);
  if (tab === 'studio') studio();
};
$('#browse').onclick = () => shopDialog('deco');
function shopDialog(k, filterOwned = false) {
  const initial = clone(current());
  let look = clone(initial),
    size = 40,
    reference = null,
    cheaper = null,
    hoverTimer;
  const prefs = read('shop-' + k, {});
  const mobile = matchMedia('(hover:none)').matches;
  const animated = (r) =>
    k === 'deco' ? r.id.startsWith('a_') : k !== 'frame' && r.layers?.length;
  const keyColor = (x) => x?.tone || [128, 128, 128];
  const distance = (r, c) => Math.hypot(...keyColor(r).map((v, i) => v - c[i]));
  const filterKeys = [
    'currency',
    'ownedOnly',
    'starsOnly',
    'onFace',
    'clearFace',
    'motionOnly',
    'colorGroup',
    'lightGroup',
    'styleGroup',
    'byPrice',
  ];
  const update = () => {
    const r = catalog.get(look[k]);
    $('#try').innerHTML =
      card(look, true) +
      chat(look, 2) +
      '<h3>' +
      esc(r?.title || 'None') +
      '</h3><p>' +
      esc(r?.series || '') +
      (r
        ? ' · ' +
          price(r) +
          ' · ' +
          (animated(r) ? 'Motion' : k === 'frame' ? 'Layered' : 'Still') +
          (r.cover != null && ['deco', 'fx'].includes(k) ? ' · ' + r.cover + '% face overlap' : '')
        : '') +
      '</p>' +
      (r
        ? '<div class="row"><label class="tick"><input type="checkbox" id="mine" ' +
          (owned.has(r.id) ? 'checked' : '') +
          '>Owned</label><button id="favItem" aria-pressed="' +
          stars.has(r.id) +
          '">' +
          icon('Heart') +
          'Favorite</button></div>'
        : '');
    if (r) {
      $('#mine').onchange = () => {
        if (owned.has(r.id)) owned.delete(r.id);
        else owned.add(r.id);
        put('owned', [...owned]);
        draw();
      };
      $('#favItem').onclick = () => {
        if (stars.has(r.id)) stars.delete(r.id);
        else stars.add(r.id);
        put('stars', [...stars]);
        update();
        draw();
      };
    }
    play();
  };
  const draw = () => {
    const q = $('#shopQuery').value.trim().toLowerCase(),
      ownedOnly = $('#ownedOnly').checked,
      starsOnly = $('#starsOnly').checked,
      match = $('#currency').value;
    const family = $('#colorGroup').value,
      shade = $('#lightGroup').value,
      sort = $('#byPrice').value;
    const motif = styles[+$('#styleGroup').value]?.[1];
    const rows = shop.filter(
      (r) =>
        r.kind === k &&
        (!family || r.family === family) &&
        (!shade || r.shade === shade) &&
        (!motif || motif.test(r.title + ' ' + r.series)) &&
        (!$('#motionOnly').checked || animated(r)) &&
        (!$('#clearFace').checked || r.cover <= 5.5) &&
        (!cheaper ||
          (r.id !== cheaper.id &&
            (owned.has(r.id) || (r.currency === cheaper.currency && r.price < cheaper.price)))) &&
        (!ownedOnly || owned.has(r.id)) &&
        (!starsOnly || stars.has(r.id)) &&
        (!match || r.currency === match) &&
        (r.title + ' ' + r.series).toLowerCase().includes(q),
    );
    if (cheaper || (sort === 'Match colors' && reference)) {
      const ref = cheaper ? keyColor(cheaper) : reference;
      rows.sort((a, b) => distance(a, ref) - distance(b, ref));
    } else if (sort === 'Least overlap') rows.sort((a, b) => a.cover - b.cover);
    else if (sort === 'Price')
      rows.sort(
        (a, b) =>
          String(a.currency).localeCompare(String(b.currency)) || (a.price || 0) - (b.price || 0),
      );
    $('#matches').textContent = rows.length + ' items';
    const on = k === 'deco' && $('#onFace').checked;
    $('#products').innerHTML =
      rows
        .slice(0, size)
        .map(
          (r) =>
            '<button data-pick="' +
            r.id +
            '" aria-pressed="' +
            (look[k] === r.id) +
            '">' +
            (on
              ? face({ ...look, deco: r.id }, '74px')
              : '<img loading="lazy" src="' +
                r.image +
                (k === 'deco' ? '?size=96' : '') +
                '" alt="">') +
            '<strong>' +
            esc(r.title) +
            '</strong><small>' +
            price(r) +
            '</small></button>',
        )
        .join('') + (rows.length ? '' : '<p>Try a different filter.</p>');
    $('#nextProducts').hidden = size >= rows.length;
  };
  modal(
    'Choose ' + kinds[k].toLowerCase(),
    '<div class="shopBody"><div class="tryPanel"><div id="try"></div><div class="row"><button id="none">None</button><button class="primary" id="pick">Use selection</button></div></div><div class="shopList"><input id="shopQuery" placeholder="Search names or collections" aria-label="Search cosmetics"><div class="shopFilters"><label class="tick"><input type="checkbox" id="ownedOnly">Owned</label><label class="tick"><input type="checkbox" id="starsOnly">Favorites</label><label class="tick" ' +
      (k === 'deco' ? '' : 'hidden') +
      '><input type="checkbox" checked id="onFace">On avatar</label><select id="currency" aria-label="Currency"><option value="">All prices</option><option>Orbs</option><option>USD</option></select><small id="matches"></small></div><div id="products"></div><button id="nextProducts">Load more</button></div></div>',
    'wide',
  );
  const styles = [
    ['All motifs', null],
    ['Celestial', /sun|moon|cosm|star|astr|galax|orbit|lunar/i],
    ['Nature', /garden|flower|bloom|sakura|leaf|forest|ocean|rose/i],
    ['Fantasy', /magic|fairy|dragon|witch|fantasy|crystal|mystic|angel/i],
    ['Technology', /cyber|pixel|robot|glitch|retro|neon|synth/i],
  ];
  const sel = (id, label, opts) =>
    '<select id="' +
    id +
    '" aria-label="' +
    label +
    '"><option value="">' +
    label +
    '</option>' +
    opts.map((s) => option(s, s)).join('') +
    '</select>';
  $('.shopFilters').insertAdjacentHTML(
    'beforeend',
    sel('byPrice', 'Catalog order', ['Match colors', 'Least overlap', 'Price']) +
      sel('colorGroup', 'Any color', [
        'Blue',
        'Teal',
        'Green',
        'Gold',
        'Pink',
        'Red',
        'Violet',
        'Neutral',
      ]) +
      sel('lightGroup', 'Brightness', ['Dark', 'Mid', 'Light']) +
      '<select id="styleGroup" aria-label="Motif">' +
      styles.map(([s], i) => option(i, s, 0)).join('') +
      '</select><label class="tick" ' +
      (k === 'frame' ? 'hidden' : '') +
      '><input type="checkbox" id="motionOnly">Motion</label><label class="tick" ' +
      (['deco', 'fx'].includes(k) ? '' : 'hidden') +
      '><input type="checkbox" id="clearFace">Clear face</label><button id="cheaper">Cheaper matches</button><button id="clearFilters">Clear</button>',
  );
  const anchor = $('#shopQuery');
  const saveFilters = () =>
    put(
      'shop-' + k,
      Object.fromEntries(
        filterKeys.map((key) => {
          const el = $('#' + key);
          return [key, el.type === 'checkbox' ? el.checked : el.value];
        }),
      ),
    );
  for (const key of filterKeys) {
    const el = $('#' + key);
    if (key in prefs) {
      if (el.type === 'checkbox') el.checked = !!prefs[key];
      else if ([...el.options].some((o) => o.value === prefs[key])) el.value = prefs[key];
    }
  }
  if (filterOwned) {
    $('#clearFilters').click();
    $('#ownedOnly').checked = true;
  }
  for (const b of all('.shopFilters input,.shopFilters select,#shopQuery'))
    b.oninput = () => {
      size = 40;
      saveFilters();
      draw();
    };
  $('#cheaper').onclick = (e) => {
    const row = catalog.get(look[k]);
    if (!row && !cheaper) return notify('Select an item to compare prices first.');
    cheaper = cheaper ? null : row;
    pressed(e.currentTarget, cheaper);
    anchor.value = '';
    draw();
  };
  $('#clearFilters').onclick = () => {
    for (const key of filterKeys) {
      const el = $('#' + key);
      if (el.type === 'checkbox') el.checked = key === 'onFace';
      else el.selectedIndex = 0;
    }
    cheaper = null;
    pressed($('#cheaper'), false);
    anchor.value = '';
    saveFilters();
    draw();
  };
  if (media.get(look.avatar).url)
    tone(media.get(look.avatar), 'avatar', look.ac)
      .then((c) => {
        reference = c;
        if (anchor.isConnected && $('#byPrice').value === 'Match colors') draw();
      })
      .catch(() => {});
  $('#products').onkeydown = (e) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
      n = keys.indexOf(e.key);
    if (n < 0) return;
    e.preventDefault();
    const tiles = all('[data-pick]'),
      width = getComputedStyle($('#products')).gridTemplateColumns.split(' ').length;
    const el = tiles[tiles.indexOf(e.target) + [-1, 1, -width, width][n]];
    el?.focus();
    el?.click();
  };
  if (!mobile) {
    $('#products').onpointerover = (e) => {
      const el = e.target.closest('[data-pick]');
      if (!el || el.contains(e.relatedTarget)) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        if (!el.isConnected) return;
        const test = { ...look, [k]: el.dataset.pick };
        $('#try .cardOuter').outerHTML = card(test, true);
        $('#try .chat').outerHTML = chat(test, 2);
        play();
      }, 160);
    };
    $('#products').onpointerleave = () => {
      clearTimeout(hoverTimer);
      update();
    };
  }
  onClose = () => clearTimeout(hoverTimer);
  $('#products').onclick = (e) => {
    const b = e.target.closest('[data-pick]');
    if (b) {
      look[k] = b.dataset.pick;
      update();
      all('[data-pick]').forEach((x) => pressed(x, b === x));
    }
  };
  $('#nextProducts').onclick = () => {
    size += 40;
    draw();
  };
  $('#none').onclick = () => {
    look[k] = 'none';
    draw();
    update();
  };
  $('#pick').onclick = () => {
    dialog.close();
    if (k === 'deco') prior = look[k];
    change(look);
    if (tab === 'studio') studio();
  };
  update();
  draw();
}
function crop(c, k = kind) {
  const l = clone(current()),
    r = media.get(l[k]);
  l[k[0] + 'c'] = clip(r, k, c).crop;
  frames.set(k + r.id, l[k[0] + 'c']);
  change(l);
  if (tab === 'studio') studio();
}
$('#auto').onclick = async () => {
  const k = kind,
    r = media.get(current()[k]),
    b = $('#auto');
  b.disabled = true;
  try {
    const c = await framing(r, k);
    if (kind === k && current()[kind] === r.id) {
      crop(c);
      notify('Framed around the focal point. Use Edit crop to adjust.');
    }
  } catch (e) {
    error(e);
  } finally {
    b.disabled = false;
  }
};
function cropEditor(pick = current()) {
  const l = clone(pick),
    k = kind,
    key = k[0] + 'c',
    r = media.get(l[k]),
    head = k === 'avatar';
  modal(
    'Frame ' + k,
    '<div class="cropGrid"><div><div class="stage ' +
      (head ? 'round' : '') +
      '" role="application" aria-label="Drag or use arrow keys to frame image" tabindex="0">' +
      art(l, k) +
      '</div><div class="row"><button id="less" aria-label="Zoom out">−</button><input type="range" aria-label="Zoom" min="100" max="555" id="zoom"><button id="plus" aria-label="Zoom in">+</button><span id="zoomLabel"></span></div></div><div class="cropSide"><div id="cropLive"></div><div class="row"><button id="cropReset">Reset</button><button id="reframe">Auto crop</button></div><button class="fill primary" id="useCrop">Use crop</button></div></div>',
    'wide',
  );
  const stage = $('.stage'),
    zoom = $('#zoom');
  function update() {
    const frame = clip(r, k, l[key]);
    l[key] = frame.crop;
    $('.stage img').style.cssText = frame.css;
    zoom.value = Math.round(100 / l[key][2]);
    $('#zoomLabel').textContent = zoom.value + '%';
    $('#cropLive').innerHTML =
      card(l) +
      (head
        ? '<div class="mini">' + [80, 48, 32].map((s) => face(l, s + 'px')).join('') + '</div>'
        : '') +
      '<p>' +
      Math.round(frame.rect[2]) +
      ' px across · Drag to frame</p>';
    play();
  }
  zoom.oninput = () => {
    l[key][2] = 100 / Number(zoom.value);
    update();
  };
  const step = (by) => {
    zoom.value = Number(zoom.value) + by;
    zoom.oninput();
  };
  $('#less').onclick = () => step(-8);
  $('#plus').onclick = () => step(8);
  stage.onwheel = (e) => {
    e.preventDefault();
    step(Math.sign(-e.deltaY) * 6);
  };
  let down;
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    const rect = $('.stage img').getBoundingClientRect();
    down = { x: e.clientX, y: e.clientY, c: l[key].slice(), w: rect.width, h: rect.height };
  };
  stage.onpointermove = (e) => {
    if (down) {
      l[key] = [
        down.c[0] - (e.clientX - down.x) / down.w,
        down.c[1] - (e.clientY - down.y) / down.h,
        down.c[2],
      ];
      update();
    }
  };
  stage.onlostpointercapture = () => (down = null);
  stage.onkeydown = (e) => {
    const n = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key);
    if (n >= 0) {
      e.preventDefault();
      l[key][n > 1 ? 1 : 0] += (n % 2 ? -0.01 : 0.01) * l[key][2];
      update();
    }
  };
  $('#reframe').onclick = async () => {
    try {
      const c = await framing(r, k);
      if (stage.isConnected) {
        l[key] = c;
        update();
      }
    } catch (e) {
      error(e);
    }
  };
  $('#cropReset').onclick = () => {
    l[key] = center();
    update();
  };
  $('#useCrop').onclick = async () => {
    try {
      if (tab !== 'art') await keep(r.id);
      frames.set(k + r.id, l[key]);
      dialog.close();
      change(l);
      if (tab === 'studio') studio();
    } catch (e) {
      error(e);
    }
  };
  update();
  filmstrip(k, r);
}
$('#edit').onclick = () => cropEditor();

async function importFiles(files) {
  try {
    if (files.length === 1 && /\.zip$/i.test(files[0].name)) {
      await restore({
        file: files[0],
        base: clone(draft),
        media,
        catalog,
        modal,
        cleanup,
        card,
        apply: (l) => {
          dialog.close();
          commit(l);
        },
        error,
      });
      return;
    }
    const list = [...files].slice(0, 12);
    if (!list.length) return;
    const active = kind;
    let first;
    for (const file of list) {
      if (!/^image\/(?:gif|jpeg|png|webp)$/.test(file.type) || file.size > 20971520 || !file.size)
        throw Error('Choose a PNG, GIF, JPG or WebP up to 20 MB.');
      const url = URL.createObjectURL(file),
        i = await photo(url);
      const r = {
        id: 'upload-' + crypto.randomUUID(),
        name: file.name.slice(0, 96),
        w: i.naturalWidth,
        h: i.naturalHeight,
        blob: file,
        local: true,
      };
      await store(r);
      media.set(r.id, { ...r, url });
      first ??= media.get(r.id);
    }
    if (tab === 'studio') {
      const l = clone(draft);
      l[active] = first.id;
      l[active[0] + 'c'] = center();
      commit(l);
    } else if (tab === 'library') library();
    else select(first);
    notify(
      temporary
        ? list.length + ' added to this temporary tab.'
        : list.length + ' added to this browser. Find your images in Library.',
    );
  } catch (e) {
    error(e);
  }
}
$('#upload').onclick = () => $('#file').click();
$('#file').onchange = (e) => {
  importFiles(e.target.files);
  e.target.value = '';
};
document.addEventListener('dragover', (e) => {
  if (e.dataTransfer.types.includes('Files')) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  if (e.dataTransfer.files.length) {
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) {
      if (e.target.closest('#mock .banner,#mock .face'))
        chooseKind(e.target.closest('.banner') ? 'banner' : 'avatar');
      importFiles(e.dataTransfer.files);
    }
  }
});
document.addEventListener('paste', (e) => {
  if (e.clipboardData.files.length && !document.querySelector('dialog[open]'))
    importFiles(e.clipboardData.files);
});
document.addEventListener('keydown', (e) => {
  if (!$('#privacyPage').hidden || shareError) return;
  if (document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))
    return;
  if (e.key === '/') {
    e.preventDefault();
    $('#term').focus();
  }
  if (e.key === 'Escape') {
    document.body.classList.remove('peek');
    preview();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    $('[data-act="' + (e.shiftKey ? 'redo' : 'undo') + '"]').click();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const k = b.dataset.act;
  if (k === 'expand') openRoom();
  if (k === 'undo' || k === 'redo') {
    if (trial) trial = null;
    else {
      const from = k === 'undo' ? undo : redo,
        to = k === 'undo' ? redo : undo;
      if (!from.length) return;
      to.push(draft);
      draft = from.pop();
      persist();
      edit.last = '';
    }
    if (tab === 'studio') studio();
    preview();
  }
  if (k === 'resetCrop') crop(center());
  if (k === 'square') {
    square = !square;
    pressed(b, square);
    preview();
  }
});
$('#export').onclick = async () => {
  const l = clone(current());
  modal(
    'Export your look',
    '<div class="exportCard">' +
      card(l) +
      '</div><p>Download your cropped avatar, banner, color codes, credits and setup notes. Cosmetic overlays stay separate.</p><p>Shareable copies omit your identity and file names. Check for text in the artwork.</p><label class="tick"><input type="checkbox" id="personal">Personal ZIP with profile text and source details</label><button class="primary fill" id="download">' +
      icon('Download') +
      'Download ZIP</button>',
    'narrow',
  );
  $('#download').onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = 'Preparing your files…';
    try {
      await pack(l, media, catalog, $('#personal').checked);
      if (b.isConnected && $('#download') === b) dialog.close();
      notify('Profile-Scout.zip prepared on this device.');
    } catch (err) {
      error(err);
    } finally {
      b.disabled = false;
      b.textContent = 'Download ZIP';
    }
  };
};
$('#check').onclick = async () => {
  const l = clone(current());
  try {
    const result = await inspect(l, media, catalog);
    modal(
      'Check look',
      '<div class="mini">' +
        [80, 48, 32].map((n) => face(l, n + 'px')).join('') +
        '</div><p>' +
        esc(result.report) +
        '</p><p>These estimates use the cropped artwork and theme colors. Compare the eye line and decoration at 32 px before exporting.</p><h3>Estimated cosmetics</h3>' +
        Object.entries(kinds)
          .map(
            ([k, t]) =>
              '<div class="line"><span>' +
              esc(itemLabel(l[k]) === 'None' ? t : itemLabel(l[k])) +
              '</span><strong>' +
              (l[k] === 'none' ? '—' : owned.has(l[k]) ? 'Owned' : price(catalog.get(l[k]))) +
              '</strong></div>',
          )
          .join('') +
        '<p>' +
        cost(l) +
        ' · Availability and prices can change.</p><button id="tryColors" class="primary fill">Try colors from this artwork</button>',
      'narrow',
    );
    const layers = catalog.get(l.fx)?.opacity;
    if (layers?.length) {
      $('#tryColors').insertAdjacentHTML(
        'beforebegin',
        '<div id="overlayTest"><button id="measure">Check effect over face and text</button></div>',
      );
      const ctrl = new AbortController();
      onClose = () => ctrl.abort();
      $('#measure').onclick = () =>
        sampleOverlay(l, layers, card, ctrl.signal).catch(() => {
          if (!ctrl.signal.aborted)
            $('#overlayTest').textContent =
              'This effect could not be sampled. Replay it in Preview room.';
        });
    }
    $('#tryColors').onclick = () => {
      dialog.close();
      change({ ...l, theme: result.theme, prism: result.prism });
      if (tab === 'studio') studio();
    };
  } catch (e) {
    error(e);
  }
};
$('#imageDetails').onclick = $('#credit').onclick = () => {
  const r = media.get(current()[kind]);
  modal(
    'Artwork info',
    '<img class="filePreview" src="' +
      esc(r.url || r.thumb) +
      '" alt=""><h3>' +
      esc(r.name) +
      '</h3><p>' +
      esc([display[r.provider], r.credit].filter(Boolean).join(' · ') || 'Added from your device') +
      '</p>' +
      link(r.source, 'View source') +
      ' ' +
      link(r.license, 'License') +
      '<p>Artwork belongs to its creators. Follow the source terms when reusing it.</p>',
    'narrow',
  );
};
$('#sourceInfo').onclick = () => {
  modal(
    'Artwork sources',
    '<p>Search all enabled public sources together or choose one above the gallery. Results depend on availability and provider limits.</p>' +
      Object.entries(display)
        .map(
          ([k, v]) =>
            '<div class="line"><span>' +
            v +
            '</span><strong>' +
            esc(replies[k] ?? (term && busy ? 'Checking…' : '—')) +
            '</strong></div>',
        )
        .join('') +
      '<p>Character art prioritizes game artwork and fanart when a matching Genshin character is found. Turn it off to include similarly named results from all sources.</p><p>Hide seen skips images you previously viewed when starting a new search.</p><button id="forget">Clear seen history (' +
      seen.size +
      ')</button>' +
      (term ? '<button id="runAgain">Search again</button>' : ''),
    'narrow',
  );
  const list = $('#body');
  list.insertAdjacentHTML(
    'afterbegin',
    '<div class="sourceSetup"><h3>Custom sources</h3><div class="choices">' +
      Object.entries(providers)
        .map(
          ([k, s]) =>
            '<label class="tick"><input type="checkbox" data-provider="' +
            k +
            '" ' +
            (selectedSources.has(k) ? 'checked' : '') +
            '>' +
            s +
            '</label>',
        )
        .join('') +
      '</div><div class="row"><button id="allSources">All seven</button><button class="primary" id="useSources">Use selection</button></div><label class="tick"><input type="checkbox" id="seenPref" ' +
      (prefs.history !== false ? 'checked' : '') +
      '>Remember viewed images</label><label class="tick"><input type="checkbox" id="recentPref" ' +
      (prefs.recent ? 'checked' : '') +
      '>Last ten searches until reload</label><label class="tick"><input type="checkbox" id="pinPref" ' +
      (pinLink ? 'checked' : '') +
      '>Show Pinterest link until reload</label><p>Only clicking that link sends the current query to Pinterest. Sign-in stays there.</p></div>',
  );
  $('#allSources').onclick = () => all('[data-provider]').forEach((el) => (el.checked = true));
  $('#useSources').onclick = () => {
    const picks = all('[data-provider]:checked').map((el) => el.dataset.provider);
    if (!picks.length) return notify('Choose at least one source.');
    selectedSources.clear();
    picks.forEach((k) => selectedSources.add(k));
    put('sources', picks);
    $('#source').value = picks.length === 7 ? 'all' : 'custom';
    savePrefs();
    dialog.close();
    if (term) search(term);
  };
  $('#seenPref').onchange = (e) => {
    prefs.history = e.target.checked;
    $('#hideSeen').checked = prefs.history;
    baseline = prefs.history ? new Set(seen) : new Set();
    savePrefs();
    showGrid();
  };
  $('#recentPref').onchange = (e) => {
    prefs.recent = e.target.checked;
    if (!prefs.recent) {
      recent = [];
      $('#recentSearch').replaceChildren();
    }
    savePrefs();
  };
  $('#pinPref').onchange = (e) => {
    pinLink = e.target.checked;
    showGrid();
  };
  $('#forget').onclick = () => {
    forgetViewed();
    dialog.close();
  };
  if ($('#runAgain'))
    $('#runAgain').onclick = () => {
      dialog.close();
      search(term);
    };
};
function help() {
  modal(
    'Using Profile Scout',
    '<p><strong>No sign-in required.</strong> Profile Scout never connects to your accounts. Keep passwords, tokens and verification codes private.</p><button id="guideReplay">Take the quick tour</button><h3>1. Find artwork</h3><p>Search a character or scene, use the starter gallery or drop your own image. Select Avatars or Banners first. Try Auto crop or position it by hand.</p><h3>2. Pin and compare</h3><p>Pin up to three complete looks without changing your Studio draft. Use Compare to inspect them at Discord sizes. Choose Use in Studio to keep a copy.</p><h3>3. Finish in Studio</h3><p>Pick colors, name styles and cosmetics. Save a look to Library or export a ZIP for manual setup in Discord. This is an independent preview. Fonts, animation timing, prices and availability can vary.</p><h3>4. Try motion</h3><p>In Studio, choose Motion studio. Switch tracks, adjust the light or wind, and drag the timeline to check your loop. Render both tracks together or save a separate version. Use the result to update your draft.</p><h3>5. Compare and restore</h3><p>Ctrl K opens tools for comparing A and B, mixing looks and picking colors. Use Preview room to try the mobile layout and cosmetic animations. Import a Profile Scout ZIP in Library. Hold Space in Studio to see the earliest retained version.</p><h3>Privacy</h3><p>Your workshop stays in this browser. Share uploads a single encrypted snapshot when you create a link. Anyone with the full link can save a copy.</p><button id="readPrivacy">Privacy and link management</button><p><a href="https://github.com/WillyDonkers/profile-scout" target="_blank" rel="noopener noreferrer">GitHub project ↗</a> · <a href="https://github.com/WillyDonkers/profile-scout/issues/new/choose" target="_blank" rel="noopener noreferrer">Send feedback ↗</a></p><details><summary>Credits and licenses</summary><p>Landscapes drawn for Profile Scout. Avatar remixes via DiceBear include Adventurer and Lorelei by Lisa Wischofsky, Notionists by Zoish, Pixel Art by DiceBear and Bottts by Pablo Stanley. Artwork info links to the specific source and license. Discord cosmetics belong to their creators. Catalog snapshot from itemshop.gg and Discord asset metadata.</p><p><a href="/notices.txt">Software notices</a> · <a href="/MDI-LICENSE.txt">Focus icon</a></p><p>' +
      [
        'inter',
        'zilla',
        'orbitron',
        'chicle',
        'museomoderno',
        'pixelifysans',
        'newrocker',
        'unifrakturcook',
        'lato',
        'cherrybombone',
        'playpensans',
        'kalam',
        'sinistre',
      ]
        .map((f) => '<a href="/' + f + '-license.txt">' + f + '</a>')
        .join(' · ') +
      '</p></details><button id="wipe">Clear Profile Scout data</button>',
    'narrow',
  );
  $('#guideReplay').onclick = () => {
    dialog.close();
    startTour();
  };
  $('#readPrivacy').onclick = () => {
    dialog.close();
    privacy();
  };
  $('#wipe').hidden = temporary;
  $('#wipe').onclick = clearWorkshop;
}
async function clearWorkshop() {
  if (
    temporary ||
    !confirm(
      'Delete all local drafts, looks, uploads, pins, and preferences? Shared links remain usable until expiry. You will lose the keys to revoke them. Revoke them in Privacy first if needed.',
    )
  )
    return;
  try {
    clearing = true;
    clearTimeout(remember.t);
    for (const r of await store()) await store(r.id, true);
    Object.keys(localStorage)
      .filter((k) => k.startsWith('ps1.'))
      .forEach((k) => localStorage.removeItem(k));
    location.reload();
  } catch (e) {
    clearing = false;
    error(e);
  }
}
$('#help').onclick = help;

function savePrefs() {
  try {
    put('prefs', {
      ...prefs,
      tab,
      kind,
      circular,
      square,
      scale: $('#scale').value,
      sort: $('#sort').value,
      source: $('#source').value,
      hide: $('#hideSeen').checked,
    });
  } catch {
    stored = false;
    stamp();
  }
}
const cleanup = (fn) => (onClose = fn);
async function openMotion(looks = [clone(current())]) {
  if (!looks.length) return;
  const single = looks.length === 1;
  if (single)
    try {
      await retain(looks[0]);
    } catch (e) {
      return error(e);
    }
  motion({
    looks,
    media,
    card,
    modal,
    cleanup,
    read,
    put,
    slot,
    notify,
    active: kind,
    use: (l) => {
      dialog.close();
      commit(l);
    },
  }).catch(error);
}
function openRoom() {
  room({
    look: clone(current()),
    shop,
    card,
    chat,
    face,
    modal,
    cleanup,
    read,
    put,
    notify,
    use: (l) => {
      dialog.close();
      adopt(l);
    },
  });
}
const groups = {
  avatar: ['avatar', 'ac'],
  banner: ['banner', 'bc'],
  colors: ['theme', 'prism'],
  type: ['font', 'effect'],
  profile: [
    'name',
    'handle',
    'pronouns',
    'presence',
    'bio',
    'role',
    'message',
    'tag',
    'status',
    'since',
    'roleEnd',
    'roleStyle',
  ],
  ...Object.fromEntries(Object.keys(kinds).map((k) => [k, [k]])),
};
function mix(a, b, keys) {
  const l = clone(a);
  for (const k of keys) if (!locks.has(k)) for (const p of groups[k]) l[p] = clone(b[p]);
  return l;
}
const actions = {
  Wardrobe: wardrobe,
  'Try in other draft': async () => {
    const look = clone(current());
    try {
      await retain(look);
      swap(1 - slot);
      commit(look);
    } catch (e) {
      error(e);
    }
  },
  'Save snapshot C': () => snapshot(0),
  'Save snapshot D': () => snapshot(1),
  'Animate avatar and banner': () => openMotion(),
  'Preview room': openRoom,
  'Find matches': matches,
  'Compare motion in A and B': () => openMotion(slots.map((s) => s.look)),
  'Switch draft': () => swap(1 - slot),
  'Copy to other draft': () => swap(1 - slot, true),
  'Mix two looks': () => mixer(),
  History: historyView,
  'Lock parts of a look': lockView,
  'Default avatars': defaultView,
  'Try a complete example': examples,
  'Pick colors from artwork': colorsView,
  'Import ZIP': () => $('#zipFile').click(),
  'Export ZIP': () => $('#export').click(),
  'Sources and privacy': () => $('#sourceInfo').click(),
  'Take the quick tour': () => startTour(),
  'Help and data': help,
};
function toolbox() {
  modal(
    'Workshop tools',
    '<input id="command" type="search" placeholder="Find a tool…" aria-label="Find a tool"><div class="commands">' +
      Object.keys(actions)
        .map((k) => '<button>' + esc(k) + '</button>')
        .join('') +
      '</div><small>Ctrl K for tools · Ctrl Z to undo · Ctrl Y to redo · / to search</small>',
  );
  const q = $('#command');
  q.focus();
  for (const b of all('.commands button'))
    b.onclick = () => {
      dialog.close();
      actions[b.textContent]();
    };
  q.oninput = () =>
    all('.commands button').forEach(
      (b) => (b.hidden = !b.textContent.toLowerCase().includes(q.value.trim().toLowerCase())),
    );
  q.onkeydown = (e) => {
    if (e.key === 'Enter') $('.commands button:not([hidden])')?.click();
  };
}
function mixer() {
  const list = [
    ...slots.map((s, n) => ({ look: s.look, title: 'Draft ' + (n ? 'B' : 'A') })),
    ...read('refs', [])
      .map((look, n) => ({ look, title: 'Snapshot ' + (n ? 'D' : 'C') }))
      .filter((s) => valid(s.look)),
    { title: 'Example · Sage', look: sample() },
    ...tray.map((look, n) => ({ look, title: 'Pin ' + (n + 1) })),
    ...saved,
  ];
  modal(
    'Mix looks',
    '<div class="split"><div><label>Copy from<select id="from">' +
      list.map((o, i) => option(i, o.title, 1 - slot)).join('') +
      '</select></label><div class="choices">' +
      Object.keys(groups)
        .map(
          (k) =>
            '<label class="tick"><input value="' +
            k +
            '" type="checkbox" ' +
            (locks.has(k) ? 'disabled' : k !== 'profile' ? 'checked' : '') +
            '>' +
            (kinds[k] || k) +
            (locks.has(k) ? ' · locked' : '') +
            '</label>',
        )
        .join('') +
      '</div><button class="primary fill" id="mixUse">Use in ' +
      (slot ? 'B' : 'A') +
      '</button></div><div id="mixLook"></div></div>',
    'wide',
  );
  let look;
  const update = () => {
    look = mix(
      current(),
      list[+$('#from').value].look,
      all('.choices input:checked').map((el) => el.value),
    );
    $('#mixLook').innerHTML = card(look, true) + chat(look, 2);
    play();
  };
  $('.split').oninput = update;
  $('#mixUse').onclick = () => {
    dialog.close();
    adopt(look);
  };
  update();
}
function lockView() {
  modal(
    'Keep these parts',
    '<p>Locked parts stay in place when you mix looks or find matches. Direct edits are always available.</p><div class="choices">' +
      Object.keys(groups)
        .map(
          (k) =>
            '<label class="tick"><input type="checkbox" value="' +
            k +
            '" ' +
            (locks.has(k) ? 'checked' : '') +
            '>' +
            (kinds[k] || k) +
            '</label>',
        )
        .join('') +
      '</div><button id="doneLock" class="primary">Done</button>',
    'narrow',
  );
  $('.choices').onchange = ({ target: t }) => {
    if (t.checked) locks.add(t.value);
    else locks.delete(t.value);
    put('locks', [...locks]);
  };
  $('#doneLock').onclick = () => dialog.close();
}
function defaultView() {
  modal(
    'Default artwork',
    '<div class="defaultGrid">' +
      defaults
        .map(
          (r) =>
            '<button data-default="' +
            r.id +
            '"><img src="' +
            r.url +
            '" alt="">' +
            esc(r.name.split(' · ')[1]) +
            '</button>',
        )
        .join('') +
      '</div><button class="fill" id="resetBanner">Use default banner</button>',
    'narrow',
  );
  const set = (k, id) => {
    dialog.close();
    chooseKind(k);
    change({ ...current(), [k]: id, [k[0] + 'c']: center() });
    if (tab === 'studio') studio();
  };
  all('[data-default]').forEach((el) => (el.onclick = () => set('avatar', el.dataset.default)));
  $('#resetBanner').onclick = () => set('banner', 'plain');
}
function historyView() {
  const list = [...undo].reverse();
  modal(
    'Draft ' + (slot ? 'B' : 'A') + ' history',
    '<p>Choose a previous version to restore it. Your current version stays in history.</p><div class="history">' +
      list
        .map(
          (l, i) =>
            '<button data-back="' +
            i +
            '">' +
            face(l, '44px') +
            '<span>' +
            esc(l.name) +
            '<small>' +
            esc(media.get(l.banner).name) +
            ' · ' +
            esc(l.effect) +
            '</small></span>' +
            l.theme.map((c) => '<i style="background:' + c + '"></i>').join('') +
            '</button>',
        )
        .join('') +
      '</div>' +
      (list.length ? '' : '<p>Your first edit will appear here.</p>'),
  );
  all('[data-back]').forEach(
    (b) =>
      (b.onclick = () => {
        dialog.close();
        commit(list[+b.dataset.back]);
      }),
  );
}
function examples() {
  const looks = [
    sample(),
    {
      ...sample(),
      avatar: 'face10',
      banner: 'sky8',
      name: 'Sol',
      handle: 'sol',
      theme: ['#633528', '#342033'],
      prism: ['#ffe3b8', '#ffffff', '#ffb890', '#ffdfde', '#fff9c6'],
      deco: 'none',
      font: 'Modern',
    },
    {
      ...sample(),
      avatar: 'face16',
      banner: 'sky5',
      name: 'Iris',
      handle: 'iris',
      theme: ['#42437d', '#322942'],
      prism: ['#bcb6ff', '#f1d8ff', '#cdeeff', '#dad6ff', '#fff9ef'],
      deco: 'none',
      font: 'Journal',
    },
  ];
  if (tab === 'studio') choices('Choose a starting point', looks, 'Use in Studio', commit);
  else
    choices('Choose a starting point', looks, 'Try this look', (l) => {
      go('art');
      change(l);
    });
}
function choices(title, looks, button, apply) {
  modal(
    title,
    '<div class="picks">' +
      looks
        .map(
          (l, i) =>
            '<div>' +
            card(l) +
            chat(l, 2) +
            '<button class="fill" data-suggest="' +
            i +
            '">' +
            button +
            '</button><small>' +
            esc(cost(l)) +
            '</small></div>',
        )
        .join('') +
      '</div>',
    'wide',
  );
  all('[data-suggest]').forEach(
    (b) =>
      (b.onclick = () => {
        dialog.close();
        apply(looks[+b.dataset.suggest]);
      }),
  );
}
async function colorsView() {
  const look = clone(current());
  modal(
    'Sample artwork',
    '<div class="sampler"><canvas id="samplePixels" width="600" height="260"></canvas><label>Apply color to<select id="swatch">' +
      ['theme', 'prism']
        .flatMap((k) =>
          look[k].map((v, i) => option(k + i, (k === 'theme' ? 'Profile ' : 'Name ') + (i + 1))),
        )
        .join('') +
      '</select></label><div id="paints"></div><button id="confirmColor" class="primary">Use colors</button></div>',
  );
  const c = $('#samplePixels'),
    g = c.getContext('2d', { willReadFrequently: true });
  try {
    for (const k of ['avatar', 'banner']) {
      const r = media.get(look[k]),
        img = await photo(r.url);
      if (!c.isConnected) return;
      g.drawImage(
        img,
        ...clip(r, k, look[k[0] + 'c']).rect,
        ...(k === 'avatar' ? [0, 0, 250, 250] : [260, 65, 340, 119]),
      );
    }
  } catch (e) {
    return error(e);
  }
  const update = () => {
    $('#paints').innerHTML = look.theme
      .concat(look.prism)
      .map((v) => '<span style="border-color:' + v + '">' + v + '</span>')
      .join('');
  };
  c.onclick = (e) => {
    const px = g.getImageData(
      (e.offsetX * 600) / c.clientWidth,
      (e.offsetY * 260) / c.clientHeight,
      1,
      1,
    ).data;
    if (!px[3]) return;
    const target = $('#swatch').value;
    look[target.slice(0, -1)][+target.at(-1)] =
      '#' + Array.from(px.slice(0, 3), (v) => v.toString(16).padStart(2, '0')).join('');
    update();
  };
  update();
  $('#confirmColor').onclick = () => {
    dialog.close();
    change(look);
    if (tab === 'studio') studio();
  };
}

const tones = new Map();
async function tone(r, k, c = center()) {
  const key = r.id + JSON.stringify(c) + k;
  if (tones.has(key)) return tones.get(key);
  const i = await photo(r.url),
    ctx = new OffscreenCanvas(20, 20).getContext('2d');
  ctx.drawImage(i, ...clip(r, k, c).rect, 0, 0, 20, 20);
  const a = ctx.getImageData(0, 0, 20, 20).data,
    sum = [0, 0, 0];
  let mass = 0;
  for (let j = 0; j < a.length; j += 4) {
    const p = a.subarray(j, j + 3),
      w = a[j + 3] * (0.15 + (Math.max(...p) - Math.min(...p)) / 255);
    p.forEach((x, i) => (sum[i] += x * w));
    mass += w;
  }
  const value = sum.map((n) => n / (mass || 1));
  tones.set(key, value);
  return value;
}
function matches() {
  const look = clone(current());
  modal(
    'Find matches',
    '<p>Keep your current avatar and try three coordinated profiles. We compare artwork colors in this browser and pair cosmetics by collection.</p><div class="matchForm"><label>Style<select id="mood"><option>Closest color</option><option>Quiet</option><option>Bright</option><option>Surprise me</option></select></label><label>Wardrobe<select id="budget"><option>Keep current</option><option>Owned only</option><option>Shop and owned</option></select></label><div class="row"><label>Extra spend · USD<input id="dollars" type="number" min="0" max="10000" value="10"></label><label>Orbs<input id="orbs" type="number" min="0" max="100000" value="0"></label></div><label class="tick"><input type="checkbox" id="addFx">Include effects and frames</label><label class="tick"><input type="checkbox" id="motionOnly">Only animated extras</label><button id="generate" class="primary fill">Find three looks</button><small>Locked parts stay unchanged. Prices are estimates. Adjust locks in More tools.</small></div>',
    'narrow',
  );
  $('#generate').onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = 'Matching artwork…';
    try {
      const tone1 = await tone(media.get(look.avatar), 'avatar', look.ac);
      if (!b.isConnected) return;
      const mood = $('#mood').selectedIndex,
        wardrobe = $('#budget').selectedIndex,
        extra = $('#addFx').checked,
        animated = $('#motionOnly').checked;
      const pool = stock
        .filter((r) => r.kind === 'banner')
        .map((r) => media.get(r.id))
        .concat([...media.values()].filter((r) => r.local && r.w / r.h > 1.4).slice(-32));
      const scores = [];
      for (const r of pool) {
        if (!b.isConnected) return;
        try {
          const a = await tone(r, 'banner'),
            light = a.reduce((s, x) => s + x / 3, 0),
            diff = Math.hypot(...a.map((x, i) => x - tone1[i]));
          scores.push({
            r,
            score:
              mood === 3
                ? Math.random()
                : diff + (mood === 1 ? light * 1.7 : mood === 2 ? -light * 1.6 : 0),
          });
        } catch {}
      }
      scores.sort((a, b) => a.score - b.score);
      const looks = [];
      for (const [i, { r }] of scores.slice(0, 3).entries()) {
        if (!b.isConnected) return;
        const money = {
          USD: Math.max(0, +$('#dollars').value),
          Orbs: Math.max(0, +$('#orbs').value),
        };
        let l = mix(look, { banner: r.id, bc: center() }, ['banner']);
        const color = await inspect({ ...l, deco: 'none' }, media, catalog);
        l = mix(
          l,
          {
            ...color,
            font: ['Tempo', 'Modern', 'Journal'][i],
            effect: ['Prism', 'Gradient', 'Solid'][i],
          },
          ['colors', 'type'],
        );
        if (wardrobe) {
          let series = catalog.get(look.deco)?.series;
          for (const key of extra ? ['deco', 'plate', 'fx', 'frame'] : ['deco', 'plate']) {
            if (locks.has(key)) continue;
            const options = shop.filter(
              (x) =>
                x.kind === key &&
                (!animated ||
                  (key === 'deco' ? x.id.startsWith('a_') : key !== 'frame' && x.layers?.length)) &&
                (owned.has(x.id) ||
                  (wardrobe === 2 && Number.isFinite(x.price) && money[x.currency] >= x.price)),
            );
            const rank = (x) =>
              Number(x.series === series) * 10 +
              Number(stars.has(x.id)) * 3 +
              Number(owned.has(x.id)) * 2 -
              Math.hypot(...(x.tone || [128, 128, 128]).map((v, j) => v - tone1[j])) / 20 -
              (x.cover || 0) / 6;
            options.sort((a, b) => rank(b) - rank(a));
            const top = options.slice(0, Math.min(4, options.length));
            const match =
              top[(mood === 3 ? Math.floor(Math.random() * top.length) : i) % top.length];
            l[key] = match?.id || 'none';
            if (match) {
              series = match.series;
              if (!owned.has(match.id)) money[match.currency] -= match.price;
            }
          }
        }
        looks.push(l);
      }
      if (b.isConnected) choices('Your matches', looks, 'Use in Studio', adopt);
    } catch (e) {
      b.disabled = false;
      b.textContent = 'Try again';
      error(e);
    }
  };
}
function initWorkshop() {
  const last = read('trying', null);
  for (const item of local.filter((r) => r.temporary)) {
    const r = media.get(item.id);
    media.delete(item.id);
    if (!media.has(item.original) && [last?.avatar, last?.banner].includes(item.original)) {
      const { original, temporary, ...file } = r;
      media.set(original, { ...file, id: original });
    } else URL.revokeObjectURL(r.url);
  }
  if (valid(last)) trial = last;
  scratch = trial ? JSON.stringify(trial) : '';
  if (prefs.scale) $('#scale').value = prefs.scale;
  $('#scale').oninput({ target: $('#scale') });
  for (const el of ['sort', 'source'])
    if ([...$('#' + el).options].some((o) => o.value === prefs[el])) $('#' + el).value = prefs[el];
  $('#hideSeen').checked = prefs.hide ?? true;
  square = !!prefs.square;
  circular = !!prefs.circular;
  pressed($('[data-act=square]'), square);
  pressed($('#circles'), circular);
  $('#filters').addEventListener('change', savePrefs);
  $('#examples').onclick = examples;
  $('#defaults').onclick = defaultView;
  $('#tools').onclick = toolbox;
  $('#mock').onclick = (e) => {
    if (e.target.closest('.aura')) return shopDialog('deco');
    if (e.target.closest('.banner,.portrait')) {
      chooseKind(e.target.closest('.banner') ? 'banner' : 'avatar');
      if (!$('#edit').disabled) cropEditor();
    }
    if (e.target.closest('.name,.handle')) {
      const k = e.target.closest('.name') ? 'name' : 'handle';
      if (trial) return adopt(trial);
      go('studio');
      $('[data-field=' + k + ']').focus();
    }
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-zip]')) $('#zipFile').click();
  });
  $('#zipFile').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      await restore({
        file: f,
        base: clone(draft),
        media,
        catalog,
        modal,
        cleanup,
        card,
        apply: (l) => {
          dialog.close();
          commit(l);
        },
        error,
      });
    } catch (e) {
      error(e);
    }
  };
  document.addEventListener('keydown', (e) => {
    if (!$('#privacyPage').hidden || shareError) return;
    if (dialog.open || $('#lookTray[open]') || !(e.ctrlKey || e.metaKey)) return;
    if (e.key.toLowerCase() === 'k') {
      e.preventDefault();
      toolbox();
    }
    if (e.key.toLowerCase() === 'y' && !e.target.closest('input,textarea')) {
      e.preventDefault();
      $('[data-act=redo]').click();
    }
  });
  const grip = document.createElement('div');
  grip.id = 'railGrip';
  grip.tabIndex = 0;
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-orientation', 'vertical');
  grip.setAttribute('aria-label', 'Live preview width');
  $('aside').prepend(grip);
  const width = (w) => {
    prefs.width = clamp(w, 330, Math.min(560, innerWidth * 0.45));
    $('main').style.setProperty('--side', prefs.width + 'px');
    grip.setAttribute('aria-valuenow', prefs.width);
  };
  if (Number.isFinite(prefs.width) && innerWidth > 950) width(prefs.width);
  grip.onpointerdown = (e) => grip.setPointerCapture(e.pointerId);
  grip.onpointermove = (e) => {
    if (grip.hasPointerCapture(e.pointerId)) width(innerWidth - e.clientX);
  };
  grip.onlostpointercapture = savePrefs;
  grip.ondblclick = () => {
    delete prefs.width;
    $('main').style.removeProperty('--side');
    savePrefs();
  };
  grip.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      width($('aside').offsetWidth + (e.key === 'ArrowLeft' ? 12 : -12));
      savePrefs();
    }
  };
  const page = trial ? 'art' : ['studio', 'library'].includes(prefs.tab) ? prefs.tab : 'art';
  chooseKind(prefs.kind === 'banner' ? 'banner' : 'avatar');
  go(page);
}
function forgetViewed() {
  clearTimeout(remember.t);
  seen.clear();
  baseline.clear();
  put('seen', []);
  if (!$('#privacyPage').hidden) $('#eraseHistory').textContent = 'Clear seen history (0)';
  showGrid();
}
const { privacy, leave } = privacyView({
  notify,
  modal,
  settings: () => $('#sourceInfo').click(),
  remove: clearWorkshop,
  seenCount: () => seen.size,
  forget: forgetViewed,
});
function share(look) {
  shareDialog({ look: clone(look), media, card, chat, modal, cleanup, notify, privacy });
}
$('#share').onclick = () => share(current());
const startTour = installTour({ first: isNewVisitor, put, icon });
if (shareError) {
  $('#guestBar').hidden = true;
  openFailure(shareError);
} else {
  initWorkshop();
  if (temporary && matchMedia('(max-width:800px)').matches) $('#peek').click();
  if (!temporary && location.hash === '#privacy') privacy();
}
window.addEventListener('hashchange', () => {
  if (temporary) location.reload();
  else if (location.hash === '#privacy') privacy();
  else go(tab);
});
// A regular workshop can be open alongside a shared tab. Refresh only its
// Library when the shared tab explicitly saves a copy, leaving the editor alone.
if (!temporary)
  window.addEventListener('storage', async (e) => {
    if (e.key === 'ps1.shareIndex' && !$('#privacyPage').hidden) privacy();
    if (e.key === 'ps1.seen' && e.newValue === '[]') {
      clearTimeout(remember.t);
      seen.clear();
      baseline.clear();
    }
    if (e.key !== 'ps1.library' || !e.newValue) return;
    try {
      for (const r of await store())
        if (!r.temporary && !media.has(r.id))
          media.set(r.id, { ...r, url: URL.createObjectURL(r.blob) });
      const entries = read('library', []).filter((s) => valid(s.look));
      saved.splice(0, saved.length, ...entries);
      if (tab === 'library') library();
    } catch {
      notify('Reload to see your latest saved looks.');
    }
  });

function analyzeTile(r, img) {
  if (!r || r.visual) return;
  try {
    const ctx = new OffscreenCanvas(20, 20).getContext('2d');
    ctx.drawImage(img, 0, 0, 20, 20);
    const a = ctx.getImageData(0, 0, 20, 20).data,
      avg = [0, 0, 0];
    let edges = 0,
      sat = 0,
      spread = 0;
    for (let i = 0; i < a.length; i += 4) {
      const pix = a.subarray(i, i + 3);
      pix.forEach((x, n) => (avg[n] += x / 400));
      sat += (Math.max(...pix) - Math.min(...pix)) / 400;
      if (i >= 80) edges += Math.abs(a[i + 1] - a[i - 79]) / 380;
    }
    for (let i = 0; i < a.length; i += 4) spread += Math.abs(a[i + 1] - avg[1]) / 400;
    r.visual = {
      avg,
      quiet: sat + spread * 0.6 + edges,
      energy: spread + edges * 0.6 + sat * 0.35,
    };
    clearTimeout(rankTiles.timer);
    rankTiles.timer = setTimeout(rankTiles, 260);
  } catch {}
}
async function rankTiles() {
  const mode = $('#sort').value,
    k = kind === 'avatar' ? 'banner' : 'avatar';
  if (!['Match colors', 'Quiet palette', 'Motion ideas'].includes(mode)) return;
  const l = current(),
    r = media.get(l[k]);
  if (!r.url) return;
  try {
    const ref = await tone(r, k, l[k[0] + 'c']);
    if (mode !== $('#sort').value) return;
    const score = (a) =>
      !a
        ? 10000
        : mode === 'Motion ideas'
          ? -a.energy
          : mode === 'Quiet palette'
            ? a.quiet
            : Math.hypot(...a.avg.map((v, i) => v - ref[i]));
    for (const tile of all('#grid .tile'))
      tile.style.order = Math.round(score(media.get(tile.dataset.id)?.visual));
    $('#sort').title =
      mode === 'Match colors'
        ? 'Closest colors to your ' + k
        : 'Estimates from color and contrast in loaded images';
  } catch {}
}
function filmstrip(k, r) {
  const list =
    tab === 'art' ? gridData : [...media.values()].filter((x) => x.local || x.kind === k);
  const index = list.findIndex((a) => a.id === r.id),
    start = Math.max(0, index - 12);
  const strip = document.createElement('div');
  strip.className = 'filmstrip';
  strip.setAttribute('aria-label', 'Nearby artwork');
  strip.innerHTML = list
    .slice(start, start + 25)
    .map(
      (a) =>
        '<button data-film="' +
        a.id +
        '" title="' +
        esc(a.name) +
        '" aria-pressed="' +
        (a.id === r.id) +
        '"><img src="' +
        esc(a.thumb || a.url) +
        '" alt="' +
        esc(a.name) +
        '" loading="lazy"></button>',
    )
    .join('');
  $('.stage').parentElement.append(strip);
  const sel = strip.querySelector('[aria-pressed=true]');
  if (sel) strip.scrollLeft = sel.offsetLeft - strip.offsetLeft - strip.clientWidth / 2;
  strip.onclick = async (e) => {
    const tile = e.target.closest('[data-film]');
    if (!tile) return;
    const row = media.get(tile.dataset.film);
    if (!row || row.id === r.id) return;
    try {
      strip.inert = true;
      await original(row);
      if (!strip.isConnected || !dialog.open) return;
      const l = clone(current());
      l[k] = row.id;
      l[k[0] + 'c'] = frames.get(k + row.id) || center();
      cropEditor(l);
    } catch (e) {
      strip.inert = false;
      error(e);
    }
  };
}

async function snapshot(i) {
  const saved = read('refs', []),
    l = clone(current());
  try {
    await retain(l);
    saved[i] = l;
    put('refs', saved);
    notify('Snapshot ' + (i ? 'D' : 'C') + ' saved. Choose Mix two looks to use it.');
  } catch (e) {
    error(e);
  }
}
function wardrobe() {
  modal(
    'Your wardrobe',
    '<p>Mark items as owned in the catalog. They stay in this browser and are excluded from price estimates.</p><div class="commands">' +
      Object.entries(kinds)
        .map(
          ([k, name]) =>
            '<button data-ward="' +
            k +
            '">' +
            name +
            ' · ' +
            shop.filter((r) => r.kind === k && owned.has(r.id)).length +
            '</button>',
        )
        .join('') +
      '</div><p>' +
      stars.size +
      ' favorites saved</p>',
    'narrow',
  );
  all('[data-ward]').forEach(
    (b) =>
      (b.onclick = () =>
        shopDialog(
          b.dataset.ward,
          shop.some((r) => r.kind === b.dataset.ward && owned.has(r.id)),
        )),
  );
}

$('#mock').oncontextmenu = (e) => {
  const el = e.target.closest('.face,.cut.banner,.name,.handle,.customStatus');
  if (!el) return;
  e.preventDefault();
  const key = el.matches('.face')
    ? 'avatar'
    : el.matches('.banner')
      ? 'banner'
      : el.matches('.name')
        ? 'type'
        : 'profile';
  modal(
    'Edit ' + key,
    '<div class="commands"><button id="toggleLock">' +
      (locks.has(key) ? 'Unlock' : 'Lock') +
      ' for matching</button><button id="resetPart">Reset ' +
      key +
      '</button>' +
      (key === 'avatar' ? '<button id="accessory">Decoration</button>' : '') +
      '</div>',
    'narrow',
  );
  $('#toggleLock').onclick = () => {
    if (!locks.delete(key)) locks.add(key);
    put('locks', [...locks]);
    dialog.close();
  };
  $('#resetPart').onclick = () => {
    const l = clone(current()),
      orig = fresh();
    for (const p of groups[key]) l[p] = orig[p];
    change(l);
    if (tab === 'studio') studio();
    dialog.close();
  };
  if ($('#accessory')) $('#accessory').onclick = () => shopDialog('deco');
};
let holding = false;
const restorePreview = () => {
  if (holding) {
    holding = false;
    preview();
  }
};
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') restorePreview();
});
window.addEventListener('blur', restorePreview);
document.addEventListener('keydown', (e) => {
  if (!$('#privacyPage').hidden || shareError) return;
  if (
    e.code !== 'Space' ||
    document.querySelector('dialog[open]') ||
    tab !== 'studio' ||
    e.target.closest('input,textarea,button,select,[contenteditable]')
  )
    return;
  e.preventDefault();
  if (holding) return;
  holding = true;
  const start = undo[0] || fresh();
  $('#mock').innerHTML = card(start);
  $('.sidehead h2').textContent = 'Original · release Space';
  play();
});
