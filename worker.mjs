import { links } from './links-worker.js';
export { SharedLook } from './links-worker.js';
// Anonymous read-only search. The only image URLs accepted are short-lived
// signed results from fixed source adapters. Never forward request headers.
const send = (value, status = 200, ttl = 0) =>
  Response.json(value, {
    status,
    headers: {
      'Cache-Control': ttl ? 'public, max-age=' + ttl : 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
const enc = new TextEncoder();
const clip = (v, n = 90) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f]/g, ' ')
        .trim()
        .slice(0, n)
    : '';
const query = (o) => new URLSearchParams(o).toString();
const base = 'https://genshin-db-api.vercel.app/api/v5/';
const sourceNames = ['wallhaven', 'safebooru', 'mangadex', 'genshin', 'konachan', 'openverse'];
const allowed =
  /^https:\/\/(?:w\.wallhaven\.cc\/full\/|th\.wallhaven\.cc\/lg\/|safebooru\.org\/(?:images|thumbnails)\/|s[1-9]\.anilist\.co\/file\/anilistcdn\/|uploads\.mangadex\.org\/covers\/|(?:act-webstatic|webstatic)\.hoyoverse\.com\/upload\/|img-os-static\.hoyolab\.com\/communityWeb\/upload\/|enka\.network\/ui\/UI_NameCardPic_|konachan\.net\/(?:image|data\/preview)\/|(?:live|farm\d+)\.staticflickr\.com\/\d+\/|upload\.wikimedia\.org\/wikipedia\/commons\/|api\.openverse\.org\/v1\/images\/)/;
function valid(url) {
  if (
    typeof url !== 'string' ||
    url.length > 1350 ||
    !allowed.test(url) ||
    /[?#\\\s]|%(?:2f|5c|2e|00|0d|0a)|\/\./i.test(url)
  )
    return false;
  try {
    return (
      new URL(url).href === url &&
      (/\.(?:jpg|jpeg|webp|png)$/i.test(url) || url.endsWith('/thumb/'))
    );
  } catch {
    return false;
  }
}
async function read(url, limit, body) {
  const resp = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      'User-Agent': 'ProfileScout/1.0 (https://scout.donkers.cc)',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(11000),
    body: body ? JSON.stringify(body) : undefined,
  });
  if (resp.status === 429) throw Error('rate');
  if (resp.status === 403 || resp.status === 401) throw Error('denied');
  if (!resp.ok || !resp.body || Number(resp.headers.get('content-length')) > limit)
    throw Error('Source unavailable');
  const parts = [];
  let total = 0;
  for await (const chunk of resp.body) {
    total += chunk.length;
    if (total > limit) throw Error('Size');
    parts.push(chunk);
  }
  return new Blob(parts, { type: resp.headers.get('content-type')?.split(';')[0] || '' });
}
const data = async (url, body) => JSON.parse(await (await read(url, 2400000, body)).text());
const tags = {
  venti: 'venti_(genshin_impact)',
  kazuha: 'kaedehara_kazuha',
  miku: 'hatsune_miku',
  gojo: 'gojou_satoru',
  xiao: 'xiao_(genshin_impact)',
  ayaka: 'kamisato_ayaka',
  childe: 'tartaglia_(genshin_impact)',
  lumine: 'lumine_(genshin_impact)',
  raiden: 'raiden_shogun',
  wanderer: 'wanderer_(genshin_impact)',
  aether: 'aether_(genshin_impact)',
  nezuko: 'kamado_nezuko',
  kakashi: 'hatake_kakashi',
  luffy: 'monkey_d._luffy',
  naruto: 'uzumaki_naruto',
  hutao: 'hu_tao',
};
for (const t of 'albedo alhaitham arlecchino bennett citlali cyno diluc diona faruzan fischl furina ganyu kaveh keqing lyney mavuika mona nahida neuvillette nilou paimon qiqi scaramouche tighnari wriothesley xianyun yoimiya zhongli'.split(
  ' ',
))
  tags[t] = t + '_(genshin_impact)';
async function search(provider, term, page) {
  const out = [];
  let more = false;
  const add = (name, source, full, thumb = full, w = 0, h = 0, credit = '') => {
    if (
      out.length >= 36 ||
      !valid(full) ||
      !/^https:\/\//.test(source) ||
      !Number.isInteger(w) ||
      !Number.isInteger(h) ||
      w < 0 ||
      h < 0 ||
      w > 10000 ||
      h > 10000 ||
      w * h > 25e6
    )
      return;
    out.push({
      name: clip(name) || 'Artwork',
      source,
      full,
      thumb: valid(thumb) ? thumb : full,
      w,
      h,
      credit: clip(credit, 160),
      provider,
    });
  };
  const normal =
    term
      .toLowerCase()
      .replace(/\b(genshin impact|genshin|portrait|fanart|avatar|pfp|banner|wallpaper)\b/g, ' ')
      .trim()
      .replace(/\s+/g, ' ') || term.toLowerCase();
  const gi =
    Object.hasOwn(tags, normal) && (tags[normal].includes('genshin') || normal === 'kazuha');
  if (provider === 'safebooru' || provider === 'konachan') {
    if (!/^[\p{L}\p{N}_.() '-]+$/u.test(normal) || normal.split(' ').some((t) => t.startsWith('-')))
      return { out, more };
    const safe = provider === 'safebooru';
    let tag = Object.hasOwn(tags, normal)
      ? tags[normal]
      : normal
          .split(' ')
          .map((t) => (Object.hasOwn(tags, t) ? tags[t] : t))
          .join(' ');
    if (
      /^(?:hatsune miku|kaedehara kazuha|hu tao|yae miko|raiden shogun|kamisato ayaka|genshin impact|honkai star rail)$/.test(
        normal,
      )
    )
      tag = normal.replaceAll(' ', '_');
    const url = safe
      ? 'https://safebooru.org/index.php?' +
        query({
          page: 'dapi',
          s: 'post',
          q: 'index',
          json: 1,
          tags: tag + ' rating:general',
          limit: 20,
          pid: page - 1,
        })
      : 'https://konachan.net/post.json?' + query({ page, limit: 20, tags: tag + ' rating:safe' });
    const results = await data(url);
    if (!Array.isArray(results)) return { out, more };
    more = results.length >= 20;
    for (const r of results.slice(0, 20)) {
      if (
        !/^\d{1,12}$/.test(r?.id) ||
        r.rating !== (safe ? 'general' : 's') ||
        (!safe && r.status !== 'active')
      )
        continue;
      const terms = clip(r.tags, 20000).split(' ');
      if (
        terms.some((t) =>
          /^(?:loli|shota|nude|underwear|nipples|see_through|panties|nsfw|bikini|explicit|sex|gore|blood|naked|swimsuit|lingerie|suggestive|cleavage|bondage|fetish|uncensored)$/.test(
            t,
          ),
        )
      )
        continue;
      const thumb = safe
        ? r.file_url
            ?.replace('/images/', '/thumbnails/')
            .replace(/\/([a-f0-9]{32,64})\.\w+$/, '/thumbnail_$1.jpg')
        : r.preview_url;
      const dest = safe
        ? 'https://safebooru.org/index.php?page=post&s=view&id=' + r.id
        : 'https://konachan.net/post/show/' + r.id;
      const name = normal.replaceAll('_', ' ') + ' · ' + r.id;
      add(
        name,
        dest,
        r.file_url,
        thumb,
        r.width,
        r.height,
        clip(r.artist) ||
          (/https:\/\/www.pixiv.net\/(?:en\/)?artworks\/\d+/.test(r.source) ? r.source : ''),
      );
    }
  } else if (provider === 'wallhaven') {
    const d = await data(
      'https://wallhaven.cc/api/v1/search?' +
        query({ q: gi ? normal + ' genshin' : term, purity: '100', page }),
    );
    more = page < d?.meta?.last_page;
    for (const r of (d.data || []).slice(0, 24))
      if (r?.purity === 'sfw' && /^[a-z0-9]{6}$/.test(r.id))
        add(
          'Wallpaper · ' + r.id,
          'https://wallhaven.cc/w/' + r.id,
          r.path,
          r.thumbs?.large,
          r.dimension_x,
          r.dimension_y,
        );
  } else if (provider === 'mangadex') {
    const d = await data(
      'https://api.mangadex.org/manga?' +
        query({
          title: term,
          'includes[]': 'cover_art',
          'contentRating[]': 'safe',
          limit: 20,
          offset: (page - 1) * 20,
        }),
    );
    more = 20 * page < Math.min(d.total, 10000);
    for (const r of (d.data || []).slice(0, 20)) {
      const a = r?.attributes,
        cover = r?.relationships?.find((o) => o.type === 'cover_art')?.attributes?.fileName;
      if (
        a?.contentRating !== 'safe' ||
        !/^[\da-f-]{36}$/.test(r.id) ||
        !/^[\da-f-]{36}\.(?:png|jpe?g|webp)$/.test(cover)
      )
        continue;
      const src = 'https://uploads.mangadex.org/covers/' + r.id + '/' + cover;
      add(
        a.title?.en || Object.values(a.title || {})[0],
        'https://mangadex.org/title/' + r.id,
        src,
        src + '.256.jpg',
      );
    }
  } else if (provider === 'genshin' && page === 1) {
    const link = base + 'characters?' + query({ query: normal }),
      c = await data(link);
    if (c?.name) {
      for (const k of ['hoyolab-avatar', 'cover1', 'cover2'])
        add(c.name, link, c.images?.[k], undefined, 0, 0, 'HoYoverse · genshin-db');
      const dest = base + 'namecards?' + query({ query: c.name });
      const b = await data(dest).catch(() => null),
        file = b?.images?.filename_background;
      if (
        /^UI_NameCardPic_\w+_P$/.test(file) &&
        b.name?.toLowerCase().startsWith(c.name.toLowerCase() + ':')
      )
        add(
          b.name,
          dest,
          'https://enka.network/ui/' + file + '.jpg',
          undefined,
          0,
          0,
          'HoYoverse · genshin-db / Enka',
        );
    }
  } else if (provider === 'openverse') {
    const d = await data(
      'https://api.openverse.org/v1/images/?' +
        query({
          q: term,
          page,
          page_size: 20,
          source: 'flickr,wikimedia',
          mature: 'false',
          extension: 'jpg,png',
          license: 'by,by-sa,cc0,pdm',
        }),
    );
    more = page < d?.page_count;
    for (const r of (d.results || []).slice(0, 20))
      if (
        r?.mature === false &&
        /^[a-f0-9-]{36}$/.test(r.id) &&
        ['by', 'by-sa', 'cc0', 'pdm'].includes(r.license)
      )
        add(
          r.title,
          'https://openverse.org/image/' + r.id + '/',
          r.url,
          'https://api.openverse.org/v1/images/' + r.id + '/thumb/',
          r.width || 0,
          r.height || 0,
          [r.creator, r.license.toUpperCase(), r.license_version].filter(Boolean).join(' · '),
        );
  }
  return { out, more: !!more };
}
const hex = (a) => Array.from(new Uint8Array(a), (v) => v.toString(16).padStart(2, '0')).join('');
async function serve(request, env, ctx) {
  const u = new URL(request.url),
    p = u.searchParams;
  if (u.pathname === '/api/looks' || u.pathname.startsWith('/api/looks/'))
    return links(request, env);
  if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (
    request.method !== 'GET' ||
    request.url.length > 3200 ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return send({ error: 'Unsupported request' }, 403);
  if (!env.IMAGE_SECRET) return send({ error: 'Search unavailable' }, 503);
  const photo = u.pathname === '/api/image';
  if (!photo && u.pathname !== '/api/search') return send({}, 404);
  const limit = photo ? env.MEDIA_LIMIT : env.SEARCH_LIMIT;
  if (
    limit &&
    !(await limit.limit({ key: request.headers.get('CF-Connecting-IP') || 'test' })).success
  )
    return send({ error: 'Please slow down' }, 429);
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(env.IMAGE_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  const cache = caches.default;
  if (photo) {
    const src = p.get('url'),
      sig = p.get('sig'),
      until = p.get('until');
    if (
      !valid(src) ||
      !/^(\d{10})$/.test(until) ||
      Number(until) < Date.now() / 1000 ||
      !/^[a-f0-9]{64}$/.test(sig) ||
      !(await crypto.subtle.verify(
        'HMAC',
        key,
        Uint8Array.from(sig.match(/../g), (s) => parseInt(s, 16)),
        enc.encode(until + ':' + src),
      ))
    )
      return send({}, 403);
    const cacheKey = new Request(u.origin + '/api/image?' + query({ url: src }));
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
    const blob = await read(src, 20 * 1024 * 1024);
    if (!/^image\/(webp|gif|png|jpeg)$/.test(blob.type)) throw Error('Invalid media');
    const response = new Response(blob, {
      headers: {
        'Content-Type': blob.type,
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  }
  const prov = p.get('provider'),
    term = p.get('q')?.trim(),
    page = Number(p.get('page'));
  if (
    !sourceNames.includes(prov) ||
    !term ||
    term.length > 80 ||
    /[\x00-\x1f]/.test(term) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 500
  )
    return send({}, 400);
  const id = new Request(u.origin + '/api/search?' + query({ provider: prov, q: term, page }));
  const hit = await cache.match(id);
  if (hit) return hit;
  const { out, more } = await search(prov, term, page);
  const until = (Math.floor(Date.now() / 3600000) + 24) * 3600;
  const sign = async (url) =>
    '/api/image?' +
    query({
      url,
      until,
      sig: hex(await crypto.subtle.sign('HMAC', key, enc.encode(until + ':' + url))),
    });
  const items = await Promise.all(
    out.map(async (r) => ({
      ...r,
      id: 'art-' + hex(await crypto.subtle.digest('SHA-256', enc.encode(r.full))),
      full: await sign(r.full),
      thumb: await sign(r.thumb),
    })),
  );
  const response = send({ items, more }, 200, 300);
  ctx.waitUntil(cache.put(id, response.clone()));
  return response;
}
export default {
  async fetch(request, env, ctx) {
    try {
      return await serve(request, env, ctx);
    } catch (err) {
      if (err?.message === 'rate') return send({ error: 'Source is cooling down' }, 429);
      if (err?.message === 'denied') return send({ error: 'Source unavailable' }, 403);
      return send({ error: 'Source unavailable' }, 502);
    }
  },
};
