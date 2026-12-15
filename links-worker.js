import { DurableObject } from 'cloudflare:workers';

const limit = 21 * 1024 * 1024,
  chunk = 512 * 1024;
const hours = [1, 24, 168];
const secure = {
  'Cache-Control': 'private, no-store, no-transform',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
};
const reply = (body, status = 200) => Response.json(body, { status, headers: secure });
const unavailable = () => reply({ error: 'Link unavailable' }, 404);
const hex = (b) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('');
const digest = async (token) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
const tokenPattern = /^[a-f0-9]{64}$/;

export async function links(request, env) {
  const u = new URL(request.url),
    method = request.method;
  const create = u.pathname === '/api/looks' && method === 'POST';
  const match = /^\/api\/looks\/([a-f0-9]{64})$/.exec(u.pathname);
  if (!env.LOOKS) return reply({ error: 'Sharing is unavailable.' }, 503);
  if (u.search || (!create && (!match || !['GET', 'DELETE'].includes(method))))
    return unavailable();
  if (
    request.headers.get('x-scout-share') !== '1' ||
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    (method !== 'GET' && request.headers.get('origin') !== u.origin)
  )
    return reply({}, 403);
  if (create) {
    const length = Number(request.headers.get('content-length'));
    if (
      request.headers.get('content-type') !== 'application/octet-stream' ||
      request.headers.has('content-encoding') ||
      !hours.includes(Number(request.headers.get('x-scout-hours')))
    )
      return reply({}, 400);
    if (!Number.isSafeInteger(length) || length < 80 || length > limit) return reply({}, 413);
  }
  if (method === 'DELETE' && !tokenPattern.test(request.headers.get('x-scout-revoke') || ''))
    return reply({}, 403);
  const limiter = create ? env.LINK_WRITES : env.LINK_READS;
  if (
    limiter &&
    !(await limiter.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })).success
  )
    return reply({}, 429);
  let id;
  try {
    id = create ? env.LOOKS.newUniqueId() : env.LOOKS.idFromString(match[1]);
  } catch {
    return unavailable();
  }
  return env.LOOKS.get(id).fetch(request);
}

// One random object per share. Only the client receives the decryption key.
// Chunks are bounded to keep each SQLite value well inside the row limit.
export class SharedLook extends DurableObject {
  async fetch(request) {
    const storage = this.ctx.storage,
      sql = storage.sql;
    if (request.method === 'POST') {
      const hoursRequested = Number(request.headers.get('x-scout-hours'));
      const raw = await request.arrayBuffer();
      if (!hours.includes(hoursRequested) || raw.byteLength > limit || raw.byteLength < 80)
        return reply({}, 400);
      const revoke = hex(crypto.getRandomValues(new Uint8Array(32)));
      const revokeHash = await digest(revoke);
      const until = Date.now() + hoursRequested * 3600000;
      await storage.setAlarm(until);
      storage.transactionSync(() => {
        sql.exec(
          'CREATE TABLE meta(expiry INTEGER NOT NULL, digest TEXT NOT NULL, size INTEGER NOT NULL)',
        );
        sql.exec('INSERT INTO meta VALUES(?,?,?)', until, revokeHash, raw.byteLength);
        sql.exec('CREATE TABLE payload(n INTEGER PRIMARY KEY, bytes BLOB NOT NULL)');
        for (let i = 0; i < raw.byteLength; i += chunk) {
          sql.exec(
            'INSERT INTO payload VALUES(?,?)',
            i / chunk,
            raw.slice(i, Math.min(i + chunk, raw.byteLength)),
          );
        }
      });
      return reply({ id: this.ctx.id.toString(), revoke, until }, 201);
    }
    if (
      !sql.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'").toArray()
        .length
    )
      return unavailable();
    const meta = sql.exec('SELECT * FROM meta').one();
    if (meta.expiry <= Date.now()) {
      await storage.deleteAll();
      return unavailable();
    }
    if (request.method === 'DELETE') {
      const secret = request.headers.get('x-scout-revoke') || '';
      if (!tokenPattern.test(secret) || (await digest(secret)) !== meta.digest)
        return reply({}, 403);
      await storage.deleteAll();
      return reply({ revoked: true });
    }
    if (request.method !== 'GET' || meta.size < 80 || meta.size > limit) return unavailable();
    const bytes = new Uint8Array(meta.size);
    let offset = 0;
    for (const row of sql.exec('SELECT n,bytes FROM payload ORDER BY n')) {
      if (row.n * chunk !== offset || offset + row.bytes.byteLength > meta.size)
        return unavailable();
      bytes.set(new Uint8Array(row.bytes), offset);
      offset += row.bytes.byteLength;
    }
    if (offset !== meta.size) return unavailable();
    return new Response(bytes, {
      headers: {
        ...secure,
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment',
        'X-Scout-Until': String(meta.expiry),
      },
    });
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
