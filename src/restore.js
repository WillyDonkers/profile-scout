import { inflateSync } from 'fflate';
import { $, center, photo, fonts, styles, kinds, store, esc } from './core.js';
const check = (ok) => {
  if (!ok) throw Error('Choose a valid Profile Scout ZIP with a profile, avatar and banner.');
};
const text = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
const crcTable = Uint32Array.from({ length: 256 }, (_, v) => {
  for (let i = 0; i < 8; i++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0);
  return v;
});
function entries(a) {
  const d = new DataView(a.buffer),
    files = new Map();
  const u16 = (p) => d.getUint16(p, true),
    u32 = (p) => d.getUint32(p, true);
  let p = 0;
  while (p + 30 <= a.length && u32(p) === 0x04034b50) {
    const method = u16(p + 8),
      size = u32(p + 18),
      out = u32(p + 22),
      len = u16(p + 26),
      start = p + 30 + len + u16(p + 28);
    check(
      files.size < 5 &&
        !(u16(p + 6) & ~0x800) &&
        [0, 8].includes(method) &&
        len > 0 &&
        len <= 32 &&
        start + size <= a.length,
    );
    const name = text(a.subarray(p + 30, p + 30 + len));
    check(
      !files.has(name) &&
        /^(?:(?:avatar|banner)\.(?:png|gif)|profile-scout\.json|preset\.json|Read me\.txt|Look\.json|Setup\.txt)$/.test(
          name,
        ),
    );
    check(out > 0 && out <= (/\.(gif|png)$/.test(name) ? 10485760 : 65536));
    const packed = a.subarray(start, start + size);
    const data = method === 0 ? packed : inflateSync(packed, { out: new Uint8Array(out + 1) });
    check(data.length === out);
    let crc = 0xffffffff;
    for (const b of data) crc = (crc >>> 8) ^ crcTable[(crc ^ b) & 255];
    check(~crc >>> 0 === u32(p + 14));
    files.set(name, data);
    p = start + size;
  }
  check(
    files.size >= 3 &&
      p + 22 <= a.length &&
      u32(p) === 0x02014b50 &&
      u32(a.length - 22) === 0x06054b50 &&
      u16(a.length - 12) === files.size &&
      u32(a.length - 6) === p,
  );
  return files;
}
export async function restore({ file, base, media, catalog, modal, cleanup, card, apply, error }) {
  check(file.size > 80 && file.size <= 22 * 1024 * 1024);
  const f = entries(new Uint8Array(await file.arrayBuffer()));
  const modern = f.has('profile-scout.json');
  check(modern || f.has('Look.json'));
  const doc = JSON.parse(text(f.get(modern ? 'profile-scout.json' : 'Look.json')));
  const style = modern ? doc?.look : doc;
  check(style && typeof style === 'object');
  const look = { ...base, ac: center(), bc: center() };
  const missing = [];
  for (const [k, n] of [
    ['prism', 5],
    ['theme', 2],
  ]) {
    check(
      Array.isArray(style[k]) &&
        style[k].length === n &&
        style[k].every((v) => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v)),
    );
    look[k] = style[k];
  }
  const font = doc.web?.font ?? style.font,
    effect = doc.web?.effect ?? style.effect;
  check(typeof font === 'string' && Object.hasOwn(fonts, font) && styles.includes(effect));
  look.font = font;
  look.effect = effect;
  for (const k of Object.keys(kinds)) {
    check(typeof style[k] === 'string' && /^[a-zA-Z0-9_-]{1,72}$/.test(style[k]));
    look[k] = catalog.get(style[k])?.kind === k ? style[k] : 'none';
    if (look[k] !== style[k]) missing.push(kinds[k]);
  }
  const rows = [];
  let retained = false;
  const discard = () => {
    if (!retained)
      for (const r of rows) {
        URL.revokeObjectURL(media.get(r.id)?.url);
        media.delete(r.id);
      }
  };
  try {
    for (const k of ['avatar', 'banner']) {
      const gif = f.has(k + '.gif');
      check(gif !== f.has(k + '.png'));
      const bytes = f.get(k + (gif ? '.gif' : '.png'));
      check(bytes.length >= 24);
      check(
        gif
          ? /^GIF8[79]a$/.test(text(bytes.subarray(0, 6)))
          : [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => b === bytes[i]),
      );
      const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length),
        w = gif ? v.getUint16(6, true) : v.getUint32(16),
        h = gif ? v.getUint16(8, true) : v.getUint32(20);
      check(
        w >= 16 &&
          h >= 16 &&
          w * h <= 6e6 &&
          Math.abs(w / h - (k === 'avatar' ? 1 : 20 / 7)) < 0.05,
      );
      const blob = new Blob([bytes], { type: gif ? 'image/gif' : 'image/png' }),
        id = 'import-' + crypto.randomUUID(),
        url = URL.createObjectURL(blob);
      const row = { id, w, h, name: 'Imported ' + k, local: true, blob };
      const ref = doc.art?.[k];
      if (typeof ref?.credit === 'string')
        row.credit = ref.credit.replace(/[\x00-\x1f]/g, ' ').slice(0, 400);
      for (const key of ['source', 'license'])
        if (typeof ref?.[key] === 'string' && /^https:\/\/[^\s<>"']{1,1200}$/.test(ref[key]))
          row[key] = ref[key];
      rows.push(row);
      media.set(id, { ...row, url });
      look[k] = id;
      const img = await photo(url);
      check(img.naturalWidth === w && img.naturalHeight === h);
    }
    modal(
      'Import look',
      '<div class="exportCard">' +
        card(look, true) +
        '</div><p>Use this artwork and styling with your current identity. Your profile text and wardrobe stay unchanged.</p>' +
        (missing.length ? '<p>Unavailable items · ' + esc(missing.join(', ')) + '</p>' : '') +
        '<button class="primary fill" id="applyZip">Use in Studio</button>',
      'narrow',
    );
    cleanup(discard);
    $('#applyZip').onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Saving both files…';
      try {
        await store(rows);
        if (btn.isConnected && $('#dialog').open) {
          retained = true;
          apply(look);
        }
      } catch (e) {
        error(e);
        btn.disabled = false;
      }
    };
  } catch (e) {
    discard();
    throw e;
  }
}
