// La cucina, Le scene's first picture (Dec 2026): an Italian country kitchen with a window onto a hill town, 1600 × 1000.
// Built into scenes.js by build.js (node tools/scenes/build.js).
// Every nameable thing is one item, drawn back to front; `decor` items aren't clickable.
const { INK, r1, P, R, E, C, L, PL, PLINE, W, G, HIT, rng, blob, curve, roundBlob } = require('./lib');

const items = [];
const add = (id, it, en, ax, ay, svg, extra) => items.push(Object.assign({ id, it, en, ax, ay, svg }, extra || {}));
const decor = svg => items.push({ decor: true, svg });

// ---------- palette ----------
const WOOD = '#a8744a', WOOD_D = '#7d5233', WOOD_L = '#c4935f';
const CREAM = '#f4ecdc', PAPER = '#fbf6ea';
const TERRA = '#b9653f', TERRA_L = '#cf8a5e';
const SAGE = '#a5b292', SAGE_D = '#8e9c7b';
const BLUE = '#3e6e95', BLUE_L = '#7fa3bf';
const GOLD = '#c19a4c', BRASS = '#c8a050';
const LEAF = '#5f7d3a', LEAF_L = '#86a24f', LEAF_D = '#465f2c';
const RED = '#b8402f', RED_D = '#8f2f22';

// Floor perspective: vanishing point (800, 430); floor meets wall at y = 780
const VPX = 800, VPY = 430, FL = 780;
const XAT = (x0, y0, y) => VPX + (x0 - VPX) * (y - VPY) / (y0 - VPY);

const defs = `
<linearGradient id="gWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e6d3b0"/><stop offset="0.3" stop-color="#f2e4c8"/><stop offset="0.5" stop-color="#f5e9d0"/><stop offset="0.8" stop-color="#eedfc2"/><stop offset="1" stop-color="#e2cda8"/></linearGradient>
<linearGradient id="gWallV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3c22" stop-opacity="0.16"/><stop offset="0.25" stop-color="#5a3c22" stop-opacity="0"/><stop offset="0.85" stop-color="#5a3c22" stop-opacity="0"/><stop offset="1" stop-color="#5a3c22" stop-opacity="0.12"/></linearGradient>
<linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7c3cf"/><stop offset="0.45" stop-color="#cfdfd9"/><stop offset="0.8" stop-color="#f3e2bf"/><stop offset="1" stop-color="#f6dcae"/></linearGradient>
<radialGradient id="gSun"><stop offset="0" stop-color="#fff8e2" stop-opacity="1"/><stop offset="0.35" stop-color="#fbe9b8" stop-opacity="0.7"/><stop offset="1" stop-color="#fbe3a8" stop-opacity="0"/></radialGradient>
<radialGradient id="gLamp"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.9"/><stop offset="0.4" stop-color="#ffe9b0" stop-opacity="0.35"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient>
<linearGradient id="gCopper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e4a26"/><stop offset="0.3" stop-color="#d98a55"/><stop offset="0.45" stop-color="#f0b483"/><stop offset="0.7" stop-color="#b8693b"/><stop offset="1" stop-color="#7c3f20"/></linearGradient>
<linearGradient id="gAlu" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d9293"/><stop offset="0.35" stop-color="#dfe3e2"/><stop offset="0.55" stop-color="#b9bebe"/><stop offset="1" stop-color="#7a7f80"/></linearGradient>
<linearGradient id="gChrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f2"/><stop offset="0.5" stop-color="#a9aeae"/><stop offset="1" stop-color="#e7e9e6"/></linearGradient>
<linearGradient id="gFridge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e3d8c0"/><stop offset="0.25" stop-color="#f6efe0"/><stop offset="0.6" stop-color="#f1e8d5"/><stop offset="1" stop-color="#d9ccb0"/></linearGradient>
<linearGradient id="gOvenWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e221b"/><stop offset="0.6" stop-color="#6b3a22"/><stop offset="1" stop-color="#c2652f"/></linearGradient>
<linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dfe9e6" stop-opacity="0.75"/><stop offset="0.3" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#c7d6d3" stop-opacity="0.65"/></linearGradient>
<linearGradient id="gOil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a7a2a"/><stop offset="0.4" stop-color="#c9c25a"/><stop offset="1" stop-color="#6f6b25"/></linearGradient>
<linearGradient id="gSink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf9f4"/><stop offset="1" stop-color="#e2ddd1"/></linearGradient>
<linearGradient id="gHood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2cfab"/><stop offset="0.4" stop-color="#f1e3c7"/><stop offset="1" stop-color="#dcc7a0"/></linearGradient>
<linearGradient id="gFloorShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a1e" stop-opacity="0.28"/><stop offset="0.4" stop-color="#3b2a1e" stop-opacity="0.06"/><stop offset="1" stop-color="#3b2a1e" stop-opacity="0"/></linearGradient>
<linearGradient id="gBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6142"/><stop offset="1" stop-color="#5e4029"/></linearGradient>
<radialGradient id="gVignette" cx="0.5" cy="0.48" r="0.75"><stop offset="0.6" stop-color="#2a1d12" stop-opacity="0"/><stop offset="1" stop-color="#2a1d12" stop-opacity="0.22"/></radialGradient>
<radialGradient id="gPool"><stop offset="0" stop-color="#ffe9b8" stop-opacity="0.32"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient>
<radialGradient id="gShadow"><stop offset="0" stop-color="#2a1d12" stop-opacity="0.42"/><stop offset="0.6" stop-color="#2a1d12" stop-opacity="0.16"/><stop offset="1" stop-color="#2a1d12" stop-opacity="0"/></radialGradient>
<linearGradient id="gShadowR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1d12" stop-opacity="0.22"/><stop offset="1" stop-color="#2a1d12" stop-opacity="0"/></linearGradient>
<linearGradient id="gBeamLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c8" stop-opacity="0.22"/><stop offset="1" stop-color="#fff2c8" stop-opacity="0.03"/></linearGradient>
<pattern id="pTile" x="420" y="392" width="34" height="34" patternUnits="userSpaceOnUse">
  <rect width="34" height="34" fill="#f3ebda"/>
  <path d="M17,4C21,9 21,13 17,17C13,13 13,9 17,4ZM17,30C13,25 13,21 17,17C21,21 21,25 17,30ZM4,17C9,13 13,13 17,17C13,21 9,21 4,17ZM30,17C25,21 21,21 17,17C21,13 25,13 30,17Z" fill="#3e6e95" opacity="0.85"/>
  <circle cx="17" cy="17" r="3" fill="#e0a83a"/>
  <path d="M0,0L6,0A6,6 0 0 1 0,6ZM34,0L34,6A6,6 0 0 1 28,0ZM0,34L0,28A6,6 0 0 1 6,34ZM34,34L28,34A6,6 0 0 1 34,28Z" fill="#6f8f5a" opacity="0.8"/>
  <rect width="34" height="34" fill="none" stroke="#b9a98a" stroke-width="1"/>
</pattern>
<pattern id="pGingham" width="16" height="16" patternUnits="userSpaceOnUse">
  <rect width="16" height="16" fill="#f7efe1"/><rect width="16" height="8" fill="#b4483a" opacity="0.42"/><rect width="8" height="16" fill="#b4483a" opacity="0.42"/>
</pattern>
<pattern id="pTowel" width="10" height="10" patternUnits="userSpaceOnUse">
  <rect width="10" height="10" fill="#f4f1e8"/><rect width="10" height="3" fill="#3e6e95" opacity="0.55"/><rect width="3" height="10" fill="#3e6e95" opacity="0.55"/>
</pattern>
<pattern id="pRush" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
  <rect width="8" height="8" fill="#cda964"/><path d="M0,4L8,4" stroke="#9c7a3a" stroke-width="1.4"/>
</pattern>
<pattern id="pWicker" width="10" height="8" patternUnits="userSpaceOnUse">
  <rect width="10" height="8" fill="#c99a57"/><path d="M0,4C3,1 7,1 10,4M0,8C3,5 7,5 10,8" stroke="#8a6230" stroke-width="1.2" fill="none"/>
</pattern>
<pattern id="pBurlap" width="6" height="6" patternUnits="userSpaceOnUse">
  <rect width="6" height="6" fill="#c7ab78"/><path d="M0,3L6,3M3,0L3,6" stroke="#a88c58" stroke-width="1"/>
</pattern>
<pattern id="pHoles" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.3" fill="#3b2a1e" opacity="0.55"/></pattern>
<filter id="fGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0.23  0 0 0 0 0.17  0 0 0 0 0.11  0 0 0 0.55 0"/></filter>
<filter id="fWash" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="9"/><feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.24  0 0 0 0 0.12  0 0 0 0.35 -0.08"/></filter>
<filter id="pencil" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.3 0.52 0.84 0.9 0.94 0.965 0.985"/><feFuncG type="table" tableValues="0.28 0.5 0.82 0.88 0.925 0.95 0.97"/><feFuncB type="table" tableValues="0.25 0.46 0.76 0.83 0.87 0.9 0.92"/></feComponentTransfer></filter>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="3.5" result="d"/><feFlood flood-color="#e2a93b"/><feComposite in2="d" operator="in" result="o"/><feGaussianBlur in="o" stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="sel" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d"/><feFlood flood-color="#a23e2c"/><feComposite in2="d" operator="in" result="o"/><feGaussianBlur in="o" stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="pencilGlow" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0 0 0 1 0" result="g"/><feComponentTransfer in="g" result="p"><feFuncR type="table" tableValues="0.3 0.52 0.84 0.9 0.94 0.965 0.985"/><feFuncG type="table" tableValues="0.28 0.5 0.82 0.88 0.925 0.95 0.97"/><feFuncB type="table" tableValues="0.25 0.46 0.76 0.83 0.87 0.9 0.92"/></feComponentTransfer><feMorphology in="SourceAlpha" operator="dilate" radius="3.5" result="d"/><feFlood flood-color="#e2a93b"/><feComposite in2="d" operator="in" result="o"/><feGaussianBlur in="o" stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="p"/></feMerge></filter>
<filter id="pencilSel" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0 0 0 1 0" result="g"/><feComponentTransfer in="g" result="p"><feFuncR type="table" tableValues="0.3 0.52 0.84 0.9 0.94 0.965 0.985"/><feFuncG type="table" tableValues="0.28 0.5 0.82 0.88 0.925 0.95 0.97"/><feFuncB type="table" tableValues="0.25 0.46 0.76 0.83 0.87 0.9 0.92"/></feComponentTransfer><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d"/><feFlood flood-color="#a23e2c"/><feComposite in2="d" operator="in" result="o"/><feGaussianBlur in="o" stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="p"/></feMerge></filter>
<clipPath id="cWin"><rect x="460" y="140" width="300" height="360"/></clipPath>
<clipPath id="cScene"><rect width="1600" height="1000"/></clipPath>
`;

const rand = rng(7);

// ============ CEILING ============
{
  // a boarded ceiling: planks running across, closer together towards the back
  let s = R(0, 0, 1600, 62, '#d9b98a', { s: 'none' });
  const ys = [0, 15, 28, 39, 48, 55, 62];
  for (let i = 0; i < ys.length - 1; i++) {
    s += R(0, ys[i], 1600, ys[i + 1] - ys[i], i % 2 ? '#d4b280' : '#dcbf90', { s: 'none' });
    s += L(0, ys[i + 1], 1600, ys[i + 1], { s: '#8e6646', sw: 1, op: 0.7 });
  }
  // three joists running towards the back wall
  [160, 800, 1440].forEach(xb => {
    const xt = VPX + (xb - VPX) * (VPY - 0) / (VPY - 62);
    s += P(`M${r1(xt - 15)},0L${r1(xt + 15)},0L${xb + 12},62L${xb - 12},62Z`, '#8a6142', { sw: 1.3 });
    s += W(`M${r1(xt + 4)},0L${r1(xt + 15)},0L${xb + 12},62L${xb + 3},62Z`, '#5e4029', 0.4);
  });
  s += R(0, 0, 1600, 62, 'url(#gWallV)', { s: 'none' });
  add('soffitto', 'il soffitto', 'the ceiling', 1460, 36, s);
}
{
  let s = R(-2, 58, 1604, 28, 'url(#gBeam)', { sw: 1.6 });
  for (let i = 0; i < 9; i++) {
    const y = 64 + rand() * 18, x = rand() * 1500;
    s += P(curve([[x, y], [x + 60, y + 2], [x + 140, y - 1], [x + 220, y + 1]]), 'none', { s: '#3e2918', sw: 1, op: 0.45 });
  }
  s += W('M0,86L1600,86L1600,98L0,98Z', '#3b2a1e', 0.12);
  add('trave', 'la trave', 'the beam', 1360, 72, s);
}

// ============ WALL ============
{
  let s = R(0, 84, 1600, FL - 84, 'url(#gWall)', { s: 'none' });
  // watercolour mottling of the plaster
  const wr = rng(21);
  for (let i = 0; i < 26; i++) {
    const cx = wr() * 1600, cy = 100 + wr() * 640, rx = 40 + wr() * 120, ry = 20 + wr() * 70;
    s += W(roundBlob(cx, cy, rx, ry, 9, 0.5, wr), i % 3 ? '#c9ab7f' : '#fff6df', 0.11 + wr() * 0.08);
  }
  s += R(0, 84, 1600, FL - 84, 'url(#gWallV)', { s: 'none' });
  // a few hairline cracks
  s += P('M1475,120C1478,140 1471,152 1480,170C1484,180 1479,190 1482,204', 'none', { sw: 0.9, op: 0.35 });
  s += P('M128,640C135,655 130,664 138,676', 'none', { sw: 0.9, op: 0.3 });
  add('parete', 'la parete', 'the wall', 1440, 120, s, { alts: ['il muro'] });
}

// ============ FLOOR ============
{
  let s = PL([[0, FL], [1600, FL], [1600, 1000], [0, 1000]], '#c98257', { s: 'none' });
  const rows = [FL, 800, 826, 860, 904, 960, 1030];
  const fr = rng(33);
  const tones = ['#c98257', '#c27a50', '#cf8a5e', '#bd7449', '#d39066', '#c4805a'];
  for (let ri = 0; ri < rows.length - 1; ri++) {
    for (let x0 = -2400; x0 < 4000; x0 += 82) {
      const y1 = rows[ri], y2 = rows[ri + 1];
      const pts = [[XAT(x0, FL, y1), y1], [XAT(x0 + 82, FL, y1), y1], [XAT(x0 + 82, FL, y2), y2], [XAT(x0, FL, y2), y2]];
      if (pts[1][0] < -50 || pts[0][0] > 1650) continue;
      s += PL(pts, tones[Math.floor(fr() * tones.length)], { s: '#9a5a3a', sw: 1.1 });
      if (fr() < 0.35) s += PL([[pts[0][0] + 6, y1 + 2], [pts[1][0] - 10, y1 + 2], [pts[1][0] - 18, y1 + (y2 - y1) * 0.5], [pts[0][0] + 8, y1 + (y2 - y1) * 0.6]], '#f0c09a', { s: 'none', op: 0.18 });
    }
  }
  s += PL([[0, FL], [1600, FL], [1600, 1000], [0, 1000]], 'url(#gFloorShade)', { s: 'none' });
  add('pavimento', 'il pavimento', 'the floor', 1470, 990, s);
}
{
  let s = R(0, FL - 12, 1600, 12, '#9b6b47', { sw: 1.3 });
  s += L(0, FL - 9, 1600, FL - 9, { s: '#e1b68a', sw: 1, op: 0.5 });
  add('battiscopa', 'il battiscopa', 'the skirting board', 1590, 768, s);
}

// ============ THE VIEW (inside the window) ============
const view = [];
{
  view.push(['cielo', 'il cielo', 'the sky', 520, 160, R(460, 140, 300, 360, 'url(#gSky)', { s: 'none' })]);
  let sun = C(706, 206, 70, 'url(#gSun)', { s: 'none' }) + C(706, 206, 19, '#fdf0c8', { sw: 1.2, s: '#d9a441' });
  view.push(['sole', 'il sole', 'the sun', 706, 186, sun]);
  const cr = rng(5);
  let cloud = '';
  const cl = (cx, cy, w) => {
    const pts = [];
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; pts.push([cx + Math.cos(a) * w * (0.8 + cr() * 0.3), cy + Math.sin(a) * w * 0.32 * (0.7 + cr() * 0.6)]); }
    pts.push([cx + w * 0.9, cy + 6]); pts.push([cx - w * 0.9, cy + 6]);
    return P(blob(pts), '#fbf6ea', { s: '#b9b0a0', sw: 1.1 }) + W(`M${cx - w * 0.75},${cy + 3}L${cx + w * 0.75},${cy + 3}`, 'none');
  };
  cloud += cl(540, 196, 44) + cl(650, 262, 30) + cl(735, 160, 26);
  view.push(['nuvola', 'la nuvola', 'the cloud', 540, 176, cloud, { pl: ['le nuvole'] }]);
  // swallows
  const bird = (x, y, k) => P(`M${x - 9 * k},${y - 3 * k}C${x - 5 * k},${y - 4 * k} ${x - 2 * k},${y - 1 * k} ${x},${y + 1 * k}C${x + 2 * k},${y - 1 * k} ${x + 5 * k},${y - 4 * k} ${x + 9 * k},${y - 3 * k}C${x + 5 * k},${y - 1 * k} ${x + 2 * k},${y + 2 * k} ${x},${y + 4 * k}C${x - 2 * k},${y + 2 * k} ${x - 5 * k},${y - 1 * k} ${x - 9 * k},${y - 3 * k}Z`, '#2f3a44', { s: 'none' });
  view.push(['uccello', "l'uccello", 'the bird', 598, 226, bird(598, 238, 1.5) + bird(575, 256, 1.1) + bird(620, 262, 0.9) + HIT(570, 226, 62, 44), { alts: ['la rondine'], pl: ['gli uccelli', 'le rondini'] }]);
  // far hills
  let hills = P('M460,338C500,322 540,330 575,318C620,302 660,314 700,306C730,300 748,306 760,304L760,500L460,500Z', '#b7c1a3', { sw: 1, s: '#8d987b' });
  hills += P('M460,382C495,366 520,372 556,360C590,350 612,356 640,348L640,500L460,500Z', '#a3b486', { sw: 1.1, s: '#7f8f66' });
  hills += P('M590,396C625,372 664,352 700,346C728,342 748,350 760,356L760,500L590,500Z', '#97aa78', { sw: 1.1, s: '#788a5c' });
  hills += P('M460,462C520,440 590,446 650,436C700,428 735,434 760,430L760,500L460,500Z', '#8a9c64', { sw: 1.2, s: '#6e8050' });
  hills += W('M470,470C540,456 600,462 680,452', 'none');
  view.push(['collina', 'la collina', 'the hill', 520, 360, hills, { pl: ['le colline'] }]);
  // vineyard rows on the left hill
  let vg = '';
  for (let i = 0; i < 7; i++) {
    const y = 380 + i * 8;
    vg += P(`M${468 + i * 2},${y + 4}C${500},${y - 4} ${540},${y - 6} ${582 - i * 4},${y - 10}`, 'none', { s: '#56703a', sw: 2.1, dash: '3 2.2' });
  }
  view.push(['vigna', 'la vigna', 'the vineyard', 520, 384, vg + HIT(466, 366, 120, 60)]);
  // the road winding down
  let road = P('M700,352C690,372 660,382 650,396C640,412 668,422 652,438C636,454 590,456 560,500', 'none', { s: '#7c6a4c', sw: 8 }) + P('M700,352C690,372 660,382 650,396C640,412 668,422 652,438C636,454 590,456 560,500', 'none', { s: '#eedcb3', sw: 5.5 });
  view.push(['strada', 'la strada', 'the road', 648, 404, road + HIT(640, 390, 24, 30)]);
  // houses
  let houses = '', roofs = '';
  const hs = [[676, 326, 22, 18, '#ecd1a0'], [697, 322, 26, 22, '#e3c08b'], [722, 328, 20, 16, '#f0dcb4'], [741, 332, 18, 14, '#dfb987'], [652, 334, 18, 14, '#e8c896']];
  hs.forEach(([x, y, w, h, c]) => {
    houses += R(x, y, w, h, c, { sw: 1 }) + R(x + w * 0.25, y + h * 0.35, 3, 4, '#5b4a3a', { s: 'none' }) + R(x + w * 0.62, y + h * 0.35, 3, 4, '#5b4a3a', { s: 'none' });
    roofs += PL([[x - 3, y + 1], [x + w / 2, y - 7], [x + w + 3, y + 1]], TERRA, { sw: 1 });
  });
  view.push(['casa', 'la casa', 'the house', 709, 318, houses, { pl: ['le case'] }]);
  view.push(['tetto', 'il tetto', 'the roof', 734, 324, roofs, { pl: ['i tetti'] }]);
  let tower = R(664, 278, 13, 58, '#e6c48f', { sw: 1.1 }) + P('M666,290C666,284 675,284 675,290L675,298L666,298Z', '#4b3a2c', { s: 'none' }) + PL([[661, 279], [670.5, 262], [680, 279]], TERRA, { sw: 1 }) + L(670.5, 262, 670.5, 255, { sw: 1 });
  view.push(['campanile', 'il campanile', 'the bell tower', 670, 252, tower]);
  // cypresses
  let cyp = '';
  const cyps = [[641, 330, 34], [756, 330, 30], [705, 360, 26], [672, 382, 30], [662, 418, 34], [626, 446, 40], [598, 470, 44]];
  cyps.forEach(([x, y, h]) => {
    cyp += P(`M${x},${y - h}C${x + 5},${y - h * 0.6} ${x + 6},${y - h * 0.2} ${x + 3},${y}L${x - 3},${y}C${x - 6},${y - h * 0.2} ${x - 5},${y - h * 0.6} ${x},${y - h}Z`, '#3f5a3a', { s: '#283a25', sw: 1 });
    cyp += W(`M${x + 1},${y - h * 0.8}C${x + 4},${y - h * 0.5} ${x + 4},${y - h * 0.2} ${x + 2},${y - 2}`, '#6f8c5f', 0.6);
  });
  view.push(['cipresso', 'il cipresso', 'the cypress', 598, 424, cyp, { pl: ['i cipressi'] }]);
  // olive tree in the near field
  let olive = P('M520,500C522,486 514,478 518,466C521,456 532,452 530,440M518,466C510,458 500,456 494,446', 'none', { s: '#5b4636', sw: 5 }) + P('M520,500C522,486 514,478 518,466C521,456 532,452 530,440M518,466C510,458 500,456 494,446', 'none', { s: '#8a7058', sw: 2.6 });
  const or = rng(12);
  [[500, 432, 26, 14], [532, 426, 28, 15], [516, 412, 24, 13], [548, 440, 18, 10], [486, 446, 16, 9]].forEach(([x, y, rx, ry]) => {
    olive += P(roundBlob(x, y, rx, ry, 10, 0.35, or), '#8f9f7c', { s: '#5f6e52', sw: 1 });
    for (let k = 0; k < 6; k++) olive += E(x + (or() - 0.5) * rx * 1.4, y + (or() - 0.5) * ry * 1.2, 3, 1.3, '#c3cdb2', { s: 'none', op: 0.8 });
  });
  view.push(['olivo', "l'olivo", 'the olive tree', 516, 404, olive, { alts: ["l'ulivo"], pl: ['gli olivi', 'gli ulivi'] }]);
}
view.forEach(v => add(v[0], v[1], v[2], v[3], v[4], `<g clip-path="url(#cWin)">${v[5]}</g>`, v[6]));

// ============ WINDOW ============
{
  let s = '';
  // deep reveal (the wall's thickness), then the frame
  s += P('M446,126L774,126L760,140L460,140Z', '#d9c3a0', { sw: 1.2 });
  s += P('M446,126L460,140L460,500L446,505Z', '#e4d1b0', { sw: 1.2 });
  s += P('M774,126L760,140L760,500L774,505Z', '#cdb58f', { sw: 1.2 });
  s += P('M460,140L760,140L760,500L460,500ZM468,148L468,316L604,316L604,148ZM616,148L616,316L752,316L752,148ZM468,326L468,492L604,492L604,326ZM616,326L616,492L752,492L752,326Z', '#ede4d2', { sw: 1.5, extra: 'fill-rule="evenodd"' });
  s += L(468, 148, 604, 148, { s: '#fff', sw: 1, op: 0.7 }) + L(616, 148, 752, 148, { s: '#fff', sw: 1, op: 0.7 });
  // latch
  s += R(606, 300, 8, 22, BRASS, { sw: 1, rx: 2 });
  add('finestra', 'la finestra', 'the window', 476, 146, s);
}
{
  // green shutters folded open outside, glimpsed at the edges of the reveal
  let s = '';
  const sh = (x0, x1) => { let t = P(`M${x0},146L${x1},150L${x1},494L${x0},498Z`, '#5f7a55', { sw: 1.2 }); for (let y = 160; y < 492; y += 9) t += L(x0, y, x1, y + 1.5, { s: '#3f5639', sw: 1 }); return t; };
  s += sh(460, 470) + sh(750, 760);
  add('persiana', 'la persiana', 'the shutter', 755, 470, s + HIT(458, 146, 14, 350, 2) + HIT(748, 146, 14, 350, 2), { pl: ['le persiane'] });
}
{
  // the sill
  let s = P('M436,500L784,500L790,512L430,512Z', '#ece6da', { sw: 1.4 }) + R(430, 512, 360, 9, '#d8d0c0', { sw: 1.3 });
  s += W('M436,521L784,521L776,532L444,532Z', '#3b2a1e', 0.12);
  s += L(450, 504, 760, 504, { s: '#ffffff', sw: 1.2, op: 0.7 });
  add('davanzale', 'il davanzale', 'the windowsill', 780, 512, s);
}
{
  // lace curtains tied back
  let s = '';
  s += L(430, 120, 790, 120, { s: '#7d5233', sw: 4 }) + C(428, 120, 5, WOOD_D, { sw: 1 }) + C(792, 120, 5, WOOD_D, { sw: 1 });
  const cur = (side) => {
    const m = side < 0 ? 1 : -1, x0 = side < 0 ? 440 : 780;
    const top = `M${x0},122L${x0 + m * 62},122C${x0 + m * 52},200 ${x0 + m * 26},270 ${x0 + m * 22},318`;
    const d = `${top}C${x0 + m * 34},380 ${x0 + m * 46},440 ${x0 + m * 40},496L${x0 + m * 0},496Z`;
    let t = P(d, '#fbf7ef', { sw: 1.2, fo: 0.92 });
    for (let k = 1; k < 5; k++) t += P(`M${x0 + m * k * 12},124C${x0 + m * (k * 9)},220 ${x0 + m * (6 + k * 3)},290 ${x0 + m * (8 + k * 3)},318C${x0 + m * (10 + k * 6)},400 ${x0 + m * (8 + k * 7)},460 ${x0 + m * (6 + k * 7)},494`, 'none', { s: '#c9bfae', sw: 1 });
    t += E(x0 + m * 20, 318, 16, 6, '#d6a24a', { sw: 1.1 });
    for (let y = 140; y < 300; y += 26) t += C(x0 + m * 20, y, 2.4, 'none', { s: '#d8cfbe', sw: 0.9 });
    return t;
  };
  s += cur(-1) + cur(1);
  add('tenda', 'la tenda', 'the curtain', 448, 116, s, { pl: ['le tende'] });
}
// pots on the sill
{
  const br = rng(41);
  let s = P('M478,474L516,474L512,501L482,501Z', TERRA, { sw: 1.3 }) + R(475, 469, 44, 7, TERRA_L, { sw: 1.3 });
  for (let i = 0; i < 16; i++) {
    const x = 482 + br() * 32, y = 428 + br() * 40, a = (br() - 0.5) * 1.4;
    s += G(P('M0,0C6,-7 14,-6 18,0C14,6 6,7 0,0Z', i % 3 ? LEAF_L : LEAF, { s: LEAF_D, sw: 0.9 }) + L(1, 0, 15, 0, { s: LEAF_D, sw: 0.6 }), `translate(${r1(x)} ${r1(y)}) rotate(${r1(a * 57)}) translate(-9 0)`);
  }
  add('basilico', 'il basilico', 'the basil', 497, 424, s);
}
{
  const gr = rng(44);
  let s = P('M702,476L740,476L736,501L706,501Z', TERRA, { sw: 1.3 }) + R(699, 470, 44, 7, TERRA_L, { sw: 1.3 });
  for (let i = 0; i < 7; i++) {
    const x = 700 + gr() * 44, y = 452 + gr() * 18;
    s += P(roundBlob(x, y, 10, 8, 8, 0.4, gr), i % 2 ? '#6d8a45' : '#5c7a3a', { s: LEAF_D, sw: 0.9 });
  }
  [[712, 432], [732, 438], [722, 422], [746, 448]].forEach(([x, y]) => {
    s += L(x, y + 6, x - 2, y + 26, { s: LEAF_D, sw: 1.2 });
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; s += C(x + Math.cos(a) * 5, y + Math.sin(a) * 4.2, 3.6, k % 2 ? '#d8473a' : '#c23a2e', { s: RED_D, sw: 0.7 }); }
    s += C(x, y, 2, '#f4c460', { s: 'none' });
  });
  add('geranio', 'il geranio', 'the geranium', 722, 414, s);
}

// ============ DOOR ============
{
  let s = R(38, 172, 210, FL - 172 + 2, '#8a5d3b', { sw: 1.6 });
  s += R(52, 186, 182, FL - 186, WOOD, { sw: 1.5 });
  const panel = (x, y, w, h) => R(x, y, w, h, '#9a6840', { sw: 1.3 }) + R(x + 7, y + 7, w - 14, h - 14, '#b07c50', { sw: 1 }) + L(x + 7, y + 7, x + w - 7, y + 7, { s: '#5e3d24', sw: 1, op: 0.6 }) + L(x + 9, y + h - 8, x + w - 9, y + h - 8, { s: '#e2b788', sw: 1, op: 0.6 });
  s += panel(68, 204, 70, 250) + panel(150, 204, 70, 250) + panel(68, 520, 70, 230) + panel(150, 520, 70, 230);
  for (let i = 0; i < 6; i++) s += P(curve([[60 + i * 30, 190], [64 + i * 30, 420], [58 + i * 30, 600], [62 + i * 30, 770]]), 'none', { s: '#6b4429', sw: 0.8, op: 0.25 });
  s += W('M52,186L234,186L234,780L52,780Z', 'url(#gWallV)');
  s += P('M205,500C205,496 211,496 211,500L210,512L206,512Z', '#2d2016', { s: 'none' });
  add('porta', 'la porta', 'the door', 70, 182, s);
}
{
  let s = C(208, 476, 9, BRASS, { sw: 1.3 }) + P('M208,472L178,474C172,475 172,482 178,482L208,481Z', BRASS, { sw: 1.3 }) + L(182, 476, 204, 475, { s: '#fff4d0', sw: 1, op: 0.8 });
  add('maniglia', 'la maniglia', 'the handle', 200, 466, s + HIT(166, 462, 54, 26));
}
{
  // doormat, on the floor in front of the door
  let s = PL([[52, 786], [232, 786], [242, 818], [42, 818]], '#b38a54', { sw: 1.4 });
  s += PL([[60, 790], [224, 790], [232, 814], [52, 814]], 'none', { s: '#7a5a30', sw: 1, dash: '2 2' });
  for (let x = 66; x < 226; x += 5) s += L(x, 792, x - 2 + (x - 140) * 0.04, 812, { s: '#8a6a3a', sw: 0.7, op: 0.6 });
  add('zerbino', 'lo zerbino', 'the doormat', 142, 788, s);
}

// ============ COAT HOOKS, CALENDAR, SWITCH, UMBRELLA, BUCKET, BROOM ============
{
  let s = R(256, 262, 98, 16, WOOD, { sw: 1.4, rx: 2 });
  [272, 305, 338].forEach(x => { s += P(`M${x - 3},270L${x - 3},284C${x - 3},290 ${x + 6},290 ${x + 6},284L${x + 6},282`, 'none', { s: INK, sw: 4.2 }) + P(`M${x - 3},270L${x - 3},284C${x - 3},290 ${x + 6},290 ${x + 6},284L${x + 6},282`, 'none', { s: '#c9b48a', sw: 2 }); });
  add('attaccapanni', "l'attaccapanni", 'the coat rack', 350, 262, s);
}
decor(R(346, 296, 10, 160, 'url(#gShadowR)', { s: 'none' }) + R(434, 162, 8, 100, 'url(#gShadowR)', { s: 'none' }));
{
  // an olive-green jacket
  let s = P('M282,290C292,284 300,284 305,290C310,284 318,284 328,290L344,330L346,454L266,454L268,330Z', '#6f7a48', { sw: 1.5 });
  s += P('M305,290L296,344L305,370L314,344Z', '#5a6438', { sw: 1.2 });
  s += P('M268,330L262,440L274,446L278,346Z', '#5f6a3c', { sw: 1.2 }) + P('M344,330L350,440L338,446L334,346Z', '#5f6a3c', { sw: 1.2 });
  s += L(305, 370, 305, 452, { sw: 1.1 });
  [384, 408, 432].forEach(y => { s += C(310, y, 2.6, '#c9a05a', { sw: 0.9 }); });
  s += P('M282,400L296,400L296,412L282,412Z', 'none', { sw: 1 }) + P('M314,400L328,400L328,412L314,412Z', 'none', { sw: 1 });
  s += W('M330,300L346,454L330,454Z', '#2e341c', 0.25);
  add('giacca', 'la giacca', 'the jacket', 296, 452, s);
}
{
  // straw hat with a ribbon
  let s = E(273, 300, 34, 9, '#e3c27e', { sw: 1.4 }) + P('M253,299C253,278 293,278 293,299Z', '#e8ca8a', { sw: 1.4 });
  s += P('M254,293C266,297 280,297 292,293L292,299C280,303 266,303 254,299Z', '#b8402f', { sw: 1 });
  for (let i = 0; i < 6; i++) s += P(`M${246 + i * 10},${301}C${248 + i * 10},${298} ${252 + i * 10},${298} ${254 + i * 10},${301}`, 'none', { s: '#b8944e', sw: 0.8 });
  add('cappello', 'il cappello', 'the hat', 273, 278, s);
}
{
  let s = P('M338,286C326,300 324,330 330,344M338,286C350,300 352,330 348,344', 'none', { s: '#6b4429', sw: 2.4 });
  s += P('M318,344L360,344C364,344 366,348 366,352L370,394C370,398 366,400 362,400L316,400C312,400 308,398 308,394L312,352C312,348 314,344 318,344Z', '#9a5d36', { sw: 1.4 });
  s += P('M312,350L366,350L364,372C352,378 326,378 314,372Z', '#86502e', { sw: 1.2 }) + C(339, 372, 3, BRASS, { sw: 0.9 });
  add('borsa', 'la borsa', 'the bag', 340, 336, s);
}
{
  // wall calendar
  let s = L(397, 146, 380, 160, { sw: 1 }) + L(397, 146, 414, 160, { sw: 1 }) + C(397, 145, 2, '#5b4a3a', { s: 'none' });
  s += R(362, 158, 70, 104, '#f8f3e6', { sw: 1.4 });
  s += R(368, 164, 58, 40, '#8fb3c9', { sw: 1 }) + P('M368,190C382,184 396,192 410,186C418,183 424,186 426,186L426,204L368,204Z', '#3e6e95', { s: 'none' }) + P('M388,190L396,178L404,190Z', '#f8f3e6', { sw: 0.8 }) + C(414, 172, 4, '#f2d27a', { s: 'none' });
  for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) s += R(368 + c * 8.3, 210 + r * 9.6, 6, 6.6, r === 2 && c === 4 ? '#f3d6cf' : 'none', { s: '#b9ad97', sw: 0.6 });
  s += C(404.6, 232.4, 6.5, 'none', { s: RED, sw: 1.3 });
  add('calendario', 'il calendario', 'the calendar', 397, 152, s);
}
{
  let s = R(392, 464, 20, 28, '#f3eee2', { sw: 1.3, rx: 3 }) + R(398, 470, 8, 16, '#e1d9c8', { sw: 1, rx: 2 }) + L(399, 474, 405, 474, { s: '#fff', sw: 1 });
  add('interruttore', "l'interruttore", 'the light switch', 402, 462, s + HIT(386, 458, 32, 40));
}
{
  // umbrella leaning in the corner
  let s = P('M266,600C252,602 250,620 262,624', 'none', { s: '#4a3020', sw: 4.5 });
  s += L(264, 622, 262, 640, { s: '#4a3020', sw: 3 });
  s += P('M262,640C270,660 276,720 276,760L268,770C258,730 252,680 256,646Z', '#8c3a2e', { sw: 1.4 });
  s += P('M262,646C262,690 266,730 270,766', 'none', { s: '#5e2219', sw: 1 }) + L(270, 768, 272, 782, { sw: 2 });
  s += R(257, 660, 16, 6, '#6e2a20', { sw: 1, rx: 2 });
  add('ombrello', "l'ombrello", 'the umbrella', 260, 606, s + HIT(248, 598, 34, 186));
}
{
  // zinc bucket
  let s = P('M296,734L346,734L342,784L300,784Z', '#a3abab', { sw: 1.4 });
  s += E(321, 734, 25, 6, '#c8cdcc', { sw: 1.3 }) + E(321, 735, 20, 4, '#6f7676', { s: 'none' });
  s += L(298, 752, 344, 752, { s: '#7c8484', sw: 1.2 }) + L(299, 770, 343, 770, { s: '#7c8484', sw: 1.2 });
  s += P('M298,734C298,712 344,712 344,734', 'none', { sw: 1.4 });
  s += W('M330,736L342,736L340,782L332,782Z', '#ffffff', 0.25);
  add('secchio', 'il secchio', 'the bucket', 321, 714, s);
}
{
  // a broom of broomcorn (saggina)
  let s = L(372, 516, 384, 742, { s: INK, sw: 6 }) + L(372, 516, 384, 742, { s: '#c4935f', sw: 3.6 });
  s += P('M374,738L394,738L414,780L358,782Z', '#d4b16a', { sw: 1.4 });
  for (let i = 0; i < 9; i++) s += L(378 + i * 2, 742, 362 + i * 6.3, 780, { s: '#a88a45', sw: 0.8 });
  s += R(372, 740, 24, 6, '#b8402f', { sw: 1 }) + R(373, 752, 24, 4, '#b8402f', { sw: 0.8 });
  add('scopa', 'la scopa', 'the broom', 374, 510, s + HIT(364, 510, 24, 240));
}

// ============ BACKSPLASH TILES & SOCKET ============
{
  let s = R(420, 521, 440, 28, 'url(#pTile)', { sw: 1.2 }) + R(860, 392, 410, 157, 'url(#pTile)', { sw: 1.2 });
  add('piastrella', 'la piastrella', 'the tile', 1270, 540, s, { pl: ['le piastrelle'] });
}
{
  let s = R(1070, 466, 24, 24, '#f3eee2', { sw: 1.3, rx: 3 }) + C(1078, 478, 1.8, INK, { s: 'none' }) + C(1086, 478, 1.8, INK, { s: 'none' });
  add('presa', 'la presa', 'the socket', 1082, 462, s + HIT(1066, 462, 32, 32));
}

// ============ HOOD, GARLIC, CHILLIES, CLOCK, SHELF ============
{
  let s = R(945, 84, 50, 168, 'url(#gHood)', { sw: 1.4 });
  s += P('M945,250L995,250L1062,370L878,370Z', 'url(#gHood)', { sw: 1.5 });
  s += R(872, 368, 196, 24, WOOD, { sw: 1.5 }) + L(874, 374, 1066, 374, { s: '#e2b788', sw: 1, op: 0.5 });
  s += W('M995,250L1062,370L1030,370L985,258Z', '#7a5a34', 0.18);
  s += W('M945,250L878,370L898,370L950,262Z', '#ffffff', 0.25);
  s += W('M872,392L1068,392L1060,404L880,404Z', '#3b2a1e', 0.18);
  add('cappa', 'la cappa', 'the cooker hood', 970, 254, s);
}
{
  // garlic plait hanging from a nail
  let s = C(832, 276, 2, '#5b4a3a', { s: 'none' }) + P('M832,278C826,300 838,320 830,340C824,360 836,380 832,400', 'none', { s: '#c9a76a', sw: 5 });
  [[828, 300], [838, 316], [826, 334], [838, 352], [828, 370], [836, 388]].forEach(([x, y], i) => {
    s += P(`M${x},${y - 11}C${x + 11},${y - 8} ${x + 12},${y + 8} ${x},${y + 10}C${x - 12},${y + 8} ${x - 11},${y - 8} ${x},${y - 11}Z`, i % 2 ? '#f1e8dc' : '#ede0d6', { sw: 1.1 });
    s += P(`M${x},${y - 10}C${x - 3},${y - 2} ${x - 3},${y + 5} ${x},${y + 9}M${x},${y - 10}C${x + 4},${y - 2} ${x + 4},${y + 5} ${x},${y + 9}`, 'none', { s: '#b19aa8', sw: 0.8 });
    s += W(`M${x + 3},${y - 8}C${x + 9},${y - 3} ${x + 8},${y + 5} ${x + 2},${y + 8}Z`, '#b9a0b6', 0.4);
  });
  add('aglio', "l'aglio", 'the garlic', 832, 272, s);
}
{
  let s = C(862, 252, 2, '#5b4a3a', { s: 'none' }) + L(862, 254, 860, 378, { s: '#8a7a5a', sw: 1 });
  for (let i = 0; i < 9; i++) {
    const y = 268 + i * 13, side = i % 2 ? 1 : -1;
    s += P(`M860,${y}C${860 + side * 6},${y + 2} ${860 + side * 9},${y + 10} ${860 + side * 8},${y + 18}C${860 + side * 4},${y + 12} ${860 + side * 2},${y + 6} 860,${y}Z`, i % 3 ? '#c0392b' : '#a52d22', { sw: 0.9 });
    s += L(860, y - 2, 860 + side * 2, y + 2, { s: LEAF, sw: 1.6 });
  }
  add('peperoncino', 'il peperoncino', 'the chilli', 862, 248, s + HIT(848, 250, 26, 140), { pl: ['i peperoncini'] });
}
decor(E(1190, 198, 44, 44, 'url(#gShadow)', { s: 'none', op: 0.6 }));
{
  // wall clock
  let s = C(1182, 190, 40, WOOD, { sw: 1.6 }) + C(1182, 190, 33, '#fbf6ea', { sw: 1.2 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s += L(1182 + Math.cos(a) * 27, 190 + Math.sin(a) * 27, 1182 + Math.cos(a) * (i % 3 ? 30 : 31.5), 190 + Math.sin(a) * (i % 3 ? 30 : 31.5), { sw: i % 3 ? 1 : 2 }); }
  s += L(1182, 190, 1182 + Math.cos(-2.2) * 16, 190 + Math.sin(-2.2) * 16, { sw: 2.6 });
  s += L(1182, 190, 1182 + Math.cos(0.5) * 24, 190 + Math.sin(0.5) * 24, { sw: 1.6 });
  s += C(1182, 190, 2.6, INK, { s: 'none' }) + W('M1158,170C1166,160 1178,156 1190,158C1176,162 1166,168 1160,178Z', '#ffffff', 0.7);
  add('orologio', "l'orologio", 'the clock', 1182, 150, s);
}
{
  let s = R(1094, 318, 176, 12, WOOD_L, { sw: 1.4 });
  [1112, 1252].forEach(x => { s += P(`M${x},330L${x},356C${x},360 ${x - 2},362 ${x - 6},360M${x},330C${x - 14},332 ${x - 18},344 ${x - 10},350`, 'none', { s: '#3b2a1e', sw: 2.4 }); });
  s += W('M1094,330L1270,330L1266,340L1098,340Z', '#3b2a1e', 0.15);
  add('mensola', 'la mensola', 'the shelf', 1100, 322, s);
}
{
  // tall glass jar
  let s = R(1103, 254, 28, 64, 'url(#gGlass)', { s: '#6f8a8a', sw: 1.3, rx: 4 }) + R(1100, 247, 34, 9, '#b98e5c', { sw: 1.2, rx: 2 });
  s += P('M1136,286C1136,276 1166,276 1166,286L1166,312C1166,318 1136,318 1136,312Z', 'url(#gGlass)', { s: '#6f8a8a', sw: 1.3 }) + E(1151, 280, 15, 4, '#9b7b52', { sw: 1.1 });
  add('barattolo', 'il barattolo', 'the jar', 1104, 244, s);
}
{
  let s = '';
  for (let i = 0; i < 11; i++) s += L(1106 + i * 2.2, 244 - (i % 3) * 3, 1107 + i * 2.1, 314, { s: '#d7a74b', sw: 1.4 });
  add('pasta', 'la pasta', 'the pasta', 1118, 238, s + HIT(1104, 236, 26, 80), { alts: ['gli spaghetti'] });
}
{
  let s = '';
  const br = rng(77);
  for (let i = 0; i < 22; i++) s += E(1140 + br() * 22, 290 + br() * 22, 2.4, 1.6, i % 2 ? '#5b3520' : '#6e4127', { s: 'none' });
  add('caffè', 'il caffè', 'the coffee', 1151, 292, s + HIT(1136, 284, 30, 32));
}
{
  // majolica teapot
  let s = P('M1176,286C1170,286 1166,300 1172,312C1176,318 1214,318 1218,312C1224,300 1220,286 1214,286Z', '#f2ede0', { sw: 1.4 });
  s += P('M1172,296C1162,294 1158,284 1152,280L1156,278C1162,282 1166,288 1174,290', '#f2ede0', { sw: 1.2 });
  s += P('M1217,292C1230,290 1232,308 1218,310', 'none', { sw: 2.6 });
  s += P('M1182,286C1184,276 1206,276 1208,286Z', '#f2ede0', { sw: 1.2 }) + C(1195, 274, 3, BLUE, { sw: 0.9 });
  s += P('M1176,300C1186,294 1194,306 1204,298C1210,294 1214,298 1216,300', 'none', { s: BLUE, sw: 2 }) + C(1190, 308, 2, '#e0a83a', { s: 'none' }) + C(1204, 308, 2, '#e0a83a', { s: 'none' });
  add('teiera', 'la teiera', 'the teapot', 1195, 268, s);
}
{
  let s = P('M1224,302C1224,316 1250,316 1250,302Z', '#b9b2a4', { sw: 1.3 }) + E(1237, 302, 13, 3.5, '#d6d0c4', { sw: 1.1 }) + L(1240, 300, 1252, 284, { s: INK, sw: 4.4 }) + L(1240, 300, 1252, 284, { s: '#cfc8b9', sw: 2.4 });
  add('mortaio', 'il mortaio', 'the mortar', 1237, 290, s + HIT(1222, 282, 34, 36));
}
{
  let s = R(1254, 262, 13, 56, '#8f2f22', { sw: 1.3 }) + L(1254, 272, 1267, 272, { s: '#e0a83a', sw: 1.2 }) + L(1254, 306, 1267, 306, { s: '#e0a83a', sw: 1.2 });
  add('libro', 'il libro', 'the book', 1260, 258, s + HIT(1250, 258, 20, 60));
}
// the rail and what hangs from it
{
  decor(L(1098, 412, 1264, 412, { s: INK, sw: 4 }) + L(1098, 412, 1264, 412, { s: '#b9bebe', sw: 2.2 }) + C(1098, 412, 3.5, '#7a7f80', { sw: 1 }) + C(1264, 412, 3.5, '#7a7f80', { sw: 1 }));
}
{
  let s = P('M1118,412C1114,416 1114,420 1118,422', 'none', { sw: 1.2 }) + R(1115, 420, 6, 62, 'url(#gAlu)', { sw: 1.1, rx: 3 }) + P('M1104,482C1104,502 1132,502 1132,482Z', 'url(#gAlu)', { sw: 1.3 });
  add('mestolo', 'il mestolo', 'the ladle', 1118, 408, s + HIT(1102, 412, 32, 92));
}
{
  let s = P('M1150,412C1146,416 1146,420 1150,422', 'none', { sw: 1.2 }) + R(1147, 420, 7, 30, WOOD_L, { sw: 1.1, rx: 3 });
  for (let k = -3; k <= 3; k++) s += P(`M1150,450C${1150 + k * 5},462 ${1150 + k * 7},486 1150,502`, 'none', { s: '#7a7f80', sw: 1 });
  add('frusta', 'la frusta', 'the whisk', 1150, 408, s + HIT(1134, 412, 34, 92));
}
{
  let s = P('M1186,412C1182,416 1182,420 1186,424', 'none', { sw: 1.2 }) + P('M1178,424L1194,424L1200,488L1172,488Z', 'url(#gAlu)', { sw: 1.3 });
  s += R(1176, 440, 20, 42, 'url(#pHoles)', { s: 'none' }) + P('M1180,424C1180,416 1192,416 1192,424', 'none', { sw: 1.6 });
  add('grattugia', 'la grattugia', 'the grater', 1186, 408, s);
}
{
  let s = P('M1232,412C1228,416 1228,420 1232,424', 'none', { sw: 1.2 }) + P('M1206,432C1206,470 1258,470 1258,432Z', '#c7cccc', { sw: 1.3 });
  s += R(1208, 434, 48, 26, 'url(#pHoles)', { s: 'none' }) + E(1232, 432, 26, 5, '#e3e6e5', { sw: 1.2 }) + P('M1224,424L1240,424L1236,430L1228,430Z', '#c7cccc', { sw: 1 });
  s += L(1218, 466, 1214, 472, { sw: 2.2 }) + L(1246, 466, 1250, 472, { sw: 2.2 });
  add('scolapasta', 'lo scolapasta', 'the colander', 1232, 408, s);
}

// ============ LOWER CABINETS, WORKTOP, OVEN ============
{
  let s = '';
  const doorAt = (x, w) => R(x, 626, w, 142, SAGE, { sw: 1.4 }) + R(x + 9, 636, w - 18, 122, SAGE_D, { sw: 1 }) + R(x + 14, 641, w - 28, 112, SAGE, { s: 'none' }) + C(x + (x < 700 ? w - 14 : 14), 652, 3.4, BRASS, { sw: 1 });
  s += doorAt(424, 108) + doorAt(712, 70) + doorAt(782, 76) + doorAt(1082, 92) + doorAt(1176, 92);
  add('sportello', 'lo sportello', 'the cupboard door', 1222, 700, s, { pl: ['gli sportelli'] });
}
{
  let s = '';
  const dr = (x, w) => R(x, 584, w, 40, SAGE, { sw: 1.4 }) + R(x + w / 2 - 14, 600, 28, 6, BRASS, { sw: 1, rx: 3 });
  s += dr(424, 108) + dr(712, 146) + dr(1082, 184);
  add('cassetto', 'il cassetto', 'the drawer', 1174, 590, s, { pl: ['i cassetti'] });
}
{
  // the plinth and the worktop (not a thing to name)
  decor(R(420, 768, 850, 14, '#5d4a36', { sw: 1.2 }) + W('M420,782L1270,782L1270,796L420,796Z', '#3b2a1e', 0.18) +
    P('M418,548L1272,548L1276,566L414,566Z', '#c79a62', { sw: 1.4 }) + R(414, 566, 862, 16, '#a97c48', { sw: 1.4 }) + L(416, 569, 1274, 569, { s: '#e7c393', sw: 1, op: 0.6 }));
}
{
  let s = R(862, 582, 216, 186, '#efe6d2', { sw: 1.5 }) + R(866, 586, 208, 34, '#e3d8c0', { sw: 1.2 });
  s += R(886, 646, 168, 94, '#e6dcc6', { sw: 1.3, rx: 4 }) + R(896, 656, 148, 70, 'url(#gOvenWin)', { sw: 1.3, rx: 3 });
  s += L(876, 760, 1064, 760, { sw: 1 });
  s += R(884, 630, 172, 8, 'url(#gChrome)', { sw: 1.2, rx: 4 });
  s += W('M900,660L920,660L906,722L898,722Z', '#ffffff', 0.18);
  add('forno', 'il forno', 'the oven', 1060, 648, s);
}
{
  let s = P('M914,706L1026,706L1020,722L920,722Z', '#9a9e9e', { sw: 1.2 });
  for (let i = 0; i < 3; i++) s += P(`M918,${706 - i * 4}C950,${702 - i * 4} 990,${704 - i * 4} 1022,${702 - i * 4}`, 'none', { s: i ? '#e0b45a' : '#c25a35', sw: 3.6 });
  s += W('M918,694C960,690 990,692 1022,690L1022,706L918,706Z', '#e7a35b', 0.6);
  add('teglia', 'la teglia', 'the baking tin', 970, 690, s + HIT(912, 686, 118, 38));
}
{
  let s = '';
  [886, 922, 958, 994, 1030].forEach((x, i) => { s += C(x + 12, 603, 8.5, '#2f2a26', { sw: 1.2 }) + L(x + 12, 596, x + 12, 603, { s: '#d8d0c0', sw: 1.6 }); });
  add('manopola', 'la manopola', 'the knob', 1042, 594, s, { pl: ['le manopole'] });
}
{
  // tea towel over the oven bar
  let s = P('M902,628C912,624 942,624 952,628L956,700C944,706 912,706 900,700Z', 'url(#pTowel)', { sw: 1.3 });
  s += P('M902,628C912,624 942,624 952,628L952,640C940,636 914,636 902,640Z', '#e9e4d6', { sw: 1.1 });
  add('strofinaccio', 'lo strofinaccio', 'the tea towel', 928, 624, s);
}

// ============ SINK ============
{
  let s = R(522, 562, 180, 82, 'url(#gSink)', { sw: 1.6, rx: 4 }) + P('M532,552L692,552L696,564L528,564Z', '#8f9696', { sw: 1.2 });
  s += L(526, 572, 698, 572, { s: '#cfc8b8', sw: 1 }) + W('M690,566L700,566L700,640L690,640Z', '#9c9282', 0.25);
  add('lavandino', 'il lavandino', 'the sink', 548, 640, s);
}
{
  let s = P('M612,554L612,520C612,502 640,502 640,520L640,530', 'none', { s: INK, sw: 6.6 }) + P('M612,554L612,520C612,502 640,502 640,520L640,530', 'none', { s: BRASS, sw: 4 });
  s += R(605, 548, 14, 8, BRASS, { sw: 1.2, rx: 2 }) + L(594, 546, 602, 546, { s: INK, sw: 4 }) + L(594, 546, 602, 546, { s: BRASS, sw: 2 }) + L(622, 546, 630, 546, { s: INK, sw: 4 }) + L(622, 546, 630, 546, { s: BRASS, sw: 2 });
  s += P('M637,530L643,530L642,536L638,536Z', '#9b7a34', { sw: 1 }) + L(617, 512, 630, 506, { s: '#fff2c8', sw: 1.2, op: 0.8 });
  add('rubinetto', 'il rubinetto', 'the tap', 626, 498, s + HIT(590, 500, 56, 58));
}
{
  let s = E(560, 550, 17, 4, '#e8e4da', { sw: 1.1 }) + R(549, 540, 22, 9, '#e7c3cf', { sw: 1.1, rx: 4 }) + L(553, 543, 563, 543, { s: '#fff', sw: 1, op: 0.8 });
  add('sapone', 'il sapone', 'the soap', 560, 534, s);
}
{
  let s = R(666, 541, 28, 7, '#4f8a43', { sw: 1.1, rx: 1.5 }) + R(666, 532, 28, 10, '#efd067', { sw: 1.1, rx: 3 });
  for (let i = 0; i < 5; i++) s += C(671 + i * 5, 537, 1, '#c9a43c', { s: 'none' });
  add('spugna', 'la spugna', 'the sponge', 680, 526, s);
}
{
  // dish rack, plates, a cup
  let s = R(430, 520, 84, 30, 'none', { s: '#7a7f80', sw: 1.4, rx: 2 });
  for (let x = 436; x < 512; x += 8) s += L(x, 520, x, 550, { s: '#7a7f80', sw: 1 });
  s += L(430, 536, 514, 536, { s: '#7a7f80', sw: 1 }) + R(428, 548, 88, 4, '#7a7f80', { sw: 1 });
  add('scolapiatti', 'lo scolapiatti', 'the dish rack', 444, 518, s);
}
{
  let s = '';
  [[446, 0.94], [462, 0.97], [478, 1]].forEach(([x, k]) => { s += E(x, 518, 8 * k, 34 * k, '#f8f5ee', { sw: 1.3 }) + E(x + 1, 518, 4.5 * k, 24 * k, 'none', { s: BLUE_L, sw: 1.1 }); });
  add('piatto', 'il piatto', 'the plate', 462, 482, s, { pl: ['i piatti'] });
}

// ============ CUTTING BOARD ============
{
  let s = P('M714,546L834,546C842,546 846,550 846,553L846,558L714,558Z', '#d9ac70', { sw: 1.3 }) + R(714, 556, 132, 6, '#b88a52', { sw: 1.2 }) + C(836, 551, 3, '#a27748', { sw: 0.9 });
  add('tagliere', 'il tagliere', 'the chopping board', 724, 560, s);
}
{
  let s = '';
  [[732, 534, 13], [754, 538, 10]].forEach(([x, y, r]) => {
    s += C(x, y, r, '#cf3b2b', { sw: 1.3 }) + P(`M${x - r * 0.5},${y - r * 0.4}C${x - r * 0.2},${y - r * 0.8} ${x + r * 0.3},${y - r * 0.8} ${x + r * 0.3},${y - r * 0.6}`, 'none', { s: '#ffb3a6', sw: 1.6, op: 0.8 });
    s += P(`M${x},${y - r + 1}L${x - 5},${y - r - 2}M${x},${y - r + 1}L${x + 5},${y - r - 3}M${x},${y - r + 1}L${x + 1},${y - r - 5}`, 'none', { s: LEAF_D, sw: 1.6 });
  });
  add('pomodoro', 'il pomodoro', 'the tomato', 732, 514, s, { pl: ['i pomodori'] });
}
{
  let s = P('M780,546C764,546 762,528 774,520C778,514 780,512 780,506C780,512 782,514 786,520C798,528 796,546 780,546Z', '#c98a3e', { sw: 1.3 });
  s += P('M780,508C776,520 774,534 778,546M780,508C786,520 788,534 784,546', 'none', { s: '#8a5a24', sw: 0.9 }) + L(780, 506, 778, 498, { s: '#9b7b3e', sw: 1.4 });
  add('cipolla', 'la cipolla', 'the onion', 780, 496, s);
}
{
  let s = '';
  [[800, 544, 836, 538], [804, 552, 842, 550]].forEach(([x1, y1, x2, y2]) => {
    s += P(`M${x1},${y1 - 4}L${x2},${y2 - 1}L${x2 + 2},${y2 + 1}L${x1},${y1 + 4}Z`, '#e07a2c', { sw: 1.2 });
    s += P(`M${x1},${y1}C${x1 - 8},${y1 - 6} ${x1 - 12},${y1 - 16} ${x1 - 10},${y1 - 24}M${x1},${y1}C${x1 - 4},${y1 - 10} ${x1 + 2},${y1 - 18} ${x1 + 4},${y1 - 26}`, 'none', { s: LEAF, sw: 1.8 });
  });
  add('carota', 'la carota', 'the carrot', 818, 524, s, { pl: ['le carote'] });
}
{
  let s = P('M724,566L780,562L782,566L726,570Z', '#d7dcdc', { sw: 1.1 }) + R(782, 560, 26, 8, '#3a2a1e', { s: 'none', rx: 2 }) + C(790, 564, 1, '#c9b48a', { s: 'none' }) + C(800, 564, 1, '#c9b48a', { s: 'none' });
  add('coltello', 'il coltello', 'the knife', 770, 572, s + HIT(720, 556, 92, 18));
}

// ============ HOB AND WHAT'S ON IT ============
{
  let s = R(866, 540, 208, 10, '#2f2a26', { sw: 1.2, rx: 2 });
  [904, 966, 1032].forEach(x => { s += R(x - 20, 536, 40, 5, '#463f39', { sw: 1 }); });
  add('fornello', 'il fornello', 'the burner', 1050, 546, s, { pl: ['i fornelli'] });
}
{
  let s = P('M888,486L972,486L968,538C968,544 892,544 892,538Z', 'url(#gCopper)', { sw: 1.5 });
  s += P('M888,494C878,494 876,504 886,506M972,494C982,494 984,504 974,506', 'none', { s: INK, sw: 4 }) + P('M888,494C878,494 876,504 886,506M972,494C982,494 984,504 974,506', 'none', { s: '#d98a55', sw: 2 });
  s += W('M906,490L916,490L914,538L908,538Z', '#fff0d8', 0.45);
  add('pentola', 'la pentola', 'the pot', 930, 520, s);
}
{
  let s = P('M884,486C884,472 976,472 976,486Z', 'url(#gCopper)', { sw: 1.4 }) + L(884, 486, 976, 486, { sw: 1.5 });
  s += R(924, 464, 12, 8, '#3b2a1e', { s: 'none', rx: 3 });
  add('coperchio', 'il coperchio', 'the lid', 930, 460, s);
}
{
  let s = '';
  [[912, 0], [934, 1], [956, 0]].forEach(([x, k]) => {
    const d = `M${x},466C${x - 8},450 ${x + 10},440 ${x + 2},424C${x - 6},410 ${x + 8},400 ${x + 4 + k * 4},388`;
    s += P(d, 'none', { s: '#ffffff', sw: 7, op: 0.55 }) + P(d, 'none', { s: '#d5cdbc', sw: 1, op: 0.8 });
  });
  add('vapore', 'il vapore', 'the steam', 934, 384, s + HIT(898, 386, 74, 80));
}
{
  // the moka
  let s = P('M990,540L1024,540L1020,512L994,512Z', 'url(#gAlu)', { sw: 1.3 });
  s += P('M994,512L1020,512L1014,506L1000,506Z', '#9ca1a1', { sw: 1.1 });
  s += P('M1000,506L1014,506L1022,478L992,478Z', 'url(#gAlu)', { sw: 1.3 });
  s += P('M992,478C994,470 1020,470 1022,478Z', '#c9cdcc', { sw: 1.2 }) + C(1007, 470, 3, '#2f2a26', { sw: 0.8 });
  s += P('M992,482L984,486L988,490L994,488', '#b9bebe', { sw: 1 });
  s += P('M1021,482C1034,482 1036,504 1020,504', 'none', { sw: 4.8 }) + L(1007, 512, 1007, 540, { s: '#6f7474', sw: 1 }) + L(998, 478, 998, 506, { s: '#f4f6f5', sw: 1, op: 0.6 });
  add('caffettiera', 'la caffettiera', 'the moka pot', 1007, 466, s);
}
{
  let s = P('M1036,530L1082,530C1082,540 1078,542 1072,542L1046,542C1040,542 1036,540 1036,530Z', '#2f2a26', { sw: 1.3 }) + E(1059, 530, 23, 3.5, '#4a433d', { sw: 1.1 });
  s += P('M1080,532L1126,524C1130,524 1132,528 1128,530L1082,538Z', '#2f2a26', { sw: 1.2 });
  add('padella', 'la padella', 'the frying pan', 1059, 520, s);
}

// ============ RIGHT WORKTOP ============
{
  // a vintage kitchen scale
  let s = P('M1100,556L1150,556L1144,532L1106,532Z', '#b8402f', { sw: 1.3 }) + C(1125, 540, 7, '#fbf6ea', { sw: 1 }) + L(1125, 540, 1129, 535, { s: RED_D, sw: 1 });
  s += R(1120, 522, 10, 10, '#8f2f22', { sw: 1 }) + P('M1102,522C1102,512 1148,512 1148,522Z', '#d9dcdc', { sw: 1.3 });
  add('bilancia', 'la bilancia', 'the scales', 1125, 506, s);
}
{
  let s = '';
  [[1166, 532], [1178, 528], [1190, 534]].forEach(([x, y]) => { s += E(x, y, 7, 9, '#f4e3c8', { sw: 1.1 }); });
  s += P('M1156,536L1200,536C1200,552 1156,552 1156,536Z', '#e9e3d4', { sw: 1.3 }) + L(1160, 542, 1196, 542, { s: BLUE, sw: 1.6 });
  add('uovo', "l'uovo", 'the egg', 1178, 516, s, { pl: ['le uova'] });
}
{
  let s = P('M1206,556L1244,556L1242,512L1236,504L1214,504L1208,512Z', '#efe9dc', { sw: 1.3 }) + P('M1214,504L1236,504L1232,498L1218,498Z', '#e3dccb', { sw: 1 });
  s += R(1214, 524, 22, 14, 'none', { s: '#c9a05a', sw: 1 }) + C(1225, 531, 3, '#d8b45e', { s: 'none' });
  s += W('M1198,558C1204,552 1214,553 1220,558Z', '#ffffff', 0.9);
  add('farina', 'la farina', 'the flour', 1225, 494, s);
}
{
  let s = P('M1244,556L1262,556L1262,500C1262,494 1258,490 1256,484L1256,470L1250,470L1250,484C1248,490 1244,494 1244,500Z', 'url(#gOil)', { sw: 1.3 });
  s += R(1249, 462, 8, 9, '#8a6a3a', { sw: 1 }) + W('M1247,504L1251,504L1251,552L1247,552Z', '#fff7c8', 0.5);
  add('olio', "l'olio", 'the oil', 1253, 458, s, { alts: ['la bottiglia'] });
}
{
  let s = R(1146, 559, 96, 8, WOOD_L, { sw: 1.2, rx: 4 }) + R(1136, 560, 12, 6, WOOD, { sw: 1, rx: 3 }) + R(1240, 560, 12, 6, WOOD, { sw: 1, rx: 3 });
  add('mattarello', 'il mattarello', 'the rolling pin', 1194, 556, s + HIT(1134, 554, 120, 18));
}

// ============ FRIDGE ============
{
  let s = P('M1290,330C1290,312 1302,300 1320,300L1432,300C1450,300 1462,312 1462,330L1462,778L1290,778Z', 'url(#gFridge)', { sw: 1.6 });
  s += L(1290, 420, 1462, 420, { sw: 1.3 }) + R(1300, 778, 14, 6, '#5b4a3a', { s: 'none' }) + R(1438, 778, 14, 6, '#5b4a3a', { s: 'none' });
  s += W('M1300,320C1302,312 1310,306 1318,306L1318,770L1300,770Z', '#ffffff', 0.4);
  s += R(1356, 326, 40, 10, '#d8cdb2', { sw: 1, rx: 4 });
  add('frigorifero', 'il frigorifero', 'the fridge', 1300, 300, s);
}
{
  let s = R(1438, 354, 9, 52, 'url(#gChrome)', { sw: 1.2, rx: 4 }) + R(1438, 444, 9, 92, 'url(#gChrome)', { sw: 1.2, rx: 4 });
  items.push({ id: 'maniglia', svg: s + HIT(1432, 350, 22, 190), same: true });
}
{
  let s = P('M1318,466L1370,462L1374,514L1322,518Z', '#fbf6ea', { sw: 1.2 }) + P('M1324,472L1366,469L1369,500L1327,503Z', '#8fb3c9', { s: 'none' }) + P('M1325,492C1338,486 1352,494 1369,488L1369,500L1327,503Z', '#3e6e95', { s: 'none' }) + P('M1340,490L1346,478L1352,489Z', '#f4ecdc', { s: 'none' });
  add('foto', 'la foto', 'the photo', 1346, 458, s, { alts: ['la fotografia'] });
}
{
  let s = P('M1376,530L1430,534L1426,602L1372,598Z', '#fffdf6', { sw: 1.2 });
  s += P('M1386,586L1386,566L1398,556L1410,566L1410,586Z', 'none', { s: '#d8473a', sw: 1.8 }) + R(1394, 574, 6, 12, 'none', { s: '#3e6e95', sw: 1.4 });
  s += C(1418, 548, 6, 'none', { s: '#e0a83a', sw: 1.8 }) + L(1380, 592, 1424, 594, { s: '#5f8a3a', sw: 2 });
  add('disegno', 'il disegno', 'the drawing', 1400, 526, s);
}
{
  let s = C(1344, 466, 5.5, '#d8473a', { sw: 1.1 }) + R(1393, 527, 11, 10, '#3e6e95', { sw: 1.1, rx: 2 }) + P('M1316,510C1316,504 1326,504 1326,510C1326,516 1316,516 1316,510Z', '#efd067', { sw: 1.1 });
  add('calamita', 'la calamita', 'the magnet', 1399, 522, s + HIT(1336, 458, 16, 16) + HIT(1388, 522, 20, 20) + HIT(1312, 502, 18, 16));
}
{
  // radio on top of the fridge
  let s = R(1300, 250, 92, 50, '#9a6a40', { sw: 1.5, rx: 6 }) + R(1308, 258, 46, 34, '#e3d3b0', { sw: 1.1, rx: 3 });
  for (let i = 0; i < 6; i++) s += L(1311, 262 + i * 5.4, 1351, 262 + i * 5.4, { s: '#b29a6e', sw: 1 });
  s += R(1360, 258, 26, 14, '#f4ecd6', { sw: 1, rx: 2 }) + L(1366, 265, 1380, 265, { s: RED, sw: 1 }) + C(1366, 284, 4.5, '#5b3a22', { sw: 1 }) + C(1380, 284, 4.5, '#5b3a22', { sw: 1 });
  s += L(1384, 250, 1404, 210, { sw: 1.4 }) + C(1404, 210, 2, INK, { s: 'none' });
  add('radio', 'la radio', 'the radio', 1346, 246, s);
}
{
  let s = R(1404, 272, 50, 28, '#3e6e95', { sw: 1.4, rx: 3 }) + R(1402, 266, 54, 9, '#2f5677', { sw: 1.3, rx: 2 });
  s += C(1429, 287, 6, '#e0a83a', { sw: 1 }) + C(1414, 287, 2, '#f4ecdc', { s: 'none' }) + C(1444, 287, 2, '#f4ecdc', { s: 'none' });
  add('scatola', 'la scatola', 'the box', 1429, 262, s, { alts: ['la latta'] });
}

decor(R(1462, 318, 34, 460, 'url(#gShadowR)', { s: 'none' }) + E(1378, 786, 104, 9, 'url(#gShadow)', { s: 'none' }) + E(1544, 788, 56, 8, 'url(#gShadow)', { s: 'none' }));
decor(R(1588, 184, 12, 110, 'url(#gShadowR)', { s: 'none' }) + R(1568, 362, 14, 80, 'url(#gShadowR)', { s: 'none' }));
// ============ RIGHT WALL: PICTURE, TELEPHONE, PLANT ============
{
  let s = R(1488, 178, 100, 112, '#b08540', { sw: 1.6 }) + R(1498, 188, 80, 92, '#d9c08a', { sw: 1 });
  s += R(1502, 192, 72, 84, '#b7d0d6', { s: 'none' }) + P('M1502,240C1520,236 1540,242 1574,236L1574,276L1502,276Z', '#4b7fa3', { s: 'none' }) + P('M1502,258C1526,252 1552,262 1574,254L1574,276L1502,276Z', '#2f5a7e', { s: 'none' });
  s += C(1556, 210, 6, '#f6e3a8', { s: 'none' }) + P('M1502,240C1512,228 1524,226 1532,236Z', '#8a9c64', { s: 'none' });
  for (let i = 0; i < 4; i++) s += L(1490 + i * 3, 180 + i * 3, 1586 - i * 3, 180 + i * 3, { s: '#e7c98a', sw: 0.6, op: 0.6 });
  add('quadro', 'il quadro', 'the painting', 1538, 174, s);
}
{
  let s = P('M1524,246L1550,246L1546,252L1528,252Z', '#8f2f22', { sw: 1 }) + L(1537, 246, 1537, 222, { sw: 1 }) + P('M1538,224L1552,242L1538,242Z', '#fbf6ea', { sw: 0.9 });
  add('barca', 'la barca', 'the boat', 1537, 220, s + HIT(1520, 218, 36, 38));
}
{
  // wall telephone
  let s = R(1516, 360, 52, 76, '#2f4f46', { sw: 1.5, rx: 8 }) + C(1542, 404, 17, '#e9e2d0', { sw: 1.2 });
  for (let i = 0; i < 10; i++) { const a = -2 + i / 10 * 4.6; s += C(1542 + Math.cos(a) * 11, 404 + Math.sin(a) * 11, 2.2, '#2f4f46', { s: 'none' }); }
  s += C(1542, 404, 5, '#c9b48a', { sw: 0.9 });
  s += P('M1510,350C1504,350 1502,372 1510,374L1574,374C1582,372 1580,350 1574,350C1568,350 1566,358 1560,358L1524,358C1518,358 1516,350 1510,350Z', '#2f4f46', { sw: 1.4 });
  s += P('M1520,436C1522,452 1512,456 1516,468C1520,480 1508,486 1514,498C1518,506 1510,512 1514,520', 'none', { s: INK, sw: 3 }) + P('M1520,436C1522,452 1512,456 1516,468C1520,480 1508,486 1514,498C1518,506 1510,512 1514,520', 'none', { s: '#2f4f46', sw: 1.6, dash: '2 1.2' });
  add('telefono', 'il telefono', 'the telephone', 1542, 344, s);
}
{
  const pr = rng(91);
  let s = '';
  for (let i = 0; i < 9; i++) {
    const a = -2.6 + i * 0.27 + (pr() - 0.5) * 0.15, len = 90 + pr() * 80;
    const bx = 1540, by = 702, tx = bx + Math.cos(a) * len, ty = by + Math.sin(a) * len;
    s += P(`M${bx},${by}C${bx + (tx - bx) * 0.3},${by + (ty - by) * 0.6} ${tx - 10},${ty + 20} ${tx},${ty}`, 'none', { s: LEAF_D, sw: 1.8 });
    const ang = Math.atan2(ty - by, tx - bx) * 57.3;
    s += G(P('M0,0C10,-18 40,-20 58,0C40,20 10,18 0,0Z', i % 2 ? '#5c7a3a' : '#6e8d45', { s: LEAF_D, sw: 1.1 }) + L(4, 0, 54, 0, { s: '#3f5a2a', sw: 0.9 }), `translate(${r1(tx)} ${r1(ty)}) rotate(${r1(ang)}) translate(-20 0)`);
  }
  s += P('M1500,708L1580,708L1572,784L1508,784Z', TERRA, { sw: 1.5 }) + R(1494, 700, 92, 12, TERRA_L, { sw: 1.4, rx: 2 }) + W('M1556,712L1574,712L1568,782L1554,782Z', '#7a3a1e', 0.3);
  add('pianta', 'la pianta', 'the plant', 1540, 540, s);
}

// ============ CEILING LAMP ============
{
  let s = L(800, 86, 800, 168, { sw: 1.6 }) + R(792, 84, 16, 5, '#3b2a1e', { s: 'none' });
  s += P('M786,168L814,168L848,206L752,206Z', '#4f6b4d', { sw: 1.5 }) + E(800, 206, 48, 7, '#f3eee0', { sw: 1.4 }) + R(792, 162, 16, 8, '#3a4a38', { sw: 1.1, rx: 2 });
  s += W('M790,172L800,172L770,204L758,204Z', '#ffffff', 0.18);
  add('lampada', 'la lampada', 'the lamp', 832, 182, s + HIT(790, 84, 20, 90));
}
{
  let s = C(800, 260, 140, 'url(#gLamp)', { s: 'none', extra: 'pointer-events="none"' }) + E(800, 214, 9, 8, '#fff3c4', { s: '#d9a441', sw: 1.1 });
  add('lampadina', 'la lampadina', 'the light bulb', 800, 222, s);
}

// ============ RUG ============
{
  const yb = 878, yf = 1000;
  const xb0 = 430, xb1 = 1170, xf0 = XAT(xb0, yb, yf), xf1 = XAT(xb1, yb, yf);
  let s = PL([[xb0, yb], [xb1, yb], [xf1, yf], [xf0, yf]], '#a84a34', { sw: 1.5 });
  const inset = (k) => { const yk = yb + 8 * k, yfk = yf; return [[XAT(xb0 + 14 * k, yb, yk), yk], [XAT(xb1 - 14 * k, yb, yk), yk], [XAT(xb1 - 14 * k, yb, yfk), yfk], [XAT(xb0 + 14 * k, yb, yfk), yfk]]; };
  s += PL(inset(1), '#2f4a6a', { s: 'none' }) + PL(inset(1.6), '#d9b46a', { s: 'none' }) + PL(inset(2.1), '#b85a3c', { s: 'none' });
  for (let i = 0; i < 7; i++) {
    const x = 520 + i * 92, y = 935;
    const xx = XAT(x, yb, y);
    s += PL([[xx, y - 26], [xx + 30, y], [xx, y + 26], [xx - 30, y]], i % 2 ? '#2f4a6a' : '#e3c27a', { s: '#3b2a1e', sw: 0.8 });
    s += PL([[xx, y - 11], [xx + 13, y], [xx, y + 11], [xx - 13, y]], i % 2 ? '#e3c27a' : '#2f4a6a', { s: 'none' });
  }
  for (let x = xb0; x <= xb1; x += 9) s += L(x, yb, x - 1, yb - 7, { s: '#d9c7a0', sw: 1 });
  add('tappeto', 'il tappeto', 'the rug', 1180, 886, s);
}

decor(E(800, 902, 400, 34, 'url(#gShadow)', { s: 'none' }) + E(80, 954, 66, 12, 'url(#gShadow)', { s: 'none' }) + E(196, 948, 56, 10, 'url(#gShadow)', { s: 'none' }) + E(370, 990, 90, 12, 'url(#gShadow)', { s: 'none' }) + E(1240, 990, 90, 12, 'url(#gShadow)', { s: 'none' }) + E(1456, 968, 90, 10, 'url(#gShadow)', { s: 'none' }));
// ============ LEFT FOREGROUND: SACK, POTATOES, PUMPKIN, SLIPPERS ============
{
  let s = P('M28,952C16,900 22,860 40,840C50,830 108,830 118,842C134,864 136,910 126,952Z', 'url(#pBurlap)', { sw: 1.5 });
  s += P('M40,840C48,826 58,834 66,826C74,834 84,824 92,832C100,826 110,836 118,842C104,852 54,852 40,840Z', '#b89a68', { sw: 1.3 });
  s += P('M40,856C66,862 96,862 122,854', 'none', { s: '#8a6a3a', sw: 2 }) + W('M100,850C118,880 120,920 114,950L126,950C134,910 130,870 116,846Z', '#3b2a1e', 0.18);
  add('sacco', 'il sacco', 'the sack', 76, 830, s);
}
{
  const pr = rng(61);
  let s = '';
  [[60, 846, 14, 9], [86, 842, 13, 9], [110, 952, 16, 11], [138, 966, 15, 10], [168, 958, 14, 9], [122, 978, 13, 8], [154, 984, 12, 8]].forEach(([x, y, rx, ry]) => {
    s += P(roundBlob(x, y, rx, ry, 9, 0.22, pr), '#c69a5a', { sw: 1.2 });
    s += C(x - rx * 0.3, y - ry * 0.2, 1.1, '#7a5a30', { s: 'none' }) + C(x + rx * 0.35, y + ry * 0.1, 1.1, '#7a5a30', { s: 'none' });
  });
  add('patata', 'la patata', 'the potato', 140, 944, s, { pl: ['le patate'] });
}
{
  let s = '';
  const seg = [[192, 914, 44, 34, '#d77a2e'], [176, 916, 26, 32, '#c66a24'], [210, 916, 26, 32, '#c66a24'], [192, 915, 16, 33, '#e08a3a']];
  seg.forEach(([x, y, rx, ry, c]) => { s += E(x, y, rx, ry, c, { sw: 1.3 }); });
  s += P('M190,882C188,872 194,866 200,864', 'none', { s: '#5f6a3c', sw: 4 }) + W('M170,896C176,890 184,888 188,892C180,898 176,904 172,912Z', '#ffd3a0', 0.5);
  add('zucca', 'la zucca', 'the pumpkin', 192, 868, s);
}
{
  let s = '';
  [[222, 970, -8], [262, 978, 6]].forEach(([x, y, a]) => {
    s += G(P('M-22,0C-22,-9 -12,-12 0,-12C14,-12 24,-8 24,0C24,8 14,10 0,10C-12,10 -22,8 -22,0Z', '#8f2f22', { sw: 1.3 }) + P('M-4,-12C6,-12 22,-9 24,0C22,6 10,6 -4,4Z', '#a8443a', { sw: 1.1 }) + P('M-18,0C-16,-6 -8,-7 -4,-6', 'none', { s: '#e8c9a8', sw: 1.6 }), `translate(${x} ${y}) rotate(${a})`);
  });
  add('ciabatta', 'la ciabatta', 'the slippers', 242, 958, s, { alts: ['la pantofola'], pl: ['le ciabatte', 'le pantofole'] });
}

// ============ TABLE: back legs, dog, ball ============
// tabletop: back edge y 742 (x 520–1080), front edge y 830 (x 441–1159)
{
  let s = R(528, 862, 13, 62, WOOD_D, { sw: 1.3 }) + R(1059, 862, 13, 62, WOOD_D, { sw: 1.3 });
  s += R(452, 878, 18, 118, WOOD, { sw: 1.4 }) + R(1130, 878, 18, 118, WOOD, { sw: 1.4 }) + L(458, 882, 458, 994, { s: '#d9a978', sw: 1, op: 0.6 }) + L(1136, 882, 1136, 994, { s: '#d9a978', sw: 1, op: 0.6 });
  s += W('M520,925C620,934 980,934 1080,925L1080,940C980,948 620,948 520,940Z', '#3b2a1e', 0.12);
  add('tavolo', 'il tavolo', 'the table', 1139, 872, s);
}
decor(E(716, 988, 130, 10, 'url(#gShadow)', { s: 'none' }) + E(878, 986, 22, 5, 'url(#gShadow)', { s: 'none' }));
{
  // a sleeping dog on the rug
  let s = P('M622,960C620,936 660,918 712,920C770,922 812,936 816,962C818,980 790,988 740,988C690,988 624,986 622,960Z', '#e9dcc4', { sw: 1.5 });
  s += P('M700,924C730,918 770,926 790,944C770,948 740,944 724,950C712,940 704,934 700,924Z', '#9a6a40', { s: 'none' });
  s += P('M812,958C836,956 850,944 852,930', 'none', { s: INK, sw: 6 }) + P('M812,958C836,956 850,944 852,930', 'none', { s: '#9a6a40', sw: 3.4 });
  s += P('M640,978C620,982 596,982 580,978C572,976 572,968 582,968L636,966Z', '#e9dcc4', { sw: 1.3 });
  s += P('M596,960C588,940 600,926 620,926C640,926 652,940 650,956C648,970 636,976 620,976C606,976 598,970 596,960Z', '#e9dcc4', { sw: 1.5 });
  s += P('M630,930C642,930 650,944 646,964C638,968 630,960 628,948Z', '#7a4f30', { sw: 1.2 });
  s += P('M597,956C590,958 586,964 590,968C594,970 600,966 600,962Z', '#2f2420', { s: 'none' }) + P('M606,950C610,952 614,952 618,950', 'none', { sw: 1.4 });
  s += P('M700,972C720,976 750,976 770,972', 'none', { sw: 1, op: 0.6 });
  add('cane', 'il cane', 'the dog', 700, 914, s);
}
{
  let s = C(876, 968, 16, '#e0a83a', { sw: 1.4 }) + P('M862,960C870,952 884,952 892,962', 'none', { s: '#b8402f', sw: 4 }) + P('M860,974C870,984 884,984 892,974', 'none', { s: '#3e6e95', sw: 4 }) + W('M866,958C870,954 876,954 878,956', '#ffffff', 0.7);
  add('palla', 'la palla', 'the ball', 876, 948, s);
}

// ============ TABLECLOTH + TABLE TOP ============
{
  let s = P('M520,742L1080,742L1159,830L441,830Z', 'url(#pGingham)', { sw: 1.5 });
  s += P('M441,830L1159,830L1162,884C1100,890 1060,882 1000,888C940,894 880,884 800,890C720,896 660,884 600,890C540,896 490,884 438,886Z', 'url(#pGingham)', { sw: 1.5 });
  s += P('M441,830L520,742L520,796L438,886Z', 'url(#pGingham)', { sw: 1.3 }) + W('M441,830L520,742L520,796L438,886Z', '#3b2a1e', 0.2);
  s += P('M1159,830L1080,742L1080,796L1162,884Z', 'url(#pGingham)', { sw: 1.3 }) + W('M1159,830L1080,742L1080,796L1162,884Z', '#3b2a1e', 0.28);
  s += W('M441,830L1159,830L1160,846L440,846Z', '#3b2a1e', 0.18);
  for (let x = 520; x < 1120; x += 80) s += P(`M${x},832C${x + 4},850 ${x - 2},868 ${x + 2},886`, 'none', { s: '#8a3a2c', sw: 1, op: 0.35 });
  add('tovaglia', 'la tovaglia', 'the tablecloth', 1080, 756, s);
}

// ============ ON THE TABLE (back row) ============
const shadow = (cx, cy, rx) => W(`M${cx - rx},${cy}C${cx - rx},${cy - 5} ${cx + rx},${cy - 5} ${cx + rx},${cy}C${cx + rx},${cy + 5} ${cx - rx},${cy + 5} ${cx - rx},${cy}Z`, '#3b2a1e', 0.18);
{
  // glass water jug
  let s = shadow(566, 772, 26) + P('M548,690L584,690L586,700C596,712 598,752 588,770L546,770C536,752 538,712 548,700Z', 'url(#gGlass)', { s: '#6f8a8a', sw: 1.4 });
  s += P('M544,722C540,740 542,756 548,768L586,768C592,756 594,740 590,722Z', '#bfdbe6', { s: 'none', op: 0.75 }) + E(567, 722, 23, 3, '#e2f0f4', { s: '#8fb3c0', sw: 0.8 });
  s += P('M586,706C604,706 608,742 590,750', 'none', { s: '#6f8a8a', sw: 3.6 }) + P('M548,690L540,684L552,688Z', '#d9e6e4', { s: '#6f8a8a', sw: 1 });
  s += W('M552,700L558,700L554,764L548,764Z', '#ffffff', 0.6);
  add('caraffa', 'la caraffa', 'the carafe', 566, 680, s, { alts: ['la brocca'] });
}
{
  // blue majolica vase
  let s = shadow(658, 772, 24) + P('M644,700L672,700L670,710C690,724 690,756 676,770L640,770C626,756 626,724 646,710Z', BLUE, { sw: 1.5 });
  s += P('M634,734C646,728 668,728 682,734', 'none', { s: '#e0a83a', sw: 2.4 }) + P('M640,752C650,746 666,746 676,752', 'none', { s: '#f3ebda', sw: 1.6 }) + R(642, 696, 32, 6, '#2f5677', { sw: 1.2, rx: 2 });
  s += W('M644,716L650,716L644,762L638,756Z', '#ffffff', 0.25);
  add('vaso', 'il vaso', 'the vase', 658, 690, s);
}
{
  // the bouquet: sunflowers, poppies, daisies
  const fr = rng(55);
  let s = '';
  const stems = [[620, 612], [642, 600], [668, 596], [694, 610], [710, 634], [604, 640], [680, 628], [652, 626]];
  stems.forEach(([x, y]) => { s += P(`M658,700C${(658 + x) / 2},${(700 + y) / 2 + 10} ${x},${y + 30} ${x},${y}`, 'none', { s: LEAF_D, sw: 1.6 }); });
  [[636, 676, -0.7], [684, 668, 0.6], [612, 662, -1]].forEach(([x, y, a]) => { s += G(P('M0,0C8,-8 20,-8 28,0C20,8 8,8 0,0Z', LEAF, { s: LEAF_D, sw: 1 }), `translate(${x} ${y}) rotate(${r1(a * 57)})`); });
  const sunflower = (x, y, r) => { let t = ''; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; t += G(P(`M0,0C3,-3 ${r * 0.9},-3 ${r * 1.15},0C${r * 0.9},3 3,3 0,0Z`, k % 2 ? '#f2b928' : '#e8a91c', { s: '#a8741a', sw: 0.7 }), `translate(${r1(x)} ${r1(y)}) rotate(${r1(a * 57.3)}) translate(${r1(r * 0.45)} 0)`); } return t + C(x, y, r * 0.5, '#6b4225', { sw: 1 }) + C(x - r * 0.12, y - r * 0.12, r * 0.18, '#8a5a30', { s: 'none' }); };
  const poppy = (x, y, r) => P(roundBlob(x, y, r, r * 0.85, 7, 0.35, fr), '#d8392b', { s: RED_D, sw: 1 }) + C(x, y, r * 0.3, '#2a1d17', { s: 'none' });
  const daisy = (x, y, r) => { let t = ''; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; t += E(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.42, r * 0.17, '#fdfbf3', { s: '#b9b0a0', sw: 0.6, extra: `transform="rotate(${r1(a * 57.3)} ${r1(x + Math.cos(a) * r * 0.6)} ${r1(y + Math.sin(a) * r * 0.6)})"` }); } return t + C(x, y, r * 0.3, '#efc23a', { s: '#a8741a', sw: 0.7 }); };
  s += sunflower(642, 600, 18) + sunflower(694, 610, 15) + sunflower(668, 590, 13);
  s += poppy(620, 612, 10) + poppy(710, 634, 9) + poppy(652, 626, 8);
  s += daisy(604, 640, 10) + daisy(680, 628, 9) + daisy(626, 636, 8);
  add('fiore', 'il fiore', 'the flower', 668, 570, s, { alts: ['il girasole', 'il papavero', 'la margherita'], pl: ['i fiori', 'i girasoli', 'i papaveri', 'le margherite'] });
}
{
  // an empty bottle of clear glass, no label, its cork beside it: a plain bottle (Dec 12: dark green with a label, it read
  // as the wine, and Nassim named it il vino)
  let s = shadow(748, 772, 18) + P('M736,770L760,770L760,694C760,684 754,680 752,672L752,642L744,642L744,672C742,680 736,684 736,694Z', 'url(#gGlass)', { s: '#6f8a8a', sw: 1.4 });
  s += R(742.5, 637, 11, 6, '#e6efed', { s: '#6f8a8a', sw: 1, rx: 1.5 }) + E(748, 767, 10.5, 2.2, 'none', { s: '#8fb3c0', sw: 0.8 });
  s += P('M737,694C741,686 755,686 759,694', 'none', { s: '#9bb5b5', sw: 0.8 });
  s += W('M739.5,698L742.5,698L742.5,764L739.5,764Z', '#ffffff', 0.75) + W('M745.5,646L747,646L747,672L745.5,672Z', '#ffffff', 0.6) + W('M755,700L756.5,700L756.5,760L755,760Z', '#ffffff', 0.35);
  add('bottiglia', 'la bottiglia', 'the bottle', 748, 630, s);
}
{
  let s = R(770, 762, 16, 9, '#c9a46a', { sw: 1.1, rx: 2 }) + E(786, 766.5, 2, 4.5, '#b08a56', { sw: 0.8 });   // plain cork, no wine on it
  add('tappo', 'il tappo', 'the cork', 778, 756, s + HIT(766, 756, 26, 20));
}
{
  // brass candlestick and candle
  let s = shadow(810, 772, 16) + P('M798,770L822,770L818,762L814,762L812,712L808,712L806,762L802,762Z', BRASS, { sw: 1.3 }) + E(810, 712, 10, 3, BRASS, { sw: 1.1 });
  s += R(804, 676, 12, 36, '#f6efe0', { sw: 1.2, rx: 1 }) + P('M806,682C806,688 808,690 808,694', 'none', { s: '#e6dccb', sw: 2 });
  s += P('M810,674C806,668 808,660 810,654C812,660 814,668 810,674Z', '#f4b23a', { s: '#c9771a', sw: 0.9 }) + C(810, 664, 12, 'url(#gLamp)', { s: 'none' });
  add('candela', 'la candela', 'the candle', 810, 650, s);
}
{
  // the fruit bowl, then each fruit
  let s = shadow(942, 774, 46) + P('M926,762L958,762L962,774L922,774Z', '#e9e3d4', { sw: 1.3 });
  s += P('M886,738L998,738C996,756 976,764 942,764C908,764 888,756 886,738Z', '#f2ede0', { sw: 1.4 }) + P('M892,746C920,752 964,752 992,746', 'none', { s: '#3e6e95', sw: 2 }) + E(942, 738, 56, 6, '#e9e3d4', { sw: 1.3 });
  add('fruttiera', 'la fruttiera', 'the fruit bowl', 942, 768, s, { alts: ['la ciotola'] });
}
{
  let s = '';
  const gr = rng(17);
  for (let i = 0; i < 14; i++) { const x = 884 + (i % 4) * 7 + gr() * 3 - (i > 9 ? 2 : 0), y = 736 + Math.floor(i / 4) * 8 + gr() * 2; s += C(x, y, 5, i % 3 ? '#6e3f6a' : '#7d4a78', { sw: 0.9 }); }
  s += P('M892,730C896,722 902,720 906,716', 'none', { s: '#5f4a2a', sw: 1.6 }) + G(P('M0,0C6,-8 18,-8 22,0C18,8 6,8 0,0Z', '#6e8d45', { s: LEAF_D, sw: 0.9 }), 'translate(900 724) rotate(-140)');
  add('uva', "l'uva", 'the grapes', 892, 722, s);
}
{
  let s = P('M930,736C918,736 912,724 916,714C920,704 930,702 936,708C942,702 952,704 956,714C960,724 954,736 940,736Z', '#c8382c', { sw: 1.3 }) + L(936, 708, 938, 700, { s: '#5f4a2a', sw: 1.6 }) + W('M922,714C924,710 928,708 932,710', '#ffffff', 0.5);
  add('mela', 'la mela', 'the apple', 936, 698, s, { pl: ['le mele'] });
}
{
  let s = C(968, 722, 14, '#ec8a2a', { sw: 1.3 }) + C(964, 716, 1.2, '#b8641a', { s: 'none' }) + C(972, 726, 1.2, '#b8641a', { s: 'none' }) + C(968, 709, 2, '#6e8d45', { s: 'none' }) + W('M958,716C960,712 964,710 968,710', '#fff3d8', 0.5);
  add('arancia', "l'arancia", 'the orange', 968, 704, s, { pl: ['le arance'] });
}
{
  let s = P('M992,736C980,736 976,724 980,716C984,708 984,700 990,694C996,700 994,708 998,716C1004,724 1002,736 992,736Z', '#c9c25a', { sw: 1.3 }) + L(990, 694, 992, 686, { s: '#5f4a2a', sw: 1.6 }) + W('M984,718C986,712 988,708 990,704', '#ffffff', 0.35);
  add('pera', 'la pera', 'the pear', 992, 682, s, { pl: ['le pere'] });
}
{
  let s = P('M944,738C934,738 928,732 930,726C934,720 950,718 960,724C966,728 962,736 954,738Z', '#f1d64a', { sw: 1.2 }) + C(929, 728, 2, '#d8bd34', { s: 'none' });
  add('limone', 'il limone', 'the lemon', 945, 740, s, { pl: ['i limoni'] });
}
{
  let s = P('M916,704C932,690 966,686 990,692C994,693 994,697 990,697C968,694 940,698 922,710C918,712 914,708 916,704Z', '#f3cf4a', { sw: 1.3 }) + L(990, 692, 996, 690, { s: '#5f4a2a', sw: 2 }) + P('M920,706C940,696 962,692 986,694', 'none', { s: '#c99a2a', sw: 0.9 });
  add('banana', 'la banana', 'the banana', 952, 688, s, { pl: ['le banane'] });
}
{
  // bread basket
  let s = shadow(1052, 774, 38) + P('M1016,744L1088,744C1086,760 1074,770 1052,770C1030,770 1018,760 1016,744Z', 'url(#pWicker)', { sw: 1.4 }) + E(1052, 744, 36, 6, '#b8884a', { sw: 1.3 });
  add('cestino', 'il cestino', 'the basket', 1052, 778, s, { alts: ['il cesto'] });
}
{
  let s = P('M1024,744C1022,728 1036,718 1052,718C1068,718 1082,728 1080,744Z', '#d9a35a', { sw: 1.3 }) + P('M1034,730L1042,736M1048,724L1056,732M1062,726L1070,734', 'none', { s: '#a8743a', sw: 1.6 });
  s += P('M1050,738L1086,700C1090,696 1096,700 1092,704L1060,744Z', '#e0b06a', { sw: 1.3 }) + P('M1068,716L1072,722M1078,706L1082,712', 'none', { s: '#a8743a', sw: 1.4 });
  add('pane', 'il pane', 'the bread', 1062, 694, s);
}
{
  // salt and pepper
  let s = shadow(1098, 792, 12) + P('M1088,790L1102,790L1104,770L1086,770Z', 'url(#gGlass)', { s: '#6f8a8a', sw: 1.2 }) + R(1086, 764, 18, 7, '#c9cdcc', { sw: 1.1, rx: 2 }) + R(1088, 778, 14, 11, '#ffffff', { s: 'none', op: 0.85 });
  add('sale', 'il sale', 'the salt', 1095, 758, s);
}
{
  let s = shadow(1122, 794, 10) + P('M1112,792L1128,792L1126,762C1126,756 1122,754 1120,750C1118,754 1114,756 1114,762Z', '#5d3b22', { sw: 1.2 }) + C(1120, 748, 3, '#5d3b22', { sw: 0.9 }) + L(1116, 770, 1124, 770, { s: '#c9a46a', sw: 1.2 });
  add('pepe', 'il pepe', 'the pepper', 1120, 744, s);
}

// ============ ON THE TABLE (front row) ============
{
  let s = P('M534,800L578,796L586,816L540,822Z', '#f1ead9', { sw: 1.2 }) + L(540, 812, 582, 808, { s: '#b4483a', sw: 1.2 });
  add('tovagliolo', 'il tovagliolo', 'the napkin', 552, 794, s);
}
{
  let s = P('M556,820L568,798L571,799L560,821Z', '#d7dcdc', { sw: 1 }) + P('M566,800L572,788M568,801L575,790M570,802L577,792', 'none', { s: INK, sw: 1.6 }) + P('M566,800L572,788M568,801L575,790M570,802L577,792', 'none', { s: '#d7dcdc', sw: 0.8 });
  add('forchetta', 'la forchetta', 'the fork', 566, 786, s + HIT(552, 784, 30, 40));
}
{
  let s = shadow(640, 812, 50) + E(640, 806, 50, 15, '#f8f5ee', { sw: 1.4 }) + E(640, 806, 34, 9, 'none', { s: BLUE_L, sw: 1.2 }) + E(640, 805, 26, 6, '#efe9dc', { s: 'none' });
  s += P('M622,802C626,796 650,794 660,800C654,808 630,810 622,802Z', '#d64a3a', { sw: 1 }) + P('M628,800C636,798 646,798 654,801', 'none', { s: '#f2c27a', sw: 1.4 });
  items.push({ id: 'piatto', svg: s, same: true });
}
{
  let s = P('M694,820L700,792L703,792L699,820Z', '#d7dcdc', { sw: 1 }) + R(698, 776, 6, 17, '#3a2a1e', { s: 'none', rx: 2 });
  items.push({ id: 'coltello', svg: s + HIT(690, 774, 18, 50), same: true });
}
{
  let s = P('M710,820L713,796L715,796L713,820Z', '#d7dcdc', { sw: 1 }) + E(714, 790, 4.5, 7, '#d7dcdc', { sw: 1 });
  add('cucchiaio', 'il cucchiaio', 'the spoon', 714, 780, s + HIT(704, 778, 20, 46));
}
{
  let s = shadow(734, 812, 12) + E(734, 810, 11, 3, '#e3ecea', { s: '#7f9a9a', sw: 1 }) + L(734, 808, 734, 786, { s: '#7f9a9a', sw: 2 });
  s += P('M720,758L748,758C748,778 742,788 734,788C726,788 720,778 720,758Z', 'url(#gGlass)', { s: '#6f8a8a', sw: 1.3 });
  add('bicchiere', 'il bicchiere', 'the glass', 722, 752, s);
}
{
  let s = P('M721,768L747,768C746,780 741,786 734,786C727,786 722,780 721,768Z', '#7a1f2a', { s: 'none' }) + E(734, 768, 13, 2.2, '#9b2e3a', { s: 'none' });
  add('vino', 'il vino', 'the wine', 744, 774, s);
}
{
  // a wedge of parmigiano on a little board
  let s = shadow(796, 820, 36) + R(762, 812, 70, 8, '#c4935f', { sw: 1.2, rx: 3 });
  s += P('M770,812L782,786L824,796L822,812Z', '#f2d68a', { sw: 1.3 }) + P('M782,786L824,796L826,800L784,791Z', '#c99a4a', { sw: 1 });
  s += C(796, 804, 1.5, '#d4b062', { s: 'none' }) + C(810, 806, 1.2, '#d4b062', { s: 'none' }) + C(788, 800, 1, '#d4b062', { s: 'none' });
  add('formaggio', 'il formaggio', 'the cheese', 800, 780, s);
}
{
  let s = shadow(870, 822, 28) + E(870, 818, 26, 6, '#f2ede0', { sw: 1.3 }) + E(870, 817, 14, 3, 'none', { s: BLUE_L, sw: 1 });
  add('piattino', 'il piattino', 'the saucer', 892, 826, s);
}
{
  let s = P('M856,790L884,790L882,808C882,814 858,814 858,808Z', '#f2ede0', { sw: 1.3 }) + E(870, 790, 14, 3, '#5b3520', { sw: 1.1 });
  s += P('M884,794C894,794 894,806 882,806', 'none', { sw: 2.6 }) + P('M862,800C868,804 874,804 878,800', 'none', { s: BLUE, sw: 1.6 });
  s += P('M864,784C862,778 868,774 866,768M874,784C872,778 878,774 876,768', 'none', { s: '#cfc6b4', sw: 1.2, op: 0.8 });
  add('tazza', 'la tazza', 'the cup', 870, 770, s);
}
{
  let s = P('M906,800L1004,794L1012,820L912,828Z', '#efeadf', { sw: 1.3 }) + P('M912,828L1012,820L1012,824L912,832Z', '#d9d2c2', { sw: 1 });
  for (let i = 0; i < 4; i++) s += L(920, 806 + i * 5, 960, 803 + i * 5, { s: '#9a9180', sw: 1.4, op: 0.7 }) + L(966, 803 + i * 5, 1000, 800 + i * 5, { s: '#9a9180', sw: 1.4, op: 0.7 });
  s += R(924, 798, 30, 3, '#5b4a3a', { s: 'none', op: 0.8 });
  add('giornale', 'il giornale', 'the newspaper', 990, 792, s);
}
{
  let s = E(948, 808, 12, 7, '#cfe0e4', { sw: 1.6, fo: 0.6 }) + E(974, 806, 12, 7, '#cfe0e4', { sw: 1.6, fo: 0.6 }) + P('M960,807C962,803 964,803 962,806', 'none', { sw: 1.6 }) + P('M936,806L920,800M986,804L1000,796', 'none', { sw: 1.4 });
  add('occhiali', 'gli occhiali', 'the glasses', 960, 796, s);
}
{
  let s = C(1040, 816, 7, 'none', { s: '#8a8f90', sw: 2 });
  s += P('M1046,812L1068,806L1069,810L1064,811L1065,815L1061,812L1048,817Z', '#c8a050', { sw: 1 }) + C(1048, 814, 2.5, 'none', { sw: 1 });
  s += P('M1036,822L1048,840L1045,842L1042,838L1039,840L1034,824Z', '#a9aeae', { sw: 1 });
  add('chiave', 'la chiave', 'the key', 1050, 802, s + HIT(1030, 802, 44, 42), { pl: ['le chiavi'] });
}

// ============ CHAIRS ============
const chair = (flip) => {
  // a rush-seated ladder-back chair seen from the side; flip mirrors it
  let s = '';
  s += R(-8, 0, 9, 330, WOOD, { sw: 1.4 }) + R(18, 10, 8, 314, WOOD_D, { sw: 1.3 });
  [40, 80, 120].forEach(y => { s += P(`M-2,${y}C6,${y - 6} 16,${y - 4} 22,${y + 2}L22,${y + 14}C16,${y + 8} 6,${y + 6} -2,${y + 12}Z`, WOOD_L, { sw: 1.2 }); });
  s += P('M-6,180L96,186L112,200L12,198Z', 'url(#pRush)', { sw: 1.4 }) + P('M-6,180L12,198L12,206L-6,190Z', '#b88a48', { sw: 1.1 });
  s += R(90, 190, 9, 140, WOOD, { sw: 1.4 }) + R(104, 198, 8, 126, WOOD_D, { sw: 1.3 });
  s += L(0, 270, 94, 276, { s: INK, sw: 4 }) + L(0, 270, 94, 276, { s: WOOD_L, sw: 2 });
  s += C(-3.5, -2, 6, WOOD_L, { sw: 1.2 }) + C(22, 8, 5, WOOD_L, { sw: 1.1 });
  return G(s, flip ? 'translate(1306 660) scale(-1 1)' : 'translate(312 660)');
};
add('sedia', 'la sedia', 'the chair', 330, 652, chair(false) + chair(true), { pl: ['le sedie'] });
{
  // a ginger cat asleep on the right chair
  let s = P('M1196,846C1188,830 1204,812 1236,810C1268,808 1290,820 1290,838C1290,852 1270,858 1240,858C1214,858 1200,856 1196,846Z', '#d08a4a', { sw: 1.5 });
  [1216, 1232, 1248, 1264].forEach(x => { s += P(`M${x},814C${x - 4},824 ${x - 2},834 ${x + 2},842`, 'none', { s: '#9a5a26', sw: 2.2 }); });
  s += P('M1196,846C1186,850 1186,860 1198,862C1220,866 1262,866 1286,858', 'none', { s: INK, sw: 6.5 }) + P('M1196,846C1186,850 1186,860 1198,862C1220,866 1262,866 1286,858', 'none', { s: '#d08a4a', sw: 4 });
  s += P('M1270,830C1264,818 1272,806 1286,806C1300,806 1306,818 1302,830C1298,840 1276,842 1270,830Z', '#d8955a', { sw: 1.4 });
  s += P('M1274,812L1276,796L1286,806ZM1294,806L1302,794L1302,812Z', '#d08a4a', { sw: 1.2 }) + P('M1277,810L1278,801L1283,806Z', '#e9a39a', { s: 'none' });
  s += P('M1278,822C1281,824 1284,824 1286,822M1292,822C1295,824 1298,824 1300,822', 'none', { sw: 1.3 }) + P('M1287,828L1291,828L1289,830Z', '#b8645a', { s: 'none' });
  add('gatto', 'il gatto', 'the cat', 1250, 804, s);
}

// ============ RIGHT FOREGROUND: DOG BOWL, CRATE OF LEMONS ============
{
  let s = E(1338, 914, 30, 8, '#3b2a1e', { s: 'none', op: 0.18 }) + P('M1310,898L1366,898L1360,914L1316,914Z', '#b8402f', { sw: 1.3 }) + E(1338, 898, 28, 6, '#d8584a', { sw: 1.2 }) + E(1338, 898, 22, 4, '#8a5a30', { s: 'none' });
  for (let i = 0; i < 9; i++) s += C(1322 + i * 4, 897 + (i % 2), 1.5, '#5b3520', { s: 'none' });
  add('ciotola', 'la ciotola', 'the bowl', 1338, 888, s);
}
{
  let s = W('M1384,962L1526,962L1530,972L1380,972Z', '#3b2a1e', 0.2) + P('M1388,898L1522,898L1526,964L1384,964Z', '#c4935f', { sw: 1.5 });
  s += L(1386, 920, 1524, 920, { sw: 1.1 }) + L(1385, 942, 1525, 942, { sw: 1.1 }) + R(1400, 906, 26, 8, '#3b2a1e', { s: 'none', op: 0.5, rx: 3 }) + R(1484, 906, 26, 8, '#3b2a1e', { s: 'none', op: 0.5, rx: 3 });
  s += P('M1388,898L1522,898L1518,890L1392,890Z', '#d9ac70', { sw: 1.2 });
  add('cassetta', 'la cassetta', 'the crate', 1454, 966, s);
}
{
  const lr = rng(29);
  let s = '';
  [[1404, 884], [1426, 878], [1450, 882], [1474, 876], [1498, 884], [1416, 866], [1440, 862], [1464, 864], [1488, 866], [1452, 848]].forEach(([x, y]) => {
    s += P(`M${x - 14},${y}C${x - 13},${y - 12} ${x + 12},${y - 13} ${x + 14},${y}C${x + 13},${y + 12} ${x - 12},${y + 13} ${x - 14},${y}Z`, lr() < 0.5 ? '#f1d64a' : '#e9cb3a', { sw: 1.1 });
    s += C(x + 14, y, 2, '#d8bd34', { sw: 0.8 }) + W(`M${x - 8},${y - 5}C${x - 5},${y - 8} ${x},${y - 9} ${x + 4},${y - 8}`, '#fff8d0', 0.7) + W(`M${x - 10},${y + 4}C${x - 2},${y + 10} ${x + 8},${y + 9} ${x + 12},${y + 3}C${x + 6},${y + 6} ${x - 4},${y + 7} ${x - 10},${y + 4}Z`, '#b8962a', 0.35);
  });
  s += G(P('M0,0C8,-10 24,-10 30,0C24,10 8,10 0,0Z', '#4f6f34', { s: LEAF_D, sw: 1 }), 'translate(1462 846) rotate(-30)');
  items.push({ id: 'limone', svg: s, same: true });
}

// ============ LIGHT & PAPER ============
decor(E(760, 930, 420, 90, 'url(#gPool)', { s: 'none' }));
decor(R(0, 0, 1600, 1000, 'url(#gVignette)', { s: 'none' }));
decor(R(0, 0, 1600, 1000, '#000', { s: 'none', extra: 'filter="url(#fWash)"', op: 0.3 }));
decor(R(0, 0, 1600, 1000, '#000', { s: 'none', extra: 'filter="url(#fGrain)"', op: 0.35 }));

module.exports = { items, defs };
