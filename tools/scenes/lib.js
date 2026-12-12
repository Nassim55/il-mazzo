// Drawing helpers for the scene generator (Node 12: no ?? or ?.)
const INK = '#3b2a1e';
const r1 = n => Math.round(n * 10) / 10;
const num = v => (typeof v === 'number' ? r1(v) : v);

function attrs(o) {
  let s = '';
  for (const k in o) if (o[k] !== undefined && o[k] !== null) s += ` ${k}="${num(o[k])}"`;
  return s;
}
function st(o, def) {
  // stroke options: o.sw (width), o.s (colour or 'none'), o.op, o.fo, o.extra
  o = o || {};
  const sw = o.sw !== undefined ? o.sw : (def !== undefined ? def : 1.6);
  const s = o.s !== undefined ? o.s : INK;
  let a = '';
  if (s !== 'none' && sw > 0) a += ` stroke="${s}" stroke-width="${num(sw)}"`;
  if (o.op !== undefined) a += ` opacity="${o.op}"`;
  if (o.fo !== undefined) a += ` fill-opacity="${o.fo}"`;
  if (o.so !== undefined) a += ` stroke-opacity="${o.so}"`;
  if (o.dash) a += ` stroke-dasharray="${o.dash}"`;
  if (o.extra) a += ' ' + o.extra;
  return a;
}
const P = (d, fill, o) => `<path d="${d}" fill="${fill || 'none'}"${st(o)}/>`;
const R = (x, y, w, h, fill, o) => { o = o || {}; return `<rect${attrs({ x, y, width: w, height: h, rx: o.rx, ry: o.ry })} fill="${fill || 'none'}"${st(o)}/>`; };
const E = (cx, cy, rx, ry, fill, o) => `<ellipse${attrs({ cx, cy, rx, ry })} fill="${fill || 'none'}"${st(o)}/>`;
const C = (cx, cy, r, fill, o) => `<circle${attrs({ cx, cy, r })} fill="${fill || 'none'}"${st(o)}/>`;
const L = (x1, y1, x2, y2, o) => `<line${attrs({ x1, y1, x2, y2 })}${st(o, 1.2)}/>`;
const PL = (pts, fill, o) => `<polygon points="${pts.map(p => r1(p[0]) + ',' + r1(p[1])).join(' ')}" fill="${fill || 'none'}"${st(o)}/>`;
const PLINE = (pts, o) => `<polyline points="${pts.map(p => r1(p[0]) + ',' + r1(p[1])).join(' ')}" fill="none"${st(o)}/>`;
// a soft wash: no outline
const W = (d, fill, op) => `<path d="${d}" fill="${fill}"${op !== undefined ? ` opacity="${op}"` : ''}/>`;
const G = (inner, t) => `<g${t ? ` transform="${t}"` : ''}>${inner}</g>`;
// an invisible hit area (keeps thin things easy to click)
const HIT = (x, y, w, h, rx) => `<rect${attrs({ x, y, width: w, height: h, rx: rx || 4 })} fill="#000" fill-opacity="0"/>`;

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// a closed blobby shape through points with smooth curves (Catmull-Rom → Bézier)
function blob(pts) {
  const n = pts.length;
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d + 'Z';
}
// an open smooth curve through points
function curve(pts) {
  const n = pts.length;
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d;
}
// a wobbly circle-ish blob
function roundBlob(cx, cy, rx, ry, n, wob, rand) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rand() - 0.5) * wob;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return blob(pts);
}

module.exports = { INK, r1, P, R, E, C, L, PL, PLINE, W, G, HIT, rng, blob, curve, roundBlob };
