// Builds scenes.js, Le scene's pictures, from the drawings in this folder: node tools/scenes/build.js
// (any Node from 12 on). Edit a drawing here and build again; never edit scenes.js by hand.
//
// A drawing (cucina.js) is SVG on a 1600 × 1000 grid, drawn back to front: each thing you can name is its own
// group, so a click lands on the thing's own shape, and `decor` is scenery. A thing is named by a noun of the deck
// (its key, its article, its English as shown in the picture, other names it may be given, its plurals), and has a pin
// where its name tag's line ends. The tags are laid out here, so that with every thing named no two overlap (or
// hardly). The build fails on a thing that isn't a noun in data.js, or whose article differs from the deck's.
//
// A painting (strada.js, `painted`) is a file of its own (scenes/strada.jpg) with people doing things: each
// thing is a verb of the deck, answered with its infinitive. Everyone is cut out of it (strada-cut.json, by trace.js), so
// a click lands on them and they can light up while the rest fades back. Their words' places are chosen by hand. The
// build fails on a verb that isn't in data.js, someone not cut out, or two words that overlap.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');

const SCENES = [
  { id: 'cucina', title: 'La cucina', en: 'The kitchen', src: './cucina' },
  { id: 'strada', title: 'La strada', en: 'The street', src: './strada', painted: true },
];

// The deck's nouns and verbs, read from data.js as the page reads it
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + ';this.NOUNS = NOUN_ITEMS; this.VERBS = [...verbData, ...irregularVerbData];', ctx);
const NOUNS = new Map(ctx.NOUNS.map(n => [n.noun, n]));
const VERBS = new Set(ctx.VERBS.map(v => v.it));

// Name tags: each starts just above its pin and is pushed off the others (and kept in the picture), 900 rounds
function layTags(things) {
  const H = 20;
  const tags = things.map(t => {
    const w = Math.round(t.it.length * 6.7 + 16);
    return { w, h: H, x: t.ax, y: t.ay - 20, x0: t.ax, y0: t.ay - 20 };
  });
  for (let iter = 0; iter < 900; iter++) {
    const step = iter < 600 ? 0.5 : 0.25;
    for (let i = 0; i < tags.length; i++) {
      const a = tags[i];
      for (let j = i + 1; j < tags.length; j++) {
        const b = tags[j];
        const ox = (a.w + b.w) / 2 + 4 - Math.abs(a.x - b.x);
        const oy = (a.h + b.h) / 2 + 3 - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) {
          if (oy < ox * 1.6) { const s = (a.y < b.y ? -1 : 1) * oy * step; a.y += s; b.y -= s; }
          else { const s = (a.x < b.x ? -1 : 1) * ox * step; a.x += s; b.x -= s; }
        }
      }
      a.x += (a.x0 - a.x) * 0.02; a.y += (a.y0 - a.y) * 0.02;   // a gentle pull home
      a.x = Math.min(1600 - a.w / 2 - 4, Math.max(a.w / 2 + 4, a.x));
      a.y = Math.min(1000 - a.h / 2 - 4, Math.max(a.h / 2 + 4, a.y));
    }
  }
  let overlaps = 0;
  for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) {
    const a = tags[i], b = tags[j];
    if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) overlaps++;
  }
  return { tags: tags.map(t => [Math.round(t.x), Math.round(t.y), t.w]), overlaps };
}

// The page's ids are its own: every id in a drawing gets the scene's prefix (sc-), and every url(#…) follows
function prefixIds(s) { return s.replace(/\bid="([^"]+)"/g, 'id="sc-$1"').replace(/url\(#([^)]+)\)/g, 'url(#sc-$1)'); }
const quote = s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '')}'`;
const js = v => JSON.stringify(v);

const out = [];
const problems = [];

function buildPainting(sc) {
  const { photo, w, h, THINGS } = require(sc.src), cut = require(`${sc.src}-cut.json`);
  const k = 1600 / w, H = Math.round(h * k), TAG_H = 31;
  if (!fs.existsSync(path.join(ROOT, photo))) problems.push(`${sc.id}: no ${photo}`);
  const things = THINGS.map(t => {
    if (!VERBS.has(t.verb)) problems.push(`${sc.id}: ${t.verb} isn't a verb in the deck`);
    if ((t.alts || []).includes(t.verb)) problems.push(`${sc.id}: ${t.verb} is among its own other verbs`);
    if (!cut[t.verb]) { problems.push(`${sc.id}: ${t.verb} isn't cut out (node tools/scenes/trace.js ${sc.id})`); return null; }
    const n = cut[t.verb].match(/[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2);
    const at = [Math.round(t.tag[0] * k), Math.round(t.tag[1] * k)];
    return { ...t, at, tag: [...at, t.tag[2]], box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round) };
  }).filter(Boolean);
  if (new Set(things.map(t => t.verb)).size !== things.length) problems.push(`${sc.id}: a verb twice`);
  things.forEach((a, i) => things.slice(i + 1).forEach(b => {
    if (Math.abs(a.tag[0] - b.tag[0]) < (a.tag[2] + b.tag[2]) / 2 && Math.abs(a.tag[1] - b.tag[1]) < TAG_H) problems.push(`${sc.id}: the words ${a.verb} and ${b.verb} overlap`);
  }));
  const image = `<image href="${photo}" width="1600" height="${H}" preserveAspectRatio="none"/>`;
  const art = [`<g class="sc-decor">${image}<rect class="sc-veil" width="1600" height="${H}" fill="#f6eeda"/></g>`,
    ...things.map(t => `<g data-thing="${t.verb}"><g clip-path="url(#sc-cut-${t.verb})">${image}</g></g>`)];
  out.push(`    { id: ${js(sc.id)}, title: ${js(sc.title)}, en: ${js(sc.en)}, verbs: true, photo: ${js(photo)}, w: 1600, h: ${H},
      // who is doing what, back to front: the verb, its English, other verbs that fit it too, its word (centre x, centre y,
      // width; "at" the same place), and the box round whoever is doing it
      things: [
${things.map(t => `        { verb: ${js(t.verb)}, en: ${js(t.en)}, ${t.alts ? `alts: ${js(t.alts)}, ` : ''}at: ${js(t.at)}, tag: ${js(t.tag)}, box: ${js(t.box)} }`).join(',\n')}
      ],
      // each cut out of the painting
      defs: ${quote(things.map(t => `<clipPath id="sc-cut-${t.verb}"><path d="${cut[t.verb]}"/></clipPath>`).join(''))},
      // the painting, a veil that fades it back, and everyone cut out above that, seen only when lit
      art: [
${art.map(a => `        ${quote(a)}`).join(',\n')}
      ] }`);
  console.log(`${sc.id}: ${things.length} verbs, painted (${photo}, ${Math.round(fs.statSync(path.join(ROOT, photo)).size / 1024)} KB)`);
}

for (const sc of SCENES) {
  if (sc.painted) { buildPainting(sc); continue; }
  const { items, defs } = require(sc.src);
  const things = [], seen = new Map();
  const art = [];
  for (const it of items) {
    const svg = prefixIds(it.svg);
    if (it.decor) { art.push(`<g class="sc-decor">${svg}</g>`); continue; }
    art.push(`<g data-thing="${it.id}">${svg}</g>`);
    if (it.same) { if (!seen.has(it.id)) problems.push(`${sc.id}: ${it.id} drawn again before it's added`); continue; }
    if (seen.has(it.id)) { problems.push(`${sc.id}: ${it.id} added twice`); continue; }
    const n = NOUNS.get(it.id);
    if (!n) problems.push(`${sc.id}: ${it.id} isn't a noun in the deck`);
    else if (n.it !== it.it) problems.push(`${sc.id}: ${it.id} is ${it.it} here but ${n.it} in the deck`);
    seen.set(it.id, true);
    things.push(it);
  }
  const { tags, overlaps } = layTags(things);
  const cleanDefs = prefixIds(defs.replace(/<filter id="pencil(Glow|Sel)?"[\s\S]*?<\/filter>\n?/g, '')).replace(/\n/g, '');
  const lines = things.map((t, i) => `        { noun: ${js(t.id)}, en: ${js(t.en)}, ${t.alts && t.alts.length ? `alts: ${js(t.alts)}, ` : ''}${t.pl && t.pl.length ? `pl: ${js(t.pl)}, ` : ''}at: [${Math.round(t.ax)}, ${Math.round(t.ay)}], tag: ${js(tags[i])} }`);
  out.push(`    { id: ${js(sc.id)}, title: ${js(sc.title)}, en: ${js(sc.en)}, w: 1600, h: 1000,
      // what to name, in drawing order: the deck noun, the English shown, other names it may be given, its plurals,
      // where its pin sits, and its name tag (centre x, centre y, width)
      things: [
${lines.join(',\n')}
      ],
      defs: ${quote(cleanDefs)},
      // the drawing, back to front, a group a line: data-thing marks what can be named (some things in two places)
      art: [
${art.map(a => `        ${quote(a)}`).join(',\n')}
      ] }`);
  console.log(`${sc.id}: ${things.length} things, ${art.length} groups, ${overlaps} tags overlapping, ${Math.round(art.join('').length / 1024)} KB drawn`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const file = `// Le scene (Dec 2026, Nassim chose A of the canvas "Il Mazzo — Le scene, name everything in the picture",
// LLPeKLng2ui6qdRhnNd8pT): pictures full of things to name. Plain data, like data.js, and loaded after it: each
// scene's things and its drawing, or its painting's file. Built by tools/scenes/build.js from the drawings there: edit those and build
// again, never this file.
  const SCENES = [
${out.join(',\n')}
  ];
`;
fs.writeFileSync(path.join(ROOT, 'scenes.js'), file);
console.log(`scenes.js: ${Math.round(file.length / 1024)} KB`);
