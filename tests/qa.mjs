import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import fs from 'node:fs';
const url = 'http://127.0.0.1:8789/';

const folder = 'qa/dev';
fs.mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: process.env.PROFILE_TEST_HEADED !== '1',
});
const page = await browser.newPage({ viewport: { width: 1512, height: 1000 } });
page.setDefaultTimeout(10500);
const log = [],
  errors = [],
  bad = [],
  writes = [];
page.on('request', (req) => {
  const u = new URL(req.url());
  if (u.origin === new URL(url).origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method()))
    writes.push(req.method() + ' ' + u.pathname);
});
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log(e.message.slice(0, 140));
});
page.on('console', (msg) => {
  if (msg.type() === 'error' && log.length < 4) log.push(msg.text().slice(0, 115));
});
page.on('response', (r) => {
  if (r.status() >= 400)
    bad.push([r.status(), new URL(r.url()).hostname, new URL(r.url()).pathname.slice(0, 46)]);
});
const q = (s) => page.locator(s).first(),
  click = async (s) => q(s).click(),
  visible = async (s) => q(s).waitFor();
const shot = async (name) => {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(450);
  await page.screenshot({ path: folder + '/' + name + '.png' });
};
const resize = async (width, height) => {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
};
const close = () => click('#dismiss');
const pin = async (n) => {
  await click('[data-tray-pin]');
  await page
    .locator('.traySize')
    .filter({ hasText: n + '/3' })
    .waitFor();
};
const check = async () =>
  assert(
    await page.evaluate(
      () =>
        document.body.scrollWidth <= innerWidth &&
        document.documentElement.scrollWidth <= innerWidth,
    ),
    'Page overflows',
  );
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await visible('.tile');
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.tile').count(), 31);
  assert.equal(await q('.tile').getAttribute('data-id'), 'face30');
  await check();
  await shot('gallery');
  await click('[data-kind=banner]');
  await shot('banners');
  await click('[data-kind=avatar]');
  await click('.tile[data-id=face10] .shot');
  await click('#auto');
  await click('#edit');
  await click('#plus');
  await shot('crop');
  await click('#useCrop');
  await pin(1);
  await pin(1);
  await click('#browse');
  await visible('#products button');
  await shot('shop');
  await click('#products button');
  await click('#pick');
  await pin(2);
  await click('[data-kind=banner]');
  await click('.tile[data-id=sky8] .shot');
  await pin(3);
  await shot('pinned');
  await click('.tile[data-id=sky6] .shot');
  await click('[data-tray-pin]');
  await visible('[data-action=replace-1]');
  await click('[data-action=close]');
  await click('[data-tray-open]');
  await shot('compare');
  await click('[data-action=review]');
  await visible('#traySummary');
  await shot('judgment');
  await click('[data-action=Chat]');
  await click('[data-action=square]');
  await shot('chat');
  await click('[data-action=use-2]');
  await visible('#studio');
  await shot('studio');
  await click('#match');
  await page.waitForTimeout(330);
  await page.locator('[data-field=name]').fill('River');
  await click('[data-shop=plate]');
  await click('#products button');
  await click('#pick');
  await click('[data-shop=frame]');
  await click('#products button');
  await click('#pick');
  await click('[data-shop=fx]');
  await click('#products button');
  await click('#pick');
  await click('#check');
  await click('#measure');
  await page.waitForFunction(
    () =>
      document.querySelector('.overlayScan') ||
      document.querySelector('#overlayTest')?.textContent.includes('could not'),
    null,
    { timeout: 30000 },
  );
  assert.equal(await page.locator('.overlayScan').count(), 1);
  console.log('overlap', await q('#overlayTest > p').innerText());
  await shot('overlay');
  await close();
  await click('[data-act=expand]');
  await page.waitForTimeout(1000);
  await shot('effect');
  console.log(
    'cosmetics',
    await page
      .locator('#full img')
      .evaluateAll((els) => els.map((i) => [i.className, i.naturalWidth])),
  );
  await close();
  await click('#commit');
  await click('#doSave');
  await click('[data-tab=library]');
  await visible('[data-restore]');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await visible('[data-restore]');
  await click('[data-tab=art]');
  await visible('.tile');
  assert.equal(await q('.traySize').innerText(), '3/3');
  assert.equal(await q('#mock .name').innerText(), 'River');
  await click('[data-tab=studio]');
  await click('#export');
  let wait = page.waitForEvent('download');
  await click('#download');
  const zip = unzipSync(fs.readFileSync(await (await wait).path()));
  assert(zip['avatar.png'] && zip['banner.png'] && zip['Read me.txt']);
  console.log('zip', Object.keys(zip));
  const gif = Buffer.from(
    'R0lGODlhAQABAIAAAAAAAP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQADAAAACwAAAAAAQABAAACAkQBACH5BAAMAAAALAAAAAABAAEAAAICBAEAOw==',
    'base64',
  );
  await click('[data-tab=art]');
  assert.equal(await q('[data-kind=banner]').getAttribute('aria-pressed'), 'true');
  await click('[data-kind=avatar]');
  await click('[data-tab=studio]');
  await page.setInputFiles('#file', { name: 'test.gif', mimeType: 'image/gif', buffer: gif });
  await page.waitForFunction(() =>
    document.querySelector('#mock .portrait img').src.startsWith('blob:'),
  );
  await click('#export');
  wait = page.waitForEvent('download');
  await click('#download');
  const loop = unzipSync(fs.readFileSync(await (await wait).path()))['avatar.gif'];
  assert(loop);
  fs.writeFileSync(folder + '/test.gif', loop);
  await click('[data-act=undo]');
  await resize(1366, 768);
  await click('[data-tab=art]');
  await check();
  await shot('laptop');
  await resize(390, 844);
  await check();
  await shot('phone');
  await click('.tile .shot');
  await shot('phonePreview');
  await check();
  await click('[data-tray-open]');
  await shot('phoneCompare');
  await click('[data-action=close]');
  await click('#peek');
  await click('[data-tab=studio]');
  await check();
  await shot('phoneStudio');
  await resize(1512, 1000);
  await click('[data-tab=art]');
  await page.locator('#term').fill('kazuha');
  await page.locator('#term').press('Enter');
  await page.waitForTimeout(4900);
  await shot('search');
  console.log(
    'search results',
    await page
      .locator('#grid img')
      .evaluateAll((nodes) => [nodes.length, nodes.filter((i) => i.naturalWidth).length]),
  );
  const loaded = page.locator('.tile:not([hidden]) .shot');
  if (await loaded.count()) {
    await loaded.first().click();
    await page.waitForTimeout(2900);
    await shot('original');
    console.log('original', await q('#quality').innerText());
  }
  await click('#sourceInfo');
  console.log('sources', (await q('#body').innerText()).slice(0, 320));
  await close();
  await page.locator('#term').fill('frieren');
  await page.locator('#source').selectOption('anilist');
  await page.waitForTimeout(3300);
  await shot('ani');
  console.log('AniList', await q('#count').innerText());
  if (await page.locator('.tile:not([hidden])').count()) {
    await click('.tile:not([hidden]) .shot');
    await page.waitForTimeout(2200);
    console.log('AniList original', await q('#quality').innerText());
  }
  assert.equal(writes.length, 0, 'Unexpected change sent to the site');
  console.log('No uploads or profile writes to the site');
  assert(!errors.length);
} catch (e) {
  await shot('failed');
  console.error(String(e).slice(0, 500));
  process.exitCode = 1;
} finally {
  console.log({ log, errors, bad: bad.slice(0, 6) });
  await browser.close();
}
