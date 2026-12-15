const ani =
  'query Scout($q:String!,$page:Int!){p:Page(page:$page,perPage:12){pageInfo{hasNextPage}characters(search:$q){id name{full}image{large medium}media(perPage:3,sort:POPULARITY_DESC){nodes{isAdult}}}}s:Page(page:$page,perPage:8){pageInfo{hasNextPage}media(type:ANIME,search:$q,isAdult:false){id isAdult title{romaji english}coverImage{extraLarge medium}bannerImage}}}';

// Use the public CORS API without credentials. Results are restricted to
// AniList artwork paths and non-adult works before entering the grid.
export const animeArt = (s) =>
  typeof s === 'string' &&
  /^https:\/\/s[1-9]\.anilist\.co\/file\/anilistcdn\/(?:character\/(?:medium|large)|media\/anime\/(?:cover\/(?:small|medium|large|extraLarge)|banner))\/[a-zA-Z0-9_-]{1,125}\.(?:jpg|jpeg|png|webp)$/.test(
    s,
  );
export async function anime(q, page) {
  const r = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: ani, variables: { q, page } }),
    signal: AbortSignal.timeout(10500),
  });
  if (!r.ok) throw Error(r.status === 429 ? 'Cooling down' : 'Unavailable');
  const { data } = await r.json();
  if (!Array.isArray(data?.p?.characters) || !Array.isArray(data?.s?.media))
    throw Error('Unavailable');
  const items = [];
  async function add(group, id, name, full, thumb = full) {
    if (!Number.isSafeInteger(id) || id <= 0 || !animeArt(full) || typeof name !== 'string') return;
    const bytes = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(full)),
    );
    const key = Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('');
    items.push({
      id: 'art-' + key,
      provider: 'anilist',
      credit: 'AniList',
      name: name.slice(0, 80),
      source: 'https://anilist.co/' + group + '/' + id,
      full,
      thumb: animeArt(thumb) ? thumb : full,
    });
  }
  for (const c of data.p.characters.slice(0, 12)) {
    const shows = c?.media?.nodes;
    if (Array.isArray(shows) && shows.length && shows.every((s) => s?.isAdult === false))
      await add('character', c.id, c.name?.full, c.image?.large, c.image?.medium);
  }
  for (const a of data.s.media.slice(0, 8))
    if (a?.isAdult === false) {
      const title = a.title?.english || a.title?.romaji;
      await add('anime', a.id, title, a.coverImage?.extraLarge, a.coverImage?.medium);
      await add('anime', a.id, title, a.bannerImage);
    }
  return { items, more: !!(data.p.pageInfo?.hasNextPage || data.s.pageInfo?.hasNextPage) };
}
