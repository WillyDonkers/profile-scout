import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createAvatar } from '@dicebear/core';
import * as adventurer from '@dicebear/adventurer';
import * as lorelei from '@dicebear/lorelei';
import * as bots from '@dicebear/bottts';
import * as notion from '@dicebear/notionists';
import * as pixel from '@dicebear/pixel-art';
import fs from 'node:fs';
const themes = [
  ['Blue hour', '081437', '3065ab', 'f5b091', '172d55', '071932', 'ffebc4'],
  ['Glass tide', '102d47', '268590', 'ffe8b4', '175668', '062d40', 'fefcdc'],
  ['Rosewater', '351534', 'ab5076', 'ffd7ac', '71345d', '311d3e', 'ffedc2'],
  ['Gilded dusk', '56242c', 'ee7843', 'ffd88a', '8a3d32', '301f2c', 'fff0c6'],
  ['Violet hour', '160e32', '6449ba', 'ebc1f7', '4a327d', '1a1637', 'f7ecff'],
  ['Polar mist', '041f32', '127964', 'aef7ee', '11434b', '061727', 'dcf8f8'],
  ['First snowfall', '222e50', '9bb8d4', 'fff5eb', '627e9f', '182937', 'ffffff'],
  ['Midnight', '0d1023', '1f325f', 'e0605d', '1e2746', '070c19', 'ffeab7'],
  ['Apricot skies', '49253d', 'd06663', 'ffa366', '924556', '281d33', 'ffe1a3'],
  ['Lanterns', '130d2a', '3c2963', 'f79a71', '251e51', '080e23', 'fce0ba'],
  ['Cobalt', '000c25', '0049a6', '36c1e9', '06367d', '05183e', 'e4fefe'],
  ['Seafoam', '2a485d', '569f8f', 'fff6bf', '49756c', '0f303e', 'feffeb'],
];
function scene(i) {
  const [name, a, b, c, d, e, f] = themes[i],
    canvas = createCanvas(1200, 420),
    g = canvas.getContext('2d'),
    pi = Math.PI;
  let s = i + 36;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const disk = (x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * pi);
    g.fill();
  };
  const gradient = (y, end, colors) => {
    const t = g.createLinearGradient(0, y, 0, end);
    colors.forEach((v, j) => t.addColorStop(j / (colors.length - 1), '#' + v));
    return t;
  };
  const sun = [810, 566, 702, 735, 376, 832, 967, 616, 931, 717, 783, 792][i],
    h = [145, 105, 191, 164, 142, 126, 168, 163, 201, 124, 183, 119][i];
  g.fillStyle = gradient(0, 300, [a, b, c]);
  g.fillRect(0, 0, 1200, 420);
  for (let j = 0; j < 570; j++) {
    const x = rnd() * 1200,
      y = rnd() * 240,
      r = rnd() ** 5 * 1.6 + 0.25;
    g.globalAlpha = (1 - y / 270) * rnd();
    disk(x, y, r, '#fff');
    if (r > 1.7) {
      g.fillRect(x - 0.45, y - 5, 0.9, 10);
      g.fillRect(x - 5, y - 0.4, 10, 0.8);
    }
  }
  g.globalAlpha = 1;
  const glow = g.createRadialGradient(sun, h, 25, sun, h, 305);
  glow.addColorStop(0, '#' + f + 'ab');
  glow.addColorStop(1, '#' + c + '00');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1200, 360);
  disk(sun, h, i % 3 === 0 ? 61 : 39, '#' + f);
  if (i === 7 || i === 0) disk(sun + 2, h - 1, i === 0 ? 56 : 36, '#' + a);
  for (let j = 0; j < 54; j++) {
    const x = rnd() * 1250,
      y = 90 + rnd() * 180,
      w = rnd() * 200;
    g.globalAlpha = rnd() * 0.11;
    g.fillStyle = '#' + f;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.ellipse(x + rnd() * w, y + rnd() * 8, 15 + w * rnd(), 1 + 5 * rnd(), -0.022, 0, 2 * pi);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  const mountain = (base, depth, offset) => {
    let val = 0;
    const edge = Array(1202)
      .fill(0)
      .map((_, x) => {
        val = val * 0.94 + (rnd() - 0.5) * 3;
        return (
          base -
          depth *
            (0.42 +
              0.33 * Math.sin(x / 156 + offset) +
              0.16 * Math.sin(x / 60 + offset) +
              0.09 * Math.sin(x / 20 + offset)) +
          val
        );
      });
    return edge;
  };
  function ridge(ys, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, 420);
    ys.forEach((y, x) => g.lineTo(x, y));
    g.lineTo(1200, 420);
    g.fill();
  }
  for (let j = 0; j < 4; j++) {
    g.globalAlpha = 0.37 + j * 0.18;
    const ys = mountain(252 + j * 21, 158 - j * 15, rnd() * 9);
    ridge(ys, gradient(128, 320, [d, e]));
    if (j === 3 && i % 2 === 1)
      for (let x = 0; x < 1200; x += 4 + rnd() * 9) {
        const y = ys[Math.floor(x)],
          height = rnd() ** 2 * 62 + 6;
        g.fillStyle = '#' + e;
        g.fillRect(x, y - height, 12, y > 0 ? height + 6 : 0);
        for (let k = 0; k < height - 8; k += 5)
          if (rnd() < 0.27) {
            g.fillStyle = '#' + c;
            g.fillRect(x + 3, y - height + 4 + k, 2, 2);
          }
      }
  }
  g.globalAlpha = 1;
  g.fillStyle = gradient(300, 420, [b, e]);
  g.fillRect(0, 300, 1200, 120);
  for (let j = 0; j < 2800; j++) {
    let x = rnd() * 1200,
      y = rnd() * 120;
    g.globalAlpha = 0.2 * rnd() + 0.44 * Math.max(0, 1 - Math.abs(x - sun) / (38 + y * 1.2));
    g.fillStyle = '#' + (Math.abs(x - sun) < 35 + y * 0.9 ? f : rnd() < 0.5 ? e : c);
    g.fillRect(x, 300 + y, rnd() * (y / 2 + 3), 0.5 + rnd() * 1.3);
  }
  g.globalAlpha = 1;
  const close = mountain(450, 119, rnd() * 4).map((v, x) =>
    Math.max(298, v - 140 * (Math.abs(x - 600) / 600) ** 4),
  );
  ridge(close, '#' + e);
  for (let j = 0; j < 360; j++) {
    const x = Math.floor(rnd() * 1200),
      y = close[x] + 5,
      height = (x < 230 || x > 1000 ? rnd() ** 3 * 142 : 16 * rnd()) + 7;
    g.fillStyle = '#' + e;
    g.fillRect(x, y - height, 1.7, height + 4);
    for (let k = 0; k < 9; k++) {
      const w = (height * (k + 2)) / 63;
      g.beginPath();
      g.moveTo(x + 1, y - height + (k * height) / 10);
      g.lineTo(x - w, y - height + ((k + 3) * height) / 10);
      g.lineTo(x + w, y - height + ((k + 3) * height) / 10);
      g.fill();
    }
  }
  for (let j = 0; j < 8; j++) {
    const x = sun - 190 + rnd() * 112,
      y = h - 20 + rnd() * 72,
      w = rnd() * 9 + 3;
    g.strokeStyle = '#' + e;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x - w, y - 2);
    g.quadraticCurveTo(x - 1, y - 2, x, y + 3);
    g.quadraticCurveTo(x + 1, y - 3, x + w, y - 5);
    g.stroke();
  }
  const img = g.getImageData(0, 0, 1200, 420);
  for (let j = 0; j < img.data.length; j += 4) {
    const noise = (rnd() - 0.5) * 11;
    for (let n = 0; n < 3; n++) img.data[j + n] += noise;
  }
  g.putImageData(img, 0, 0);
  return { canvas, name };
}
export async function moonwatch(folder) {
  const portrait = await loadImage(fs.readFileSync(new URL('./mooncat.svg', import.meta.url)));
  const cv = createCanvas(512, 512);
  cv.getContext('2d').drawImage(portrait, 0, 0, 512, 512);
  fs.writeFileSync(folder + '/face30.webp', cv.toBuffer('image/webp', 97));
  return {
    id: 'face30',
    name: 'Moonwatch',
    w: 512,
    h: 512,
    credit: 'Profile Scout',
    kind: 'avatar',
    sky: 'sky1',
  };
}
export async function gallery(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const out = [],
    scenes = themes.map((_, i) => scene(i));
  for (const [i, s] of scenes.entries()) {
    fs.writeFileSync(folder + '/sky' + i + '.webp', s.canvas.toBuffer('image/webp', 90));
    out.push({
      id: 'sky' + i,
      name: s.name,
      w: 1200,
      h: 420,
      credit: 'Profile Scout',
      kind: 'banner',
    });
  }
  const styles = [adventurer, lorelei, pixel, bots, notion];
  const layouts = [
    0, 2, 1, 5, 3, 0, 4, 5, 1, 2, 0, 3, 5, 4, 1, 2, 0, 5, 3, 0, 1, 4, 5, 2, 0, 3, 5, 1, 4, 0,
  ];
  const names =
    'Mira Aspen Alba Twilight Yuzu Nova Atlas Nimbus Sage Theo Lyra Echo Mist Eden Kiri Neon June Dawn Sol Rin Rowan Kit Midnight Roo Cloud Halo Coast Lena Blue Luca'.split(
      ' ',
    );
  for (const [i, n] of layouts.entries()) {
    const bg = [
      0, 4, 3, 1, 8, 2, 6, 2, 10, 5, 8, 11, 4, 1, 7, 3, 11, 5, 6, 7, 1, 3, 7, 9, 5, 4, 8, 0, 2, 10,
    ][i];
    const cv = createCanvas(512, 512),
      g = cv.getContext('2d');
    const t = themes[bg];
    if (n === 5) g.drawImage(scenes[bg].canvas, bg === 4 ? 175 : 500, 0, 420, 420, 0, 0, 512, 512);
    else {
      const grad = g.createLinearGradient(120, 0, 430, 512);
      grad.addColorStop(0, '#' + (n === 1 || n === 4 ? t[3] : t[2]));
      grad.addColorStop(1, '#' + (n === 1 || n === 4 ? 'e3f2ef' : t[1]));
      g.fillStyle = grad;
      g.fillRect(0, 0, 512, 512);
      if (n === 0) g.drawImage(scenes[bg].canvas, 460, 0, 420, 420, 0, 0, 512, 512);
      const svg = createAvatar(styles[n], {
        seed: names[i],
        size: 512,
        scale: n === 0 ? 92 : 86,
        ...(n === 1 ? { backgroundColor: ['transparent'], hairAccessoriesProbability: 94 } : {}),
        ...(n === 0
          ? {
              skinColor: ['f6c9ae', 'ecad80'],
              hairColor: [t[1], t[4], '392b40'],
              earringsProbability: 90,
            }
          : {}),
      }).toString();
      const portrait = await loadImage(Buffer.from(svg));
      g.drawImage(portrait, 0, 0, 512, 512);
    }
    fs.writeFileSync(folder + '/face' + i + '.webp', cv.toBuffer('image/webp', 94));
    const m = styles[n]?.meta;
    out.push({
      id: 'face' + i,
      name: names[i],
      w: 512,
      h: 512,
      kind: 'avatar',
      credit: m
        ? m.title + ' by ' + m.creator + ' · ' + m.license.name + ' · DiceBear remix'
        : 'Profile Scout',
      source: m?.source,
      license: m?.license.url,
      sky: 'sky' + bg,
    });
  }
  out.push(await moonwatch(folder));
  return out;
}
