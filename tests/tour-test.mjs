import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base = 'http://127.0.0.1:8789/';
const dir = 'qa/dev';
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.PROFILE_TEST_BROWSER || 'chrome',
  headless: process.env.PROFILE_TEST_HEADED !== '1',
});
let p;
const errors = [],
  writes = [];
async function begin(width, height) {
  if (p) await p.close();
  p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (!['GET', 'OPTIONS', 'HEAD'].includes(r.method())) writes.push(r.method());
  });
  await p.goto(base, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#takeTour');
  await p.evaluate(() => document.fonts.ready);
}
const click = (s) => p.locator(s).first().click();
const shot = async (f) => {
  await p.waitForTimeout(200);
  await p.screenshot({ path: dir + '/tour-' + f + '.png' });
};
const state = () =>
  p.evaluate(() => {
    const data = { ...localStorage };
    delete data['ps1.tour'];
    return data;
  });
const tour = () => p.evaluate(() => localStorage.getItem('ps1.tour'));
const check = async (i) => {
  assert((await p.innerText('#guideCount')).includes(i + ' '));
  const bounds = await p.evaluate(() => {
    const a = document.querySelector('.guidePanel'),
      b = document.querySelector('.guideLight'),
      r = a.getBoundingClientRect(),
      s = b.getBoundingClientRect(),
      fallback = document.querySelector('#guideTour').classList.contains('guideCenter');
    return {
      fits:
        r.x >= 0 &&
        r.y >= 0 &&
        r.right <= innerWidth + 0.5 &&
        r.bottom <= innerHeight + 0.5 &&
        a.scrollWidth <= a.clientWidth + 1,
      overlap:
        !fallback && r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top,
      fallback,
    };
  });
  assert(bounds.fits && !bounds.overlap, 'tour step ' + i + ' ' + JSON.stringify(bounds));
  if (bounds.fallback && p.viewportSize().height > 650)
    console.log('Centered at ' + p.viewportSize().width + ' step ' + i);
};
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [812, 375],
    [820, 800],
  ]) {
    await begin(width, height);
    const s = await state();
    assert(await p.isVisible('#help'));
    assert(
      await p.evaluate(() => document.querySelector('#top').scrollWidth <= innerWidth + 1),
      'Header overflow ' + width,
    );
    if (width === 390 || width === 1440) await shot(width + '-intro');
    assert(
      await p.evaluate(
        () =>
          document.querySelector('#welcomeTour').scrollWidth <=
          document.querySelector('#welcomeTour').clientWidth + 1,
      ),
    );
    await click('#takeTour');
    for (let i = 1; i <= 5; i++) {
      await check(i);
      if (width === 390 || width === 1440) await shot(width + '-' + i);
      if (i === 3) {
        await click('#tourBack');
        await check(2);
        await p.keyboard.press('ArrowRight');
        await check(3);
      }
      await click('#tourNext');
    }
    assert(!(await p.isVisible('#guideTour')));
    assert(!(await p.isVisible('#welcomeTour')));
    assert.equal(await tour(), '"finished"');
    assert.deepEqual(await state(), s);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.tile');
    assert(!(await p.isVisible('#welcomeTour')));
    await click('#help');
    await click('#guideReplay');
    await click('#skipTour');
    console.log(width + 'px · tour, keyboard, back, completion, reload, Help passed');
  }
  await begin(1320, 870);
  assert(await p.isVisible('#accountNotice'));
  assert.match(await p.innerText('#accountNotice'), /No sign-in required/);
  await click('#hideNotice');
  await click('#skipIntro');
  assert.equal(await tour(), '"skipped"');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.tile');
  assert(!(await p.isVisible('#welcomeTour')));
  assert(!(await p.isVisible('#accountNotice')));
  await click('#privacyTab');
  assert((await p.innerText('#privacyPage')).includes('Account safety'));
  await click('[data-tab=studio]');
  assert((await p.innerText('.safetyHint')).includes('passwords'));
  await p.fill('[data-field=name]', 'Keep this draft');
  await click('[data-tray-pin]');
  await click('#stash');
  await click('#doSave');
  const before = await state();
  await click('#help');
  await click('#guideReplay');
  await click('#tourNext');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#guideTour', { state: 'detached' });
  assert.deepEqual(await state(), before);
  await click('[data-tab=library]');
  await click('#help');
  await click('#guideReplay');
  await click('#skipTour');
  assert(await p.isVisible('#library'));
  await click('[data-tab=art]');
  await click('.tile[data-id=face10] .shot');
  const preview = await state();
  await click('#help');
  await click('#guideReplay');
  await click('#tourNext');
  await click('#skipTour');
  assert.deepEqual(await state(), preview);
  assert((await p.getAttribute('#mock .portrait img', 'src')).endsWith('face10.webp'));
  await p.evaluate(() => localStorage.removeItem('ps1.tour'));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.tile');
  assert(!(await p.isVisible('#welcomeTour')));
  assert.deepEqual(errors, []);
  assert.deepEqual(writes, []);
  console.log(
    'PASS · first-run skip, returning users, Help replay, Escape, trial, drafts, pins, Library, no server writes',
  );
} catch (e) {
  if (p) await shot('issue');
  throw e;
} finally {
  await browser.close();
}
