import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const url = 'http://127.0.0.1:8789/';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(8000);
const look = async () => page.locator('#mock .portrait img').getAttribute('src');
const studio = async (avatar) => {
  await page.locator('#motion').waitFor();
  assert.equal(await look(), avatar);
  assert.equal(await page.locator('.slotImage[data-edit=avatar] img').getAttribute('src'), avatar);
};
const seed = async (state) => {
  await page.evaluate((data) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('ps1.')) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(data)) localStorage.setItem('ps1.' + k, JSON.stringify(v));
  }, state);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#mock .name').waitFor();
};
const get = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem('ps1.' + key)), k);
const cat = '/art/face30.webp',
  portrait = '/art/face8.webp',
  blank = 'https://cdn.discordapp.com/embed/avatars/0.png';
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await look(), blank);
  await page.click('#examples');
  await page.click('[data-suggest="0"]');
  const example = await get('trying');
  assert.equal(example.avatar, 'face30');
  const old = { ...example, avatar: 'face8' };
  const mine = { ...old, name: 'Kept', bio: 'A custom draft', ac: [0.51, 0.48, 0.86] };
  const a = { look: old, undo: [mine], redo: [] },
    b = { look: mine, undo: [], redo: [old] };
  const library = [{ title: 'Original', look: old }],
    tray = [old],
    refs = [old, mine];
  await seed({
    workshop: { slot: 0, slots: [a, b] },
    draft: old,
    prefs: { tab: 'studio' },
    library,
    tray,
    refs,
  });
  console.log('Restored Studio', await look());
  await studio(cat);
  const saved = await get('workshop');
  assert.equal(saved.slots[0].look.avatar, 'face30');
  assert.deepEqual(saved.slots[0].undo, a.undo);
  assert.deepEqual(saved.slots[1], b);
  assert.deepEqual(await get('library'), library);
  assert.deepEqual(await get('tray'), tray);
  assert.deepEqual(await get('refs'), refs);
  await page.click('[data-slot="1"]');
  await studio(portrait);
  assert.equal(await page.inputValue('[data-field=name]'), 'Kept');
  await page.click('#useMoonwatch');
  await studio(cat);
  assert.equal(await page.inputValue('[data-field=name]'), 'Kept');
  await page.click('[data-act=undo]');
  await studio(portrait);
  await seed({ draft: old, trying: old });
  assert.equal(await look(), cat);
  await page.click('[data-tab=studio]');
  await studio(cat);
  await page.reload();
  await studio(cat);
  await seed({ draft: { ...old, ac: [0.5, 0.48, 0.9] }, prefs: { tab: 'studio' } });
  await studio(portrait);
  await seed({});
  assert.equal(await look(), blank);
  await page.click('[data-tab=studio]');
  await studio(cat);
  await page.reload();
  await studio(cat);
  await page.locator('#mock .portrait img').evaluate((i) => i.decode());
  const folder = 'qa/dev';
  fs.mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: folder + '/studio-start.png' });
  await page.click('[data-slot="1"]');
  await studio(blank);
  await page.click('[data-slot="0"]');
  await studio(cat);
  await page.click('#blankDraft');
  await studio(blank);
  await page.reload();
  await studio(blank);
  await page.click('#fresh');
  await studio(cat);
  await page.click('[data-tab=library]');
  await page.click('[data-tab=studio]');
  await studio(cat);
  await seed({ library });
  await page.click('[data-tab=library]');
  await page.click('[data-restore="0"]');
  await page.reload();
  await studio(portrait);
  assert.deepEqual(errors, []);
  console.log(
    'PASS · Studio starter, migration, custom draft, undo, library, pins, blank slot, reset, reload',
  );
} finally {
  await browser.close();
}
