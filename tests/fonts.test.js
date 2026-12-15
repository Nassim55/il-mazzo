// The fonts (Dec 2026): the site keeps its own copies of Cormorant Garamond, DM Sans and JetBrains Mono, so the
// page asks no one else for them and the iPhone app has them offline. This fails if the page goes back to Google
// for them, if a face points at a missing file, if a family loses its Latin set or the card's № its glyph, if a
// licence goes missing, or if the service worker stops keeping the Latin files from the start.
const { ok, done } = require('./harness');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), css = read('app.css'), sw = read('sw.js');

ok(!/fonts\.(googleapis|gstatic)\.com/.test(html) && !/fonts\.(googleapis|gstatic)\.com/.test(sw), 'nothing asks Google for fonts');
const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
ok(/font-src 'self';/.test(csp) && !/googleapis|gstatic/.test(csp), `the security policy allows the site's own fonts only: ${/font-src[^;]*/.exec(csp)[0]}`);

const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(m => {
  const b = m[1];
  const range = /unicode-range: ([^;]+);/.exec(b)[1].split(',').map(r => { const [a, z] = r.trim().slice(2).split('-'); return [parseInt(a, 16), parseInt(z || a, 16)]; });
  return { fam: /font-family: '([^']+)'/.exec(b)[1], style: /font-style: (\w+)/.exec(b)[1], src: /url\(([^)]+)\)/.exec(b)[1], range };
});
const covers = (f, cp) => f.range.some(([a, z]) => cp >= a && cp <= z);
ok(faces.length > 0 && faces.every(f => f.src.startsWith('fonts/') && fs.existsSync(path.join(root, f.src))
   && fs.readFileSync(path.join(root, f.src)).subarray(0, 4).toString() === 'wOF2'), `every face is a woff2 file of the site's own (${faces.length})`);
for (const [fam, style] of [['Cormorant Garamond', 'normal'], ['Cormorant Garamond', 'italic'], ['DM Sans', 'normal'], ['JetBrains Mono', 'normal']]) {
  const mine = faces.filter(f => f.fam === fam && f.style === style);
  ok([...'aàèéìòùAÈ'].every(ch => mine.some(f => covers(f, ch.codePointAt(0)))), `${fam} ${style} draws Italian's letters`);
}
ok(/font-family: 'JetBrains Mono'/.test(/\.card-corner \{[^}]*\}/.exec(css)[0]) && faces.some(f => f.fam === 'JetBrains Mono' && covers(f, 0x2116)),
   "the card's № has its glyph in JetBrains Mono");
const used = new Set(faces.map(f => path.basename(f.src)));
const files = fs.readdirSync(path.join(root, 'fonts'));
ok(files.filter(f => f.endsWith('.woff2')).every(f => used.has(f)), 'no font file sits unused');
ok(['cormorantgaramond', 'dmsans', 'jetbrainsmono'].every(n => files.includes(`OFL-${n}.txt`) && /SIL OPEN FONT LICENSE/.test(read(`fonts/OFL-${n}.txt`))),
   "each family's licence travels with it");
const shell = JSON.parse(/const SHELL = (\[[^\]]*\])/.exec(sw)[1].replace(/'/g, '"'));
ok(faces.filter(f => covers(f, 0x61)).every(f => shell.includes(`./${f.src}`)), 'the service worker keeps the Latin fonts from the start');
ok(read('site-files.txt').split('\n').includes('fonts'), 'the fonts go live');
done();
