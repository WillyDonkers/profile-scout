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
  await click('#examples');
  await click('[data-suggest="0"]');
  await click('#commit');
  await fill('[data-field=name]', 'Existing');
  await page.evaluate(() => {
    localStorage.removeItem('ps1.workshop');
    localStorage.removeItem('ps1.prefs');
  });
  await page.reload();
  await q('#mock .name').waitFor();
  assert.equal(await q('#mock .name').innerText(), 'Existing');
  await click('#sourceInfo');
  await click('#pinPref');
  await click('[data-provider=safebooru]');
  await click('#useSources');
  await click('#layout');
  await q('.listGrid .listInfo').waitFor();
  await q('#sort').selectOption('Match colors');
  await click('#edit');
  await click('[data-film=face10]');
  await click('#useCrop');
  await click('#commit');
  await page.reload();
  await q('#motion').waitFor();
  assert.equal(await q('#mock .portrait img').getAttribute('src'), '/art/face10.webp');
  assert.equal(await q('#source').inputValue(), 'custom');
  assert(await q('#pinterest').isHidden());
  await click('#browse');
  await click('#clearFace');
  await q('#colorGroup').selectOption('Blue');
  await click('#products button');
  await click('#mine');
  await click('#pick');
  await click('#extras');
  await page.getByText('Wardrobe', { exact: true }).click();
  await click('[data-ward=deco]');
  assert.equal(await page.locator('#products button').count(), 1);
  await close();
  await click('#extras');
  await page.getByText('Save snapshot C', { exact: true }).click();
  await click('#extras');
  await page.getByText('Mix two looks', { exact: true }).click();
  assert((await q('#from').innerText()).includes('Snapshot C'));
  await close();
  await open();
  await click('#renderBoth');
  await q('#useLoop').waitFor({ timeout: 70000 });
  assert.equal(await page.locator('#job .rendered').count(), 2);
  await screen('pair');
  await click('#useLoop');
  await q('#mock .portrait img[src^="blob:"]').waitFor();
  await q('#mock .banner img[src^="blob:"]').waitFor();
  await page.reload();
  await q('#mock .portrait img[src^="blob:"]').waitFor();
  await q('#mock .banner img[src^="blob:"]').waitFor();
  await click('[data-tray-pin]');
  await click('[data-slot="1"]');
  await click('[data-tray-pin]');
  await click('[data-tray-open]');
  await click('[data-action=motion]');
  await q('.compareMotion:not([inert])').waitFor();
  await screen('paired-compare');
  await close();
  await click('[data-tab=art]');
  await click('#layout');
  for (const width of [1280, 1000, 801, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await check();
    if (width === 390) await screen('small-start');
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS · legacy migration, sources, privacy, crop filmstrip, wardrobe, snapshots, paired render, tray playback, responsive widths',
  );
} catch (e) {
  await screen('workflow-failed');
  console.log('Last notice', await q('#toast').textContent());
  console.error(e.stack.slice(0, 650));
  process.exitCode = 1;
} finally {
  await browser.close();
}
