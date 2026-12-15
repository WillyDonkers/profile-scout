import {
  center,
  clip,
  colors,
  fonts,
  styles,
  kinds,
  photo,
  fresh,
  render,
  libraryMedia,
} from './core.js';

const maxImage = 10 * 1024 * 1024,
  maxShare = 21 * 1024 * 1024;
const token = /^[a-f0-9]{64}$/;
const validColor = (s) => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s);
const textFields = {
  name: 64,
  handle: 64,
  pronouns: 80,
  bio: 400,
  message: 250,
  status: 160,
  tag: 16,
  since: 64,
};
const check = (ok) => {
  if (!ok) throw Error('This link is incomplete or the shared profile is invalid.');
};
const encodeKey = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
const decodeKey = (s) =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/') + '='), (c) => c.charCodeAt(0));
const headers = { 'x-scout-share': '1' };
const options = {
  credentials: 'omit',
  cache: 'no-store',
  redirect: 'error',
  referrerPolicy: 'no-referrer',
};
const urlFor = (item) => location.origin + '/?look=' + item.id + '#' + item.key;
export const linkURL = urlFor;
const isArt = (id) => typeof id === 'string' && /^(?:face\d+|sky\d+|discord[0-5]|plain)$/.test(id);

function fields(input, personal) {
  const out = {};
  check(input && typeof input === 'object' && !Array.isArray(input));
  for (const [k, n] of [
    ['prism', 5],
    ['theme', 2],
  ]) {
    check(Array.isArray(input[k]) && input[k].length === n && input[k].every(validColor));
    out[k] = input[k];
  }
  check(
    typeof input.font === 'string' &&
      Object.hasOwn(fonts, input.font) &&
      styles.includes(input.effect),
  );
  out.font = input.font;
  out.effect = input.effect;
  for (const k of Object.keys(kinds)) {
    check(typeof input[k] === 'string' && /^[a-zA-Z0-9_-]{1,72}$/.test(input[k]));
    out[k] = input[k];
  }
  check(validColor(input.role));
  out.role = input.role;
  if (input.roleEnd) {
    check(validColor(input.roleEnd));
    out.roleEnd = input.roleEnd;
  }
  if (input.roleStyle) {
    check(['Solid', 'Gradient', 'Holographic'].includes(input.roleStyle));
    out.roleStyle = input.roleStyle;
  }
  if (personal) {
    for (const [k, limit] of Object.entries(textFields)) {
      const v = input[k] ?? '';
      check(typeof v === 'string' && v.length <= limit && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v));
      out[k] = v;
    }
    check(typeof input.presence === 'string' && Object.hasOwn(colors, input.presence));
    out.presence = input.presence;
  }
  return out;
}
function credit(r) {
  const safe = {};
  if (typeof r.credit === 'string')
    safe.credit = r.credit.replace(/[\x00-\x1f]/g, ' ').slice(0, 400);
  for (const k of ['source', 'license']) {
    if (typeof r[k] !== 'string' || r[k].length > 1200) continue;
    try {
      const url = new URL(r[k]);
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      if (
        !/(^|\.)(openverse\.org|safebooru\.org|wallhaven\.cc|konachan\.net|anilist\.co|mangadex\.org|genshin-db-api\.vercel\.app|creativecommons\.org|dicebear\.com|figma\.com|gumroad\.com)$/.test(
          url.hostname,
        )
      )
        continue;
      url.hash = '';
      if (!url.hostname.endsWith('safebooru.org')) url.search = '';
      safe[k] = url.href;
    } catch {}
  }
  return safe;
}
async function buildSnapshot(l, media, personal, progress, signal) {
  const doc = { version: 1, personal, profile: fields(l, personal), art: {} },
    payload = [];
  for (const k of ['avatar', 'banner']) {
    signal.throwIfAborted();
    const r = media.get(l[k]),
      crop = l[k[0] + 'c'];
    if (!r?.url) throw Error('Load the full artwork before sharing.');
    if (isArt(r.id)) {
      doc.art[k] = { id: r.id, crop: clip(r, k, crop).crop };
      continue;
    }
    progress('Preparing the ' + k + '…');
    const [type, bytes] = await render(r, k, crop);
    signal.throwIfAborted();
    if (bytes.length > maxImage) throw Error('Each rendered image must fit within 10 MiB.');
    doc.art[k] = { type, length: bytes.length, ...credit(r) };
    payload.push(bytes);
  }
  const json = new TextEncoder().encode(JSON.stringify(doc));
  check(json.length <= 32768);
  const size = payload.reduce((n, v) => n + v.length, 4 + json.length);
  check(size + 28 <= maxShare);
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, json.length);
  out.set(json, 4);
  let offset = 4 + json.length;
  for (const bytes of payload) {
    out.set(bytes, offset);
    offset += bytes.length;
  }
  return out;
}

// Inspect the encoded container before asking the browser to decode an image.
// Shared files are flat PNGs or bounded animated GIFs produced by the renderer.
function dimensions(data, type, k) {
  check(data.length >= 32 && data.length <= maxImage);
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength),
    gif = type === 'gif';
  check(gif || type === 'png');
  check(
    gif
      ? [0x47494638].includes(v.getUint32(0)) && [0x3961, 0x3761].includes(v.getUint16(4))
      : v.getUint32(0) === 0x89504e47 &&
          v.getUint32(4) === 0x0d0a1a0a &&
          v.getUint32(8) === 13 &&
          v.getUint32(12) === 0x49484452,
  );
  const w = gif ? v.getUint16(6, true) : v.getUint32(16),
    h = gif ? v.getUint16(8, true) : v.getUint32(20);
  check(
    w >= 16 &&
      h >= 16 &&
      w <= 1024 &&
      h <= 512 &&
      Math.abs(w / h - (k === 'avatar' ? 1 : 20 / 7)) < 0.05,
  );
  if (gif) {
    let i = 13,
      count = 0,
      blocks = 0;
    const skip = (n) => {
      check(i + n <= data.length);
      i += n;
    };
    const palette = (flag) => {
      if (flag & 128) skip(3 * (2 << (flag & 7)));
    };
    palette(data[10]);
    while (i < data.length && data[i] !== 0x3b) {
      const marker = data[i++];
      if (marker === 0x21) skip(1);
      else {
        check(marker === 0x2c && i + 9 <= data.length);
        check(
          v.getUint16(i, true) + v.getUint16(i + 4, true) <= w &&
            v.getUint16(i + 2, true) + v.getUint16(i + 6, true) <= h,
        );
        const flags = data[i + 8];
        skip(9);
        palette(flags);
        skip(1);
        check(++count <= 250 && w * h * count <= 120e6);
      }
      for (;;) {
        check(i < data.length && ++blocks <= 150000);
        const n = data[i++];
        if (!n) break;
        skip(n);
      }
    }
    check(count > 0 && i === data.length - 1 && data[i] === 0x3b);
  } else {
    let i = 8,
      done = false,
      count = 0;
    while (i < data.length) {
      check(i + 12 <= data.length && ++count <= 4096);
      const n = v.getUint32(i),
        name = v.getUint32(i + 4);
      check(i + 12 + n <= data.length && name !== 0x6163544c);
      i += 12 + n;
      if (name === 0x49454e44) {
        done = true;
        break;
      }
    }
    check(done && i === data.length);
  }
  return { w, h };
}
async function unpack(raw, media, catalog) {
  const data = new Uint8Array(raw);
  check(data.length >= 5 && data.length <= maxShare);
  const n = new DataView(raw).getUint32(0);
  check(n > 0 && n <= 32768 && 4 + n <= data.length);
  const doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(4, 4 + n)));
  check(
    doc?.version === 1 &&
      typeof doc.personal === 'boolean' &&
      doc.art &&
      typeof doc.art === 'object',
  );
  const look = { ...fresh(), ...fields(doc.profile, doc.personal) },
    missing = [];
  for (const k of Object.keys(kinds))
    if (look[k] !== 'none' && catalog.get(look[k])?.kind !== k) {
      missing.push(kinds[k]);
      look[k] = 'none';
    }
  let offset = n + 4;
  const rows = [];
  try {
    for (const k of ['avatar', 'banner']) {
      const ref = doc.art[k];
      check(ref && typeof ref === 'object' && !Array.isArray(ref));
      if (isArt(ref.id)) {
        const r = media.get(ref.id);
        check(r); // Library artwork can be reused in either slot.
        check(
          Array.isArray(ref.crop) &&
            ref.crop.length === 3 &&
            ref.crop.every((x) => Number.isFinite(x) && x >= 0 && x <= 1),
        );
        look[k] = ref.id;
        look[k[0] + 'c'] = clip(r, k, ref.crop).crop;
        continue;
      }
      check(
        Number.isInteger(ref.length) &&
          ref.length > 0 &&
          ref.length <= maxImage &&
          offset + ref.length <= data.length,
      );
      const part = data.subarray(offset, offset + ref.length);
      offset += ref.length;
      const { w, h } = dimensions(part, ref.type, k);
      const blob = new Blob([part], { type: 'image/' + ref.type }),
        url = URL.createObjectURL(blob);
      const id = 'shared-' + crypto.randomUUID();
      rows.push({ id, w, h, blob, url, name: 'Shared ' + k, local: true, ...credit(ref) });
      const image = await photo(url);
      check(image.naturalWidth === w && image.naturalHeight === h);
      look[k] = id;
      look[k[0] + 'c'] = center();
    }
    check(offset === data.length);
    for (const row of rows) media.set(row.id, row);
    return { look, missing, personal: doc.personal };
  } catch (e) {
    for (const row of rows) URL.revokeObjectURL(row.url);
    throw e;
  }
}
const indexName = 'ps1.shareIndex';
export function myLinks() {
  try {
    const items = JSON.parse(localStorage.getItem(indexName) || '[]');
    if (!Array.isArray(items)) return [];
    const active = items.filter(
      (x) =>
        x &&
        token.test(x.id) &&
        token.test(x.revoke) &&
        typeof x.key === 'string' &&
        /^[\w-]{43}$/.test(x.key) &&
        Number.isSafeInteger(x.until) &&
        x.until > Date.now(),
    );
    if (active.length !== items.length)
      try {
        updateList(active);
      } catch {}
    return active;
  } catch {
    return [];
  }
}
const updateList = (rows) => localStorage.setItem(indexName, JSON.stringify(rows));
export async function revokeLink(item) {
  const result = await fetch('/api/looks/' + item.id, {
    ...options,
    method: 'DELETE',
    headers: { ...headers, 'x-scout-revoke': item.revoke },
  });
  if (!result.ok && result.status !== 404)
    throw Error('Could not revoke this link. Please try again.');
  updateList(myLinks().filter((row) => row.id !== item.id));
}
export async function publish({ look, media, personal, hours, progress, signal }) {
  check([1, 24, 168].includes(hours));
  if (!crypto.subtle) throw Error('Secure sharing needs a browser with Web Crypto.');
  try {
    updateList(myLinks());
  } catch {
    throw Error('Enable browser storage so you can manage this link.');
  }
  const plain = await buildSnapshot(look, media, personal, progress, signal);
  progress('Encrypting this look…');
  const secret = crypto.getRandomValues(new Uint8Array(32)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt']);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  signal.throwIfAborted();
  progress('Creating link…');
  const response = await fetch('/api/looks', {
    ...options,
    method: 'POST',
    headers: {
      ...headers,
      'x-scout-hours': String(hours),
      'Content-Type': 'application/octet-stream',
    },
    body: new Blob([iv, ciphertext]),
  });
  if (!response.ok)
    throw Error(
      response.status === 429
        ? 'Too many links at once. Try again in a minute.'
        : 'The link could not be created. Try again.',
    );
  const { id, revoke, until } = await response.json();
  check(token.test(id) && token.test(revoke) && Number.isSafeInteger(until));
  const item = { id, revoke, until, personal, key: encodeKey(secret), created: Date.now() };
  if (signal.aborted) {
    await revokeLink(item);
    signal.throwIfAborted();
  }
  try {
    updateList([item, ...myLinks()]);
  } catch {
    await revokeLink(item);
    throw Error('Could not save the management key. Free some local storage and try again.');
  }
  return item;
}
export async function openLink(media, catalog) {
  const id = new URLSearchParams(location.search).get('look'),
    secret = location.hash.slice(1);
  check(token.test(id) && /^[\w-]{43}$/.test(secret) && crypto.subtle);
  const result = await fetch('/api/looks/' + id, {
    ...options,
    headers,
    signal: AbortSignal.timeout(40000),
  });
  if (result.status === 404) throw Error('This link has expired or was revoked.');
  if (!result.ok)
    throw Error(
      result.status === 429
        ? 'Too many requests. Please try again in a minute.'
        : 'Could not load this look. Try again later.',
    );
  const until = Number(result.headers.get('x-scout-until'));
  check(
    Number.isSafeInteger(until) &&
      until > 0 &&
      result.headers.get('content-type') === 'application/octet-stream',
  );
  const body = new Uint8Array(await result.arrayBuffer());
  check(body.length >= 80 && body.length <= maxShare);
  try {
    const key = await crypto.subtle.importKey('raw', decodeKey(secret), 'AES-GCM', false, [
      'decrypt',
    ]);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: body.subarray(0, 12) },
      key,
      body.subarray(12),
    );
    return { ...(await unpack(plain, media, catalog)), until };
  } catch {
    throw Error('This look could not be opened. Ask for the complete, original link.');
  }
}

// Only this explicit action crosses from an in-memory Studio to the real Library.
// Never import a sender's media IDs, local paths or signed fetch URLs.
export async function saveCopy(entry, media) {
  const copy = structuredClone(entry),
    files = [];
  for (const k of ['avatar', 'banner']) {
    const row = media.get(copy.look[k]);
    if (isArt(row?.id)) continue;
    if (!row?.blob) throw Error('Wait for both images to finish loading.');
    const id = 'copy-' + crypto.randomUUID();
    files.push({
      id,
      local: true,
      blob: row.blob,
      name: 'Saved ' + k,
      w: row.w,
      h: row.h,
      ...credit(row),
    });
    copy.look[k] = id;
  }
  const save = async () => {
    if (files.length) await libraryMedia(files);
    try {
      const existing = JSON.parse(localStorage.getItem('ps1.library') || '[]');
      if (!Array.isArray(existing)) throw Error();
      localStorage.setItem('ps1.library', JSON.stringify([copy, ...existing]));
    } catch {
      for (const row of files) await libraryMedia(row.id, true);
      throw Error('Could not save a copy. Check browser storage.');
    }
  };
  if (navigator.locks) return navigator.locks.request('profile-scout-library', save);
  return save();
}
