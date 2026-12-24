// Cuts the people out of a painted picture: node tools/scenes/trace.js strada
// (a Mac: it reads the JPEG through sips; no packages). Needed only when the painting or its FIGURES change.
//
// Each picture's FIGURES are points placed by eye round a person. Here each point moves to the strongest edge within 4px,
// and the line between two points takes the easiest way along the painting's ink (Dijkstra, kept within 5px of the
// straight line), so the outline follows the drawing. Written to <picture>-cut.json, as SVG paths at the app's 1600 wide.
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const REACH = 5;

function readPNG(file) {   // 8-bit RGB or RGBA, not interlaced: what sips writes
  const b = fs.readFileSync(file), parts = [];
  let w, h, channels;
  for (let p = 8; p < b.length;) {
    const size = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + size);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); channels = d[9] === 6 ? 4 : 3; if (d[8] !== 8 || d[12]) throw new Error('an 8-bit PNG, not interlaced, please'); }
    if (type === 'IDAT') parts.push(d);
    p += 12 + size;
  }
  const row = w * channels, raw = zlib.inflateSync(Buffer.concat(parts)), px = Buffer.alloc(h * row);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x >= channels ? px[y * row + x - channels] : 0, up = y ? px[(y - 1) * row + x] : 0, corner = x >= channels && y ? px[(y - 1) * row + x - channels] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) { const e = left + up - corner, a = Math.abs(e - left), u = Math.abs(e - up), c = Math.abs(e - corner); add = a <= u && a <= c ? left : u <= c ? up : corner; }
      px[y * row + x] = raw[y * (row + 1) + 1 + x] + add;
    }
  }
  return { w, h, channels, px };
}

function tracer({ w, h, channels, px }) {
  const light = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) light[i] = (0.3 * px[i * channels] + 0.59 * px[i * channels + 1] + 0.11 * px[i * channels + 2]) / 255;
  const at = (x, y) => light[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  const edge = (x, y) => Math.min(1, Math.hypot(at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)) * 2.2) * 0.6 + (1 - at(x, y)) * 0.4;   // a change of tone, or ink
  function snap([x, y]) {
    let best = [x, y], score = -1;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const s = edge(x + dx, y + dy) - 0.035 * Math.hypot(dx, dy); if (s > score) { score = s; best = [x + dx, y + dy]; } }
    return best;
  }
  function wire(a, b) {
    const x0 = Math.min(a[0], b[0]) - REACH - 1, y0 = Math.min(a[1], b[1]) - REACH - 1, W = Math.abs(a[0] - b[0]) + 2 * REACH + 3, H = Math.abs(a[1] - b[1]) + 2 * REACH + 3;
    const far = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const cost = (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / len / len)), off = Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1]));
      return off > REACH ? 1e6 : 0.12 + (1 - edge(x, y)) ** 2 * 2 + 0.25 * (off / REACH) ** 2;
    };
    const start = (a[1] - y0) * W + a[0] - x0, end = (b[1] - y0) * W + b[0] - x0, open = [start];
    far[start] = 0;
    while (open.length) {
      let m = 0;
      for (let i = 1; i < open.length; i++) if (far[open[i]] < far[open[m]]) m = i;
      const u = open.splice(m, 1)[0];
      if (done[u]) continue;
      done[u] = 1;
      if (u === end) break;
      const ux = u % W, uy = Math.floor(u / W);
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const vx = ux + dx, vy = uy + dy;
        if ((!dx && !dy) || vx < 0 || vy < 0 || vx >= W || vy >= H) continue;
        const v = vy * W + vx, k = far[u] + cost(vx + x0, vy + y0) * Math.hypot(dx, dy);
        if (k < far[v]) { far[v] = k; from[v] = u; open.push(v); }
      }
    }
    const line = [];
    for (let u = end; u !== -1; u = from[u]) line.push([u % W + x0, Math.floor(u / W) + y0]);
    return line.reverse();
  }
  return { snap, wire };
}

function simplify(p, slack) {   // Ramer–Douglas–Peucker
  if (p.length < 3) return p;
  const a = p[0], b = p[p.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let most = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = len < 1.5 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / len;
    if (d > most) { most = d; k = i; }
  }
  return most > slack ? [...simplify(p.slice(0, k + 1), slack).slice(0, -1), ...simplify(p.slice(k), slack)] : [a, b];
}

const id = process.argv[2];
if (!/^[a-z]+$/.test(id || '')) { console.error('Which picture? node tools/scenes/trace.js strada'); process.exit(1); }
const { photo, w, FIGURES } = require(`./${id}`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-trace-')), png = path.join(dir, 'picture.png');
execFileSync('sips', ['-s', 'format', 'png', path.join(ROOT, photo), '--out', png], { stdio: 'ignore' });
const { snap, wire } = tracer(readPNG(png));
fs.rmSync(dir, { recursive: true });
const cut = {};
for (const [verb, pieces] of Object.entries(FIGURES)) {
  cut[verb] = pieces.map(piece => {
    const points = piece.trim().split(/\s+/).map(q => snap(q.split(',').map(Number)));
    const line = points.flatMap((a, i) => wire(a, points[(i + 1) % points.length]).slice(0, -1));
    const smooth = line.map((q, i) => { const n = line.length, p = line[(i + n - 1) % n], r = line[(i + 1) % n]; return [(p[0] + 2 * q[0] + r[0]) / 4, (p[1] + 2 * q[1] + r[1]) / 4]; });
    return `M${simplify([...smooth, smooth[0]], 0.55).slice(0, -1).map(q => q.map(v => +(v * 1600 / w).toFixed(1)).join(' ')).join('L')}Z`;
  }).join('');
}
fs.writeFileSync(path.join(__dirname, `${id}-cut.json`), `${JSON.stringify(cut, null, 1)}\n`);
console.log(`${id}: ${Object.keys(cut).length} people cut out → tools/scenes/${id}-cut.json. Now: node tools/scenes/build.js`);
