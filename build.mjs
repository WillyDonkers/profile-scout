import fs from 'node:fs';
import { build } from 'esbuild';
import { gallery } from './scenes.mjs';
if (!fs.existsSync('static/starters.json') || process.argv.includes('--art'))
  fs.writeFileSync('static/starters.json', JSON.stringify(await gallery('static/art')));
fs.mkdirSync('dist', { recursive: true });
for (const file of [
  'index.html',
  'companion-privacy.html',
  '_headers',
  'focus.svg',
  'preview-v3.png',
  'starters.json',
  'MDI-LICENSE.txt',
  'art',
])
  fs.cpSync('static/' + file, 'dist/' + file, { recursive: true });
// Previously shared links can keep the old image URL in their cached metadata.
fs.copyFileSync('static/preview-v3.png', 'dist/preview-v2.png');
const catalog = JSON.parse(fs.readFileSync('items.json', 'utf8'));
const measures = JSON.parse(fs.readFileSync('measures.json', 'utf8'));
for (const row of catalog) {
  const v = measures[row.id];
  if (!v) continue;
  if (
    !/^(Pink|Red|Gold|Green|Teal|Blue|Violet|Neutral)$/.test(v.family) ||
    !['Dark', 'Mid', 'Light'].includes(v.shade) ||
    v.tone.length !== 3 ||
    !v.tone.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) ||
    !Number.isFinite(v.cover) ||
    v.cover < 0 ||
    v.cover > 100
  )
    throw Error('Invalid public measurements');
  if (
    row.kind === 'fx' &&
    Array.isArray(v.opacity) &&
    v.opacity.length <= 60 &&
    v.opacity.every((mask) => typeof mask === 'string' && /^[0-9a-f]{198}$/.test(mask))
  )
    row.opacity = v.opacity;
  Object.assign(row, { family: v.family, shade: v.shade, tone: v.tone, cover: v.cover });
}
fs.writeFileSync('dist/items.json', JSON.stringify(catalog));
const fonts = [
  'inter',
  'zilla',
  'chicle',
  'pixelifysans',
  'museomoderno',
  'newrocker',
  'orbitron',
  'unifrakturcook',
  'lato',
  'cherrybombone',
  'playpensans',
];
for (const [i, file] of fonts.entries()) {
  const dir =
    i === 0
      ? 'node_modules/@fontsource-variable/inter'
      : i === 1
        ? 'node_modules/@fontsource/zilla-slab'
        : 'fonts';
  const src =
    i === 0
      ? 'files/inter-latin-wght-normal.woff2'
      : i === 1
        ? 'files/zilla-slab-latin-600-normal.woff2'
        : file + '.ttf';
  fs.copyFileSync(dir + '/' + src, 'dist/' + file + (i > 1 ? '.ttf' : '.woff2'));
  fs.copyFileSync(
    dir + '/' + (i <= 1 ? 'LICENSE' : file + '-license.txt'),
    'dist/' + file + '-license.txt',
  );
}
for (const file of ['kalam.ttf', 'kalam-license.txt', 'sinistre.woff2', 'sinistre-license.txt'])
  fs.copyFileSync('fonts/' + file, 'dist/' + file);
const notices = [];
for (const pkg of ['fflate', 'gifenc', 'lucide']) {
  const p = fs.readdirSync('node_modules/' + pkg).find((n) => /^LICENSE/i.test(n));
  if (p) notices.push(pkg + '\n' + fs.readFileSync('node_modules/' + pkg + '/' + p, 'utf8'));
}
fs.writeFileSync('dist/notices.txt', notices.join('\n\n'));
await build({
  entryPoints: ['src/app.js'],
  target: 'es2022',
  external: ['/*.woff2', '/*.ttf', '/art/*.webp'],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: 'dist/app.js',
  legalComments: 'inline',
});
await build({
  entryPoints: ['src/encode.js'],
  target: 'es2022',
  bundle: true,
  minify: true,
  outfile: 'dist/encode.js',
});
for (const n of fs.readdirSync('dist/art')) {
  if (!/^(sky|face)\d+\.webp$/.test(n) || !fs.lstatSync('dist/art/' + n).isFile())
    throw Error('Unexpected art file');
}
for (const file of fs.readdirSync('dist')) {
  if (
    !/^(?:index\.html|companion-privacy\.html|_headers|focus\.svg|starters\.json|MDI-LICENSE\.txt|art|items\.json|encode\.js|preview-v[23]\.png|app\.(?:js|css)|[a-z-]+\.(?:txt|woff2|ttf))$/.test(
      file,
    )
  )
    throw Error('Unexpected file in upload: ' + file);
  if (!file.endsWith('.js') && !file.endsWith('.json') && !file.endsWith('.html')) continue;
  if (
    /127\.0\.0\.1|studio\.json|\/bridge|profile-session|[A-Z]:\\\\Users|IMAGE_SECRET/i.test(
      fs.readFileSync('dist/' + file, 'utf8'),
    )
  )
    throw Error('Private data check failed in ' + file);
}
