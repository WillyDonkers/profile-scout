import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import assert from 'node:assert/strict';
const url = 'http://127.0.0.1:8789/';
const folder = 'qa/dev';
fs.mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: process.env.PROFILE_TEST_HEADED !== '1',
});
const page = await browser.newPage({ viewport: { width: 1500, height: 980 } }),
  errors = [];
page.setDefaultTimeout(8500);
const q = (s) => page.locator(s).first(),
  click = (s) => q(s).click(),
  close = () => click('#dismiss');
const screen = async (n) => {
  await page.waitForTimeout(380);
  await page.screenshot({ path: folder + '/' + n + '.png' });
};
page.on('pageerror', (e) => {
  console.log(e.message);
  errors.push(e.message);
});
page.on('request', (r) => {
  if (r.url().startsWith(url) && r.method() !== 'GET') errors.push(r.method());
});
const fill = (s, v) => q(s).fill(v);
const open = async () => {
  await click('#motion');
  await q('#knobs button').waitFor();
};
const check = async () =>
  assert(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('#body').scrollWidth <=
          document.querySelector('#body').clientWidth + 1,
    ),
  );
async function render(k) {
  await click('[data-track="' + k + '"]');
  await click('#render');
  await q('#useLoop').waitFor({ timeout: 70000 });
  console.log('rendered', k, await q('#job').innerText());
  await screen('loop-' + k);
  await click('#useLoop');
  await q('#studio').waitFor();
}
async function exportZip(priv) {
  await click('#export');
  if (priv) await click('#personal');
  const wait = page.waitForEvent('download', { timeout: 40000 });
  await click('#download');
  return fs.readFileSync(await (await wait).path());
}
try {
  await page.goto(url);
  await q('#examples').waitFor();
  assert((await q('#mock .portrait img').getAttribute('src')).endsWith('/avatars/0.png'));
  await click('#defaults');
  await click('[data-default=discord4]');
  await page.reload();
  await q('#examples').waitFor();
  assert((await q('#mock .portrait img').getAttribute('src')).endsWith('/avatars/4.png'));
  await click('#examples');
  await screen('examples');
  await click('[data-suggest="0"]');
  await q('#mock .portrait img[src="/art/face30.webp"]').waitFor();
  await click('#commit');
  await fill('[data-field=name]', 'Test-Identity');
  await fill('[data-field=bio]', 'Private content');
  await click('[data-slot="1"]');
  await fill('[data-field=name]', 'Second');
  await page.reload();
  await q('#motion').waitFor();
  assert.equal(await q('[data-field=name]').inputValue(), 'Second');
  await click('[data-act=undo]');
  assert.equal(await q('[data-field=name]').inputValue(), 'Display Name');
  await click('[data-slot="0"]');
  assert.equal(await q('[data-field=name]').inputValue(), 'Test-Identity');
  await click('#suggest');
  await click('#generate');
  await q('.picks').waitFor();
  await screen('matches');
  await close();
  await click('#extras');
  await page.getByText('Mix two looks', { exact: true }).click();
  await q('#mixLook .card').waitFor();
  await close();
  await open();
  await screen('motion');
  await check();
  await q('#scrub').press('Home');
  await click('#next');
  assert.equal(await q('#timing').innerText(), 'Frame 2 / 60');
  await click('#previous');
  await click('#previous');
  assert.equal(await q('#timing').innerText(), 'Frame 60 / 60');
  await click('#seam');
  await click('#raw');
  await click('#raw');
  await click('#together');
  await click('#render');
  await click('#render');
  assert.match(await q('#job').innerText(), /cancelled/);
  await render('avatar');
  await open();
  await click('[data-track=banner]');
  await q('[data-fx=fade]').press('ArrowRight');
  await render('banner');
  const share = await exportZip(false),
    files = unzipSync(share);
  for (const k of ['avatar.gif', 'banner.gif'])
    assert.equal(strFromU8(files[k].slice(0, 3)), 'GIF');
  assert(!share.includes('Test-Identity') && !share.includes('Private content'));
  const personal = await exportZip(true);
  assert(personal.includes('Test-Identity') && personal.includes('Private content'));
  await click('[data-slot="1"]');
  await page.setInputFiles('#zipFile', {
    name: 'look.zip',
    mimeType: 'application/zip',
    buffer: share,
  });
  await click('#applyZip');
  await q('#dialog').waitFor({ state: 'hidden' });
  await q('#mock .portrait img[src^="blob:"]').waitFor();
  assert.equal(await q('#mock .name').textContent(), 'Display Name');
  await page.reload();
  await q('#motion').waitFor();
  await open();
  await screen('restored');
  assert.match(await q('.lanes small').innerText(), /60 fr/i);
  await close();
  await click('#extras');
  await page.getByText('Compare motion in A and B', { exact: true }).click();
  await q('.compareMotion:not([inert])').waitFor();
  await close();
  await click('[data-act=expand]');
  await click('[data-view="8"]');
  await q('select[data-motion=fx]').selectOption({ index: 1 });
  await screen('showcase');
  await click('[data-view="9"]');
  const ref = await q('#proof').screenshot();
  await page.setInputFiles('#refFile', { name: 'ref.png', mimeType: 'image/png', buffer: ref });
  await click('#autoAlign');
  await page.waitForTimeout(900);
  console.log('reference', await q('#calStatus').innerText());
  await close();
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await screen('mobile-motion');
  await check();
  await close();
  await click('.workbar [data-act=expand]');
  await screen('mobile-room');
  await check();
  await close();
  await page.setInputFiles('#zipFile', {
    name: 'broken.zip',
    mimeType: 'application/zip',
    buffer: share.subarray(0, 132),
  });
  await page.waitForTimeout(300);
  assert.match(await q('#toast').textContent(), /valid Profile Scout/);
  assert.deepEqual(errors, []);
  console.log(
    'PASS · fresh start, persistence, A/B, undo, mixer, snapshots, GIFs, ZIP privacy, import, alignment, mobile',
  );
} catch (e) {
  await screen('advanced-failed');
  console.log('Last notice', await q('#toast').textContent());
  console.error(e.stack.slice(0, 550));
  process.exitCode = 1;
} finally {
  await browser.close();
}
