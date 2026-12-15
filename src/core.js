import { zipSync, strToU8 } from 'fflate';

export const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const center = () => [0.5, 0.5, 1],
  clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const sample = () => ({
  name: 'Sage',
  handle: 'sage',
  avatar: 'face30',
  banner: 'sky1',
  ac: center(),
  bc: center(),
  theme: ['#235055', '#152032'],
  prism: ['#ade7dc', '#effffb', '#a2c9d7', '#a0d8c9', '#fff8cc'],
  font: 'Tempo',
  effect: 'Prism',
  presence: 'Online',
  deco: 'a_55393fb776ecc721bc551823d4ea52df',
  plate: 'none',
  fx: 'none',
  frame: 'none',
  bio: 'Collecting small moments and quiet skies.',
  message: 'What do you think of this one?',
  pronouns: '',
  role: '#9cbefa',
});
export const fresh = () => ({
  ...sample(),
  avatar: 'discord0',
  banner: 'plain',
  name: 'Display Name',
  handle: 'username',
  font: 'Sans',
  effect: 'Solid',
  prism: ['#f5f6f7', '#abbbfd', '#b5d8fa', '#dbcafd', '#ffffff'],
  theme: ['#41455b', '#282b35'],
  deco: 'none',
  bio: '',
  message: 'Hello there!',
});
export const styles = ['Prism', 'Gradient', 'Solid', 'Glow', 'Gummy', 'Neon', 'Toon', 'Pop'];
export const colors = {
  Online: '#43bc85',
  Idle: '#f2bc57',
  'Do not disturb': '#ed4951',
  Invisible: '#898d99',
};
export const kinds = {
  deco: 'Decoration',
  plate: 'Nameplate',
  frame: 'Frame',
  fx: 'Profile effect',
};
export const fonts = {
  Tempo: 'Zilla',
  Modern: 'museomoderno',
  Sans: 'Inter',
  Arcade: 'pixelifysans',
  Orbit: 'orbitron',
  Rock: 'newrocker',
  Playful: 'chicle',
  'gg Sans': 'lato',
  Medieval: 'unifrakturcook',
  Sakura: 'cherrybombone',
  Journal: 'playpensans',
  Ink: 'kalam',
  Vampyre: 'sinistre',
  Mainframe: 'orbitron',
  '8Bit': 'pixelifysans',
  Headbang: 'newrocker',
  Jellybean: 'chicle',
  'Monkey Bars': 'kalam',
};
export const providers = {
  safebooru: 'Safebooru',
  wallhaven: 'Wallhaven',
  genshin: 'Genshin DB',
  konachan: 'Konachan',
  anilist: 'AniList',
  mangadex: 'MangaDex',
  openverse: 'Openverse',
};
export function clip(r, kind, c) {
  const ratio = r.w / r.h / (kind === 'banner' ? 20 / 7 : 1),
    w = Math.max(1, ratio),
    h = Math.max(1, 1 / ratio),
    z = clamp(c[2], 0.18);
  const x = clamp(c[0] * w - z / 2, 0, w - z),
    y = clamp(c[1] * h - z / 2, 0, h - z);
  return {
    crop: [(x + z / 2) / w, (y + z / 2) / h, z],
    css:
      'width:' +
      (100 * w) / z +
      '%;height:' +
      (100 * h) / z +
      '%;left:' +
      (-100 * x) / z +
      '%;top:' +
      (-100 * y) / z +
      '%',
    rect: [(r.w * x) / w, (r.h * y) / h, (r.w * z) / w, (r.h * z) / h],
  };
}
export const photo = async (src) => {
  const i = new Image();
  if (src.startsWith('https:')) i.crossOrigin = 'anonymous';
  i.src = src;
  await i.decode();
  if (
    !i.naturalWidth ||
    i.naturalWidth > 10000 ||
    i.naturalHeight > 10000 ||
    i.naturalWidth * i.naturalHeight > 25000000
  )
    throw Error('Choose an image under 25 megapixels.');
  return i;
};
const canvas = (w, h) => {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d', { willReadFrequently: true });
};
export async function framing(r, kind) {
  const image = await photo(r.url),
    w = 128,
    h = Math.max(16, Math.min(200, Math.round((w * r.h) / r.w))),
    ctx = canvas(w, h);
  if ('FaceDetector' in window && kind === 'avatar')
    try {
      const [face] = await new FaceDetector({ maxDetectedFaces: 1 }).detect(image);
      if (face) {
        const b = face.boundingBox;
        return [
          (b.x + b.width / 2) / r.w,
          (b.y + b.height * 0.42) / r.h,
          clamp((Math.max(b.width, b.height) * 2.2) / Math.min(r.w, r.h), 0.2),
        ];
      }
    } catch {}
  ctx.drawImage(image, 0, 0, w, h);
  const p = ctx.getImageData(0, 0, w, h).data,
    heat = [];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const n = 4 * (w * y + x),
        u = x / w,
        v = y / h,
        r = p[n],
        g = p[n + 1],
        b = p[n + 2];
      const contrast = Math.abs(p[n + 1] - p[n + 5]) + Math.abs(p[n + 1] - p[n + 1 + 4 * w]);
      const tone = r > 90 && r > g && g > b && r - b > 14 && r - b < 112 ? 1.9 : 1;
      const score =
        (Math.min(120, contrast) + 4) *
        tone *
        Math.exp(-4 * (u - 0.5) ** 2 - 6 * (v - (kind === 'avatar' ? 0.36 : 0.5)) ** 2);
      heat.push([u, v, score]);
    }
  let best = 0,
    crop = center();
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j <= 12; j++) {
      const box = clip(r, kind, [
        i / 12,
        j / 12,
        kind === 'avatar' ? (r.h / r.w > 1.35 ? 0.76 : 0.9) : 1,
      ]);
      const [x, y] = box.crop,
        bw = box.rect[2] / r.w,
        bh = box.rect[3] / r.h;
      let s = 0;
      for (const [u, v, a] of heat)
        s += a * Math.max(0, 1 - 3 * ((u - x) / bw) ** 2 - 3 * ((v - y) / bh) ** 2);
      if (s > best) {
        crop = box.crop;
        best = s;
      }
    }
  return crop;
}
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (v) =>
  '#' +
  v
    .map((x) =>
      Math.round(clamp(x, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const rgb = (s) =>
  s
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
export const tint = (s, k) => hex(rgb(s).map((x) => x * k));
const light = (s) =>
  lum(...rgb(s).map((x) => (x < 11 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4)));
async function overlap(l, catalog) {
  if (l.deco === 'none') return 0;
  const row = catalog.get(l.deco);
  if (!row) return null;
  if (Number.isFinite(row.cover)) return row.cover;
  let url;
  try {
    const blob = await grab(row.image + '?size=96');
    url = URL.createObjectURL(blob);
    const ctx = canvas(64, 64);
    ctx.drawImage(await photo(url), -6.4, -6.4, 76.8, 76.8);
    const data = ctx.getImageData(0, 0, 64, 64).data;
    let counted = 0,
      total = 0;
    for (let n = 0; n < 4096; n++)
      if (((n % 64) - 31.5) ** 2 + (Math.floor(n / 64) - 31.5) ** 2 <= 19 ** 2) {
        counted++;
        total += data[n * 4 + 3];
      }
    return Math.round((total * 100) / (counted * 255));
  } catch {
    return null;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
export async function inspect(l, media, catalog) {
  const samples = async (k, w, h) => {
    const r = media.get(l[k]),
      image = await photo(r.url),
      ctx = canvas(w, h);
    ctx.drawImage(image, ...clip(r, k, l[k[0] + 'c']).rect, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    return Array.from({ length: w * h }, (_, n) => [data[4 * n], data[4 * n + 1], data[4 * n + 2]]);
  };
  const [av, ba, coverage] = await Promise.all([
    samples('avatar', 32, 32),
    samples('banner', 100, 35),
    overlap(l, catalog),
  ]);
  const avg = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const base = av.map((a) => lum(...a)),
    mean = avg(base),
    contrast = Math.round(Math.sqrt(avg(base.map((x) => (x - mean) ** 2))));
  const bg = rgb(l.theme[0]).map((n) => n * 0.4),
    edge = Math.round(avg(ba.slice(-100).flatMap((a) => a.map((x, i) => Math.abs(x - bg[i])))));
  const name = Math.min(
    ...l.prism
      .slice(
        0,
        l.effect === 'Prism' ? 5 : ['Solid', 'Neon', 'Toon', 'Pop'].includes(l.effect) ? 1 : 2,
      )
      .map(
        (c) =>
          (Math.max(light(c), light(hex(bg))) + 0.05) / (Math.min(light(c), light(hex(bg))) + 0.05),
      ),
  );
  const report = [
    '32 px contrast ' +
      contrast +
      '/255.' +
      (contrast < 30 ? ' Tighten the crop for a clearer silhouette.' : ''),
    'Banner edge ' + edge + '/255.' + (edge > 48 ? ' Try a darker banner base.' : ''),
    'Name contrast ' + name.toFixed(1) + ':1.' + (name < 3 ? ' Brighten the darkest swatch.' : ''),
    coverage === null
      ? 'Center coverage unavailable.'
      : 'Center coverage ' + coverage + '%.' + (coverage > 8 ? ' Try a lighter decoration.' : ''),
  ].join(' ');
  const rich = (xs) =>
    xs
      .sort((a, b) => Math.max(...b) - Math.min(...b) - (Math.max(...a) - Math.min(...a)))
      .slice(0, 90);
  const mix = (a, s, v) => hex(a.map((c) => c * s + v));
  const tone = (xs) => [0, 1, 2].map((i) => avg(xs.map((c) => c[i])));
  const a = tone(rich(av)),
    b = tone(rich(ba));
  const cover = catalog.get(l.fx)?.cover;
  return {
    report:
      report +
      (cover != null ? ' Effect overlap peaked at ' + cover + '% across sampled frames.' : ''),
    contrast,
    edge,
    name,
    coverage,
    theme: [mix(b, 0.34, 12), mix(a, 0.23, 9)],
    prism: [
      mix(a, 0.4, 141),
      mix(b, 0.13, 220),
      mix(b, 0.4, 137),
      mix(a, 0.45, 120),
      mix(a, 0.12, 223),
    ],
  };
}
export const temporary = new URLSearchParams(location.search).has('look');
const scratchMedia = new Map();
let database;
const openDB = () =>
  (database ??= new Promise((ok, bad) => {
    const req = indexedDB.open('scout-workshop-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('media', { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => bad(req.error);
  }));
export async function store(file, remove = false) {
  if (!temporary) return libraryMedia(file, remove);
  if (!file) return [...scratchMedia.values()];
  if (remove) {
    scratchMedia.delete(file);
    return;
  }
  for (const row of Array.isArray(file) ? file : [file]) scratchMedia.set(row.id, row);
}
// The only persistent media write allowed from a temporary Studio is a
// deliberate Library copy. Ordinary imports and renders stay in memory.
export async function libraryMedia(file, remove = false) {
  const base = await openDB();
  return new Promise((ok, bad) => {
    const t = base.transaction('media', file ? 'readwrite' : 'readonly'),
      s = t.objectStore('media');
    const req = !file
      ? s.getAll()
      : remove
        ? s.delete(file)
        : Array.isArray(file)
          ? file.map((f) => s.put(f)).at(-1)
          : s.put(file);
    t.oncomplete = () => ok(req.result);
    t.onabort = () => bad(Error('Browser storage is full or disabled.'));
  });
}
export const grab = async (url) => {
  const r = await fetch(url, { credentials: 'omit', redirect: 'error' });
  if (!r.ok) throw Error('Original unavailable. Retry or choose another image.');
  const blob = await r.blob();
  if (!/^image\/(png|jpeg|gif|webp)$/.test(blob.type) || !blob.size || blob.size > 20971520)
    throw Error('Choose a JPG, PNG, GIF or WebP up to 20 MB.');
  return blob;
};
export async function render(r, k, c) {
  const blob = r.blob || (await grab(r.url)),
    area = clip(r, k, c).rect,
    wide = k === 'banner';
  const width = wide ? 1000 : 512,
    height = wide ? 350 : 512;
  const ctx = canvas(width, height);
  ctx.imageSmoothingQuality = 'high';
  const draw = (i) => {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(i, ...area, 0, 0, width, height);
  };
  if (/gif|webp|png/.test(blob.type) && window.ImageDecoder) {
    const decoder = new ImageDecoder({ type: blob.type, data: await blob.arrayBuffer() });
    try {
      await decoder.tracks.ready;
      const count = decoder.tracks.selectedTrack?.frameCount || 1;
      if (count > 1) {
        if (r.rendered && c[0] === 0.5 && c[1] === 0.5 && c[2] === 1 && blob.size <= 10485760)
          return ['gif', new Uint8Array(await blob.arrayBuffer())];
        const result = await new Promise((ok, no) => {
          const worker = new Worker('/encode.js');
          worker.onmessage = ({ data }) => {
            if (data.error || data.output) {
              worker.terminate();
              if (data.error) no(Error(data.error));
              else ok(data.output);
            }
          };
          worker.onerror = () => {
            worker.terminate();
            no(Error('Could not start the GIF renderer.'));
          };
          worker.postMessage({ blob, rect: area, kind: k, settings: null });
        });
        return ['gif', new Uint8Array(await result.arrayBuffer())];
      }
    } finally {
      decoder.close();
    }
  } else if (blob.type === 'image/gif')
    throw Error('Animated GIF crops require a browser with ImageDecoder, such as Chrome.');
  draw(await photo(r.url));
  const file = await new Promise((ok) => ctx.canvas.toBlob(ok, 'image/png'));
  return ['png', new Uint8Array(await file.arrayBuffer())];
}

export async function pack(l, media, catalog, personal = false) {
  const files = {},
    notes = [
      'Profile Scout',
      'Upload both images at minimum zoom, centered.',
      '',
      ...(personal ? [l.name, '@' + l.handle, l.pronouns, l.bio, ''] : []),
      'Theme  ' + l.theme.join('  '),
      'Name  ' + l.font + ' / ' + l.effect,
      'Swatches  ' + l.prism.join('  '),
      '',
      'Apply owned cosmetics separately in Discord.',
    ];
  const cosmetics = {},
    credits = {};
  const keys = ['theme', 'prism', 'font', 'effect', ...Object.keys(kinds)];
  const style = Object.fromEntries(keys.map((k) => [k, l[k]]));
  style.font =
    { Rock: 'Headbang', Orbit: 'Mainframe', Playful: 'Jellybean', Arcade: '8Bit' }[l.font] ||
    l.font;
  if (l.effect === 'Glow') style.effect = 'Neon';
  for (const k of Object.keys(kinds)) {
    const title = catalog.get(l[k])?.title || 'None';
    notes.push(kinds[k] + '  ' + title);
    if (l[k] !== 'none') cosmetics[k] = { key: l[k], name: title };
  }
  for (const k of ['avatar', 'banner']) {
    const r = media.get(l[k]),
      [ext, bytes] = await render(r, k, l[k[0] + 'c']);
    files[k + '.' + ext] = bytes;
    const credit = String(r.credit || '').slice(0, 400),
      source = String(r.source || '').startsWith('https://') ? r.source.slice(0, 1200) : '',
      license = String(r.license || '').slice(0, 250);
    credits[k] = { credit, source, license, ...(personal ? { name: r.name } : {}) };
    notes.push(
      '',
      k + (personal ? '  ' + r.name : ''),
      'Cropped in Profile Scout',
      credit,
      source,
      license,
    );
  }
  const look = personal
    ? { ...l, ...style, avatar: 'avatar', banner: 'banner', ac: center(), bc: center() }
    : style;
  const prism = ['Solid', 'Neon', 'Pop', 'Toon'].includes(style.effect)
    ? Array(5).fill(l.prism[0])
    : ['Gradient', 'Gummy'].includes(style.effect)
      ? l.prism.map((_, i) =>
          hex(rgb(l.prism[0]).map((x, j) => x + ((rgb(l.prism[1])[j] - x) * i) / 4)),
        )
      : l.prism;
  const preset = { theme: l.theme, prism };
  if (personal)
    Object.assign(preset, {
      displayName: l.name,
      fontId: {
        Sans: 11,
        'gg Sans': 11,
        Sakura: 3,
        Jellybean: 4,
        Modern: 6,
        Medieval: 7,
        '8Bit': 8,
        Vampyre: 10,
        Tempo: 12,
        'Monkey Bars': 13,
        Mainframe: 14,
        Headbang: 15,
        Journal: 16,
        Ink: 16,
      }[style.font],
      effectId:
        ['Solid', 'Gradient', 'Neon', 'Toon', 'Pop', 'Gummy', 'Prism'].indexOf(style.effect) + 1,
    });
  files['Read me.txt'] = strToU8(notes.join('\r\n'));
  files['profile-scout.json'] = strToU8(
    JSON.stringify(
      { look, art: credits, cosmetics, web: { font: l.font, effect: l.effect } },
      null,
      2,
    ),
  );
  files['preset.json'] = strToU8(JSON.stringify(preset, null, 2));
  const url = URL.createObjectURL(
    new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Profile-Scout' + (personal ? '-personal' : '') + '.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
