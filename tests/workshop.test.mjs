import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { timeline, frameAt } from '../src/effects.js';

globalThis.location = new URL('http://127.0.0.1:8789/');
const { clip, sample, fresh } = await import('../src/core.js');

test('empty and example profiles have independent settings', () => {
  const blank = fresh(),
    starter = sample();
  assert.equal(blank.avatar, 'discord0');
  assert.equal(starter.avatar, 'face30');
  blank.theme[0] = '#abc123';
  assert.notEqual(fresh().theme[0], blank.theme[0]);
});
test('avatar and banner crop rectangles stay inside the image', () => {
  for (const [w, h] of [
    [512, 512],
    [1720, 355],
    [105, 4000],
    [1, 1],
  ]) {
    for (const [kind, ratio] of [
      ['avatar', 1],
      ['banner', 20 / 7],
    ]) {
      for (const c of [
        [0, 0, 1],
        [0.5, 0.5, 0.1],
        [1, 1, 0.7],
        [-3, 4, 2],
      ]) {
        const {
          rect: [x, y, width, height],
        } = clip({ w, h }, kind, c);
        assert(x >= 0 && y >= 0 && x + width <= w + 1e-6 && y + height <= h + 1e-6);
        assert(Math.abs(width / height - ratio) < 1e-6);
      }
    }
  }
});
test('motion wraps at frame boundaries and retains GIF timing', () => {
  const t = timeline([20, 80, 125], 3);
  assert.equal(t.total, 225);
  assert.deepEqual(
    [-1, 0, 19, 20, 100, 225].map((ms) => frameAt(t, ms)),
    [2, 0, 0, 1, 2, 0],
  );
  assert.equal(timeline([0], 3).start.length, 60);
});
test('every starter has a local file and a credit', () => {
  const rows = JSON.parse(readFileSync('static/starters.json', 'utf8'));
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const row of rows) {
    assert.match(row.id, /^(sky|face)\d+$/);
    assert(row.credit && existsSync('static/art/' + row.id + '.webp'));
  }
});
