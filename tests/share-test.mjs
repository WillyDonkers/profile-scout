import { chromium } from 'playwright-core';
import { createCanvas } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base = 'http://127.0.0.1:8789/';
const dir = 'qa/dev';
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: process.env.PROFILE_TEST_HEADED !== '1',
});
const ctx = () => browser.newContext({ viewport: { width: 1450, height: 935 } });
const author = await ctx(),
  visitor = await ctx(),
  errors = [],
  posts = [],
  keys = [];
for (const c of [author, visitor]) {
  c.setDefaultTimeout(20000);
  c.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)));
  c.on('request', (req) => {
    if (req.url().includes('/api/looks') && req.method() === 'POST')
      posts.push(req.postDataBuffer());
    if (
      keys.some(
        (k) => req.url().includes(k) || Object.values(req.headers()).some((v) => v.includes(k)),
      )
    )
      errors.push('Fragment leaked');
  });
}
const sender = await author.newPage(),
  main = await visitor.newPage();
const shot = (p, file) => p.screenshot({ path: dir + '/share-' + file + '.png' });
const click = (p, s) => p.locator(s).first().click();
const state = (p) =>
  p.evaluate(async () => {
    const db = await new Promise((ok, no) => {
      const q = indexedDB.open('scout-workshop-v1');
      q.onsuccess = () => ok(q.result);
      q.onerror = no;
    });
    const files = await new Promise((ok, no) => {
      const q = db.transaction('media').objectStore('media').getAllKeys();
      q.onsuccess = () => ok(q.result);
      q.onerror = no;
    });
    db.close();
    const items = { ...localStorage },
      library = JSON.parse(items['ps1.library'] || '[]');
    delete items['ps1.library'];
    return { items, library, files };
  });
const name = '[data-field="name"]',
  personal = 'Test River <3';
async function workshop(page) {
  await page.bringToFront();
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#grid button').catch(async (e) => {
    console.error(await page.title(), (await page.innerText('body')).slice(0, 100), errors);
    throw e;
  });
  await click(page, '[data-tab=studio]');
  await page.waitForSelector(name);
}
async function create(full = false) {
  await click(sender, '#share');
  await sender.waitForSelector('#recipient .card');
  assert(await sender.isChecked('[value=style]'));
  if (full) await click(sender, '[value=full]');
  assert.equal((await sender.innerText('#recipient')).includes(personal), full);
  await sender.selectOption('#expiry', '1');
  const before = posts.length;
  if (!full) {
    await shot(sender, 'dialog');
    for (const width of [360, 390, 414, 800, 801, 945, 1051, 1241, 1321]) {
      await sender.setViewportSize({ width, height: 820 });
      const overflow = await sender.evaluate(() =>
        ['#top', '#dialog', '#body'].filter((k) => {
          const e = document.querySelector(k);
          return e.scrollWidth > e.clientWidth + 1;
        }),
      );
      assert.deepEqual(overflow, [], width + ' overflow in ' + overflow);
      if (width === 390) await shot(sender, 'phone');
    }
    await sender.setViewportSize({ width: 1450, height: 935 });
  }
  assert.equal(posts.length, before);
  const response = sender
    .waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/looks'), {
      timeout: 26000,
    })
    .catch(() => null);
  await click(sender, '#createLink');
  await sender.waitForFunction(
    () =>
      document.querySelector('#createdLink') ||
      document.querySelector('#createLink')?.textContent === 'Try again',
    null,
    { timeout: 32000 },
  );
  if (!(await sender.locator('#createdLink').count()))
    throw Error(
      (await sender.innerText('#shareProgress')) + ' status ' + (await response)?.status(),
    );
  assert.equal((await response).status(), 201);
  assert.equal(posts.length, before + 1);

  const url = await sender.inputValue('#createdLink'),
    u = new URL(url);
  assert.equal(u.origin, new URL(base).origin);
  assert.equal(u.hash.length, 44);
  assert.equal(u.searchParams.get('look').length, 64);
  keys.push(u.hash.slice(1));
  const res = await sender.request.get(base + 'api/looks/' + u.searchParams.get('look'), {
    headers: { 'x-scout-share': '1' },
  });
  assert.equal(res.status(), 200);
  assert(res.headers()['cache-control'].includes('no-store'));
  const raw = await res.body();
  assert(!raw.includes(Buffer.from(personal)));
  const key = await crypto.subtle.importKey(
    'raw',
    Buffer.from(u.hash.slice(1), 'base64url'),
    'AES-GCM',
    false,
    ['decrypt'],
  );
  const bytes = Buffer.from(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: raw.subarray(0, 12) },
      key,
      raw.subarray(12),
    ),
  );
  assert.equal(bytes.includes(Buffer.from(personal)), full);
  assert(!bytes.includes(Buffer.from('private.png')));
  assert(!bytes.includes(Buffer.from('private.gif')));
  await click(sender, '#dismiss');
  return url;
}
async function open(url, fail = false) {
  const p = await visitor.newPage();
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#studio [data-field=name],.linkError');
  if (fail) assert(await p.isVisible('.linkError'));
  else {
    if (await p.isVisible('.linkError')) throw Error(await p.innerText('.linkError'));
    assert(!(await p.locator('#welcomeTour,#guideTour').count()));
    assert(await p.isVisible('#guestBar'));
    assert.equal(await p.innerText('#stash'), 'Save a copy');
  }
  return p;
}
try {
  await workshop(sender);
  await workshop(main);
  await main.fill(name, 'Private draft A');
  await click(main, '#stash');
  await click(main, '#doSave');
  await click(main, '[data-slot="1"]');
  await main.fill(name, 'My private B');
  await main.fill('[data-field=bio]', 'My own text');
  await main.waitForTimeout(200);
  const before = await state(main);
  assert.equal(before.library.length, 1);
  await sender.bringToFront();
  await sender.fill(name, personal);
  await sender.fill('[data-field=bio]', 'Profile test <b>example</b>');
  await sender.fill('[data-field=handle]', 'testhandle');
  await sender.fill('[data-field=message]', 'My test message');
  await sender.fill('[data-field=tag]', 'TEST');
  assert.equal(posts.length, 0);
  const first = await create();
  const styled = await open(first);
  assert.equal(await styled.inputValue(name), 'Display Name');
  assert.equal(await styled.inputValue('[data-field=bio]'), '');
  assert.equal(await styled.inputValue('[data-field=effect]'), 'Prism');
  assert((await styled.getAttribute('#mock .portrait img', 'src')).endsWith('face30.webp'));
  await click(styled, '[data-slot="1"]');
  await styled.fill(name, 'Temporary B');
  await click(styled, '[data-slot="0"]');
  await click(styled, '#privacyTab');
  assert(!(await styled.isVisible('#localControls')));
  await click(styled, '[data-tab=studio]');
  await styled.setInputFiles('#file', {
    name: 'temporary.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
  });
  await styled.waitForSelector('#mock .portrait img[src^="blob:"]');
  await click(styled, '[data-tab=library]');
  assert(!(await styled.locator('[data-restore]').count()));
  await styled.close();
  assert.deepEqual(await state(main), before);
  const small = await visitor.newPage();
  await small.setViewportSize({ width: 390, height: 844 });
  await small.goto(first, { waitUntil: 'domcontentloaded' });
  await small.waitForSelector('body.peek #mock .name');
  assert.equal(await small.textContent('#peek'), 'Edit in Studio');
  await shot(small, 'guest-phone');
  await click(small, '#peek');
  await small.waitForSelector('#stash');
  await small.close();
  assert.deepEqual(await state(main), before);
  console.log('Style-only passed, both regular drafts and storage unchanged');
  const canvas = createCanvas(730, 440),
    g = canvas.getContext('2d');
  g.fillStyle = '#71409c';
  g.fillRect(0, 0, 730, 440);
  g.fillStyle = '#a7ffe6';
  g.beginPath();
  g.arc(365, 220, 130, 0, Math.PI * 2);
  g.fill();
  await sender.bringToFront();
  await sender.setInputFiles('#file', {
    name: 'private.png',
    mimeType: 'image/png',
    buffer: canvas.toBuffer('image/png'),
  });
  await sender.waitForSelector('#mock .portrait img[src^="blob:"]');
  const gif = Buffer.from(
    'R0lGODlhAQABAIAAAAAAAP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQADAAAACwAAAAAAQABAAACAkQBACH5BAAMAAAALAAAAAABAAEAAAICBAEAOw==',
    'base64',
  );
  const f = sender.waitForEvent('filechooser');
  await click(sender, '[data-file=banner]');
  await (await f).setFiles({ name: 'private.gif', mimeType: 'image/gif', buffer: gif });
  await sender.waitForSelector('#mock .banner img[src^="blob:"]');
  const second = await create(true);
  const guest = await open(second);
  await shot(guest, 'guest');
  assert.equal(await guest.inputValue(name), personal);
  assert.equal(await guest.inputValue('[data-field=bio]'), 'Profile test <b>example</b>');
  assert.equal(await guest.inputValue('[data-field=message]'), 'My test message');
  assert(!(await guest.locator('#mock b:has-text("example")').count()));
  const images = await guest.evaluate(async () =>
    Promise.all(
      ['.portrait', '.banner'].map(async (k) => {
        const img = document.querySelector('#mock ' + k + ' img');
        await img.decode();
        const b = await (await fetch(img.src)).blob();
        return [b.type, img.naturalWidth, img.naturalHeight];
      }),
    ),
  );
  assert.deepEqual(images, [
    ['image/png', 512, 512],
    ['image/gif', 800, 280],
  ]);
  await guest.fill(name, 'New copy');
  await click(guest, '#motion');
  await guest.waitForSelector('dialog[open]');
  await guest.keyboard.press('Escape');
  await guest.waitForTimeout(250);
  assert.deepEqual(await state(main), before);
  await click(guest, '#stash');
  await guest.fill('#saveTitle', 'My guest test');
  await click(guest, '#doSave');
  await guest.waitForSelector('#keepTrying');
  const after = await state(main);
  assert.deepEqual(after.items, before.items);
  assert.deepEqual(after.library.slice(1), before.library);
  assert.equal(after.library[0].look.name, 'New copy');
  assert.equal(after.files.length, before.files.length + 2);
  assert(after.files.every((k) => k.startsWith('copy-')));
  await main.bringToFront();
  await main.waitForTimeout(180);
  assert.equal(await main.inputValue(name), 'My private B');
  await click(main, '[data-tab=library]');
  await main.getByText('My guest test', { exact: true }).waitFor();
  await click(main, '[data-share-saved]');
  assert(await main.isVisible('#createLink'));
  await click(main, '#dismiss');
  console.log('Full text, PNG, GIF and explicit Library copy passed');
  await guest.bringToFront();
  await click(guest, '#keepTrying');
  await click(guest, '#leaveGuest');
  await guest.waitForSelector('#library [data-restore]');
  await click(guest, '[data-tab=studio]');
  assert.equal(await guest.inputValue(name), 'My private B');
  await guest.close();
  for (const invalid of [second.split('#')[0], second.split('#')[0] + '#' + 'A'.repeat(43)])
    await (await open(invalid, true)).close();
  await sender.bringToFront();
  await click(sender, '#privacyTab');
  await sender.waitForSelector('[data-stop]');
  assert.equal(await sender.locator('[data-stop]').count(), 2);
  await shot(sender, 'privacy');
  await sender.setViewportSize({ width: 375, height: 824 });
  await shot(sender, 'privacy-phone');
  sender.on('dialog', (d) => d.accept());
  for (const count of [1, 0]) {
    await click(sender, '[data-stop]');
    await sender.waitForFunction(
      (n) => document.querySelectorAll('[data-stop]').length === n,
      count,
    );
  }
  await (await open(second, true)).close();
  await sender.reload({ waitUntil: 'domcontentloaded' });
  await sender.waitForSelector('#privacyHeading');
  assert.equal(await sender.textContent('#linkCount'), '0 active');
  await click(sender, '#privacySources');
  assert.equal(await sender.locator('[data-provider]').count(), 7);
  await click(sender, '#dismiss');
  await click(sender, '#eraseHistory');
  assert.equal(await sender.evaluate(() => localStorage.getItem('ps1.seen')), '[]');
  assert.deepEqual(errors, []);
  console.log('PASS · privacy controls, missing/wrong keys, revocation and mobile layout');
} finally {
  try {
    const left = await sender.evaluate(async () => {
      const items = JSON.parse(localStorage.getItem('ps1.shareIndex') || '[]');
      let count = 0;
      for (const i of items) {
        const r = await fetch('/api/looks/' + i.id, {
          method: 'DELETE',
          headers: { 'x-scout-share': '1', 'x-scout-revoke': i.revoke },
          referrerPolicy: 'origin',
        });
        if (!r.ok && r.status !== 404) count++;
      }
      return count;
    });
    if (left) console.log(left + ' synthetic test links awaiting 1h expiration');
  } finally {
    await browser.close();
  }
}
