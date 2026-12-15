// The app's icon and launch screen (Dec 2026): 4C of the icon canvas, "In diagonale" — La mappa's squares
// in bands from the top corner (green known, gold coming, terracotta slipping, dashed still to come).
// Run `node icon/make-icons.js` from native/: it draws the SVGs, renders them with headless Chrome, strips the
// alpha channel (the App Store refuses an icon with one) and writes them into the Xcode asset catalogue:
//   AppIcon: the light icon, a dark one (on ink) and a tinted one (greys on black, which iOS colours itself);
//   Splash:  the squares alone, centred on the app's cream, for the launch screen.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
const { execFileSync } = require('child_process');

const C = { cream: '#f3ead8', ink: '#1c1611', soft: '#5a4d3f', olive: '#5a6b3a', gold: '#b08540', terra: '#a23e2c' };
const OUT = path.join(__dirname, 'out');
const ASSETS = path.join(__dirname, '..', 'ios', 'App', 'App', 'Assets.xcassets');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// The squares: band d = row + column; 0–2 known, 3 coming, 4 slipping, 5–6 still to come.
const band = d => d <= 2 ? 'known' : d === 3 ? 'coming' : d === 4 ? 'slipping' : null;
function squares({ fill, stroke, empty, k = 1 }) {   // k shrinks the squares about the centre
  const size = 14.5 * k, gap = 4 * k, start = (100 - (4 * size + 3 * gap)) / 2, rx = (size * 0.18).toFixed(2), sw = (1.3 * k).toFixed(2), dw = (1.1 * k).toFixed(2), dash = `${(2.4 * k).toFixed(2)} ${(2 * k).toFixed(2)}`;
  let out = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = start + c * (size + gap), y = start + r * (size + gap), b = band(r + c);
    out += b
      ? `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="${fill[b]}" stroke="${stroke}" stroke-width="${sw}"/>`
      : `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${rx}" fill="none" stroke="${empty}" stroke-width="${dw}" stroke-dasharray="${dash}"/>`;
  }
  return out;
}
const svg = (bg, body, view = '0 0 100 100') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="100%" height="100%"><rect x="-1000" y="-1000" width="3000" height="3000" fill="${bg}"/>${body}</svg>`;

const COLOURS = { known: C.olive, coming: C.gold, slipping: C.terra };
const art = {
  'AppIcon-512@2x': { px: 1024, svg: svg(C.cream, squares({ fill: COLOURS, stroke: C.ink, empty: C.soft })) },
  'AppIcon-dark': { px: 1024, svg: svg(C.ink, squares({ fill: COLOURS, stroke: C.ink, empty: 'rgba(251,246,234,0.55)' })) },
  'AppIcon-tinted': { px: 1024, svg: svg('#000', squares({ fill: { known: '#e6e6e6', coming: '#a8a8a8', slipping: '#6c6c6c' }, stroke: '#000', empty: '#5c5c5c' })) },
  // The launch screen is drawn square and shown "aspect fill", so on a phone its middle third is what shows:
  // the squares sit in the centre at about a fifth of its width (≈150 points wide on an iPhone).
  // The website's maskable icon: Android may cut it to a circle of 80% of its width, so the squares' corners
  // must lie within it (half the grid's diagonal under 40%): shrunk to 0.78.
  'web-maskable': { px: 1024, svg: svg(C.cream, squares({ fill: COLOURS, stroke: C.ink, empty: C.soft, k: 0.78 })) },
  'splash-2732x2732': { px: 2732, svg: svg(C.cream, squares({ fill: COLOURS, stroke: C.ink, empty: C.soft }), '-140 -140 380 380') },
};

// PNG without alpha: decode Chrome's RGBA screenshot and write it back as RGB.
function dropAlpha(file) {
  const buf = fs.readFileSync(file);
  let p = 8, width, height, depth, type; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), kind = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9]; }
    if (kind === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (depth !== 8 || (type !== 6 && type !== 2)) throw new Error(`${file}: unexpected PNG (depth ${depth}, type ${type})`);
  const bpp = type === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = width * bpp;
  const px = Buffer.alloc(height * stride), rgb = Buffer.alloc(height * (width * 3 + 1));
  for (let y = 0; y < height; y++) {   // undo the scanline filters
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[y * stride + i - bpp] : 0, b = y ? px[(y - 1) * stride + i] : 0, c = y && i >= bpp ? px[(y - 1) * stride + i - bpp] : 0;
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1
        : (() => { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; })();
      px[y * stride + i] = (line[i] + pred) & 255;
    }
    for (let x = 0; x < width; x++) {
      if (bpp === 4 && px[y * stride + x * 4 + 3] !== 255) throw new Error(`${file}: see-through pixel at ${x},${y}`);
      px.copy(rgb, y * (width * 3 + 1) + 1 + x * 3, y * stride + x * bpp, y * stride + x * bpp + 3);
    }
  }
  const chunk = (kind, data) => {
    const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(kind, 4, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
    return Buffer.concat([head, data, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(file, Buffer.concat([buf.subarray(0, 8), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rgb, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  return [width, height];
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-icon-chrome-'));
for (const [name, { px, svg: s }] of Object.entries(art)) {
  fs.writeFileSync(path.join(OUT, `${name}.svg`), s);
  const page = path.join(OUT, `${name}.html`);
  fs.writeFileSync(page, `<!doctype html><html><body style="margin:0;width:${px}px;height:${px}px;overflow:hidden">${s}</body></html>`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
    '--force-device-scale-factor=1', `--window-size=${px},${px}`, `--screenshot=${path.join(OUT, `${name}.png`)}`, `file://${page}`], { stdio: 'ignore' });
  fs.unlinkSync(page);
  const [w, h] = dropAlpha(path.join(OUT, `${name}.png`));
  if (w !== px || h !== px) throw new Error(`${name}: rendered ${w}×${h}, wanted ${px}×${px}`);
  console.log(`${name}.png ${w}×${h}, no alpha`);
}
fs.rmSync(profile, { recursive: true, force: true });

// Into the asset catalogue.
const icons = path.join(ASSETS, 'AppIcon.appiconset'), splash = path.join(ASSETS, 'Splash.imageset');
for (const n of ['AppIcon-512@2x', 'AppIcon-dark', 'AppIcon-tinted']) fs.copyFileSync(path.join(OUT, `${n}.png`), path.join(icons, `${n}.png`));
fs.writeFileSync(path.join(icons, 'Contents.json'), JSON.stringify({
  images: [
    { filename: 'AppIcon-512@2x.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
    { appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: 'AppIcon-dark.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
    { appearances: [{ appearance: 'luminosity', value: 'tinted' }], filename: 'AppIcon-tinted.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
  ],
  info: { author: 'xcode', version: 1 },
}, null, 2) + '\n');
for (const n of ['splash-2732x2732', 'splash-2732x2732-1', 'splash-2732x2732-2']) fs.copyFileSync(path.join(OUT, 'splash-2732x2732.png'), path.join(splash, `${n}.png`));
console.log('written into', path.relative(process.cwd(), ASSETS));

// The website's icons (icons/ at the repository's root): the same picture, scaled down by sips from the 1024s.
const WEB = path.join(__dirname, '..', '..', 'icons');
for (const [from, to, px] of [['AppIcon-512@2x', 'icon-512', 512], ['AppIcon-512@2x', 'icon-192', 192], ['AppIcon-512@2x', 'apple-touch-icon', 180], ['web-maskable', 'icon-maskable-512', 512]]) {
  const out = path.join(WEB, `${to}.png`);
  execFileSync('sips', ['-z', String(px), String(px), path.join(OUT, `${from}.png`), '--out', out], { stdio: 'ignore' });
  const [w, h] = dropAlpha(out);
  if (w !== px || h !== px) throw new Error(`${to}: ${w}×${h}`);
}
console.log('and the website\'s icons/');
