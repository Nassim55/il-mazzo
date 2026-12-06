// Both ways (Dec 2026, Nassim chose B of the canvas "Il Mazzo — Italian to English, earned", with the laurel):
// Italian → English is no longer a direction to pick. A topic's % is English → Italian only; once 80% of it is known
// that way, half of its known words come Italian → English in any round. Those answers keep a word fresh (fading reads
// the last right answer either way) but never count for the %. A topic with every word known and none fading wears a
// laurel round its 100: completo, per ora. Numeri and Pronomi keep their switch (their directions are modes).
const { boot, ok, done } = require('./harness');
const T = boot({}).ev('today()');
const Z = boot({});
const tempo = Z.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns");
const persone = Z.ev("NOUN_THEMES.find(t => t.key === 'persone').nouns.filter(k => !NOUN_THEMES.some(t => t.key !== 'persone' && t.nouns.includes(k)))");
const st = {}, srs = {}, back = {};
const known = (k, age = 2) => { st[k] = { seen: 10, wrong: 0 }; srs[k] = { b: 5, d: T + 9, l: T - age, rl: T - age, rd: 4, h: '1111111111' }; };
tempo.forEach(k => known(k));                                   // Tempo: every word known, all fresh — completo
const personeAll = Z.ev("NOUN_THEMES.find(t => t.key === 'persone').nouns"), need = Math.ceil(personeAll.length * 0.8);
const personeOrder = [...persone, ...personeAll.filter(k => !persone.includes(k) && !tempo.includes(k))];   // its own words first, then those it shares
personeOrder.slice(0, need - 3 - personeAll.filter(k => tempo.includes(k)).length).forEach(k => known(k));   // Persone: three short of 80% (Tempo's words in it count)
const store = extra => ({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs),
  'sostantivi-stats-iten-v1:srs': JSON.stringify(back), ...extra });
let B = boot(store());
let { d, ev } = B;
const row = k => d.querySelector(`.map-row[data-topic="${k}"]`);
const toGo = k => ev(`(() => { const c = SUBJECTS.nouns; return mapTopic(c.themes.find(t => t.key === '${k}'), new Map(c.items.map(n => [n.noun, n])), loadSrs('nouns', mapDir('nouns')), readStats('nouns', mapDir('nouns')), mapBack('nouns')).toGo; })()`);

ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or warnings');

// ---- the switch ----
ok(!d.querySelector('#direction-toggle [data-direction="it-en"]') && !!d.querySelector('#direction-toggle [data-direction="en-it"]') && !!d.querySelector('#direction-toggle [data-direction="spasso"]'),
   'the hand\'s switch: EN → IT and A spasso — no IT → EN to pick');
ev("direction = 'it-en'; showSetup();");
ok(ev('direction') === 'en-it', 'a saved IT → EN comes back as EN → IT');

// ---- the map ----
ok(row('tempo').classList.contains('done') && !!row('tempo').querySelector('.map-score.map-done .laurel') && row('tempo').querySelector('.map-score.map-done b').textContent === '100'
   && row('tempo').querySelector('.map-done-note').textContent === 'completo · per ora', 'Tempo, all known and fresh: the laurel round 100, “completo · per ora”');
ok(/Completo, per ora: all \d+ known, none fading — till about \w{3} \d+ \w{3}/.test(row('tempo').querySelector('.map-done').title), `its title gives the day it lasts till: “${row('tempo').querySelector('.map-done').title}”`);
ok(toGo('persone') === 3 && !row('persone').querySelector('.map-notes, .map-ways'), 'Persone: three to go, and nothing about it under its name (Dec 2026: the panel says it)');
ok(/⇄ both ways — from 80%/.test(d.querySelector('.map-key').textContent) && !!d.querySelector('.map-key .mk-laurel .laurel') && /completo, per ora/.test(d.querySelector('.map-key').textContent),
   'the key names both ways and the laurel');
ok(/the % is how much of the topic you know, English → Italian/.test(d.querySelector('.map-how').textContent) && /⇄ both ways: once 80%/.test(d.querySelector('.map-how').textContent),
   'How it\'s scored explains both');
// the columns: one width for the score and one for the button on every row, so a % and the laurel line up
const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
ok(/\.map-head \{ display: grid; grid-template-columns: 132px minmax\(0, 1fr\) 52px;/.test(css) && /\.map-line \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 44px;/.test(css)
   && /\.map-score \{ justify-self: center;/.test(css) && /\.map-add \{ position: relative; width: 100%;/.test(css), 'the score and the button sit in fixed-width columns, the score centred (the button a small card since Dec 2026: 44px)');

// ---- the panel ----
row('tempo').querySelector('.map-head').click();
let panel = d.getElementById('map-panel');
ok(!!panel.querySelector('.map-ways-box.done .laurel') && /Completo, per ora/.test(panel.textContent) && /stays so till about/.test(panel.textContent), 'Tempo\'s panel: completo, and till when');
ok(/▶ Practise the \d+ you know · both ways/.test(panel.textContent), 'its known words: “· both ways”');
row('persone').querySelector('.map-head').click();
panel = d.getElementById('map-panel');
ok(/⇄ Both ways at 80% — 3 more/.test(panel.textContent), 'Persone\'s panel: three more to go');

// ---- a round: half the known words come Italian → English ----
ev(`selectedNouns = new Set(${JSON.stringify([...tempo, ...persone])}); deckTopics = null; updateReadout();`);
const half = Math.floor(tempo.length / 2);
ok(new RegExp(`⇄ (about )?${half}|⇄ (about )?${half + 1}`).test(d.getElementById('hand-ways').textContent) && !d.getElementById('hand-ways').hidden,
   `the dock says how many will come the other way: “${d.getElementById('hand-ways').textContent}”`);
d.getElementById('start-btn').click();
const flipped = ev('deck.filter(c => c.flip).map(c => c.noun)');
ok(flipped.length === half || flipped.length === half + 1, `${flipped.length} of Tempo's ${tempo.length} known words flipped: half`);
ok(flipped.every(k => tempo.includes(k)), 'only from Tempo: Persone, under 80%, plays English → Italian only');
// play to the first flipped card
const at = ev('deck.findIndex(c => c.flip)');
ev(`index = ${at}; render();`);
const card = ev('deck[index]');
ok(ev('direction') === 'it-en' && d.getElementById('prompt').textContent.trim() === card.italian && /⇄ IT → EN/.test(d.getElementById('card-section').textContent),
   `a flipped card: the Italian asked (${card.italian}), the corner says ⇄ IT → EN`);
const enBefore = JSON.stringify(ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}]`));
d.getElementById('answer').value = card.english.replace(/\s*\(.*?\)/g, '').split('/')[0].trim();
d.getElementById('submit').click();
ok(ev(`loadSrs('nouns', 'it-en')[${JSON.stringify(card.noun)}].rl`) === T && JSON.stringify(ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}]`)) === enBefore,
   'answered: it goes on the Italian → English record, the English → Italian one untouched');
const plainAt = ev('deck.findIndex((c, i) => i > index && !c.flip)');
ev(`index = ${plainAt}; render();`);
ok(ev('direction') === 'en-it' && d.getElementById('prompt').textContent.trim() !== ev('deck[index].italian'), 'the next unflipped card: English → Italian again');
ev(`index = ${at}; render();`);
ev('showSetup()');
ok(ev('direction') === 'en-it' && ev('flipBase') === null, 'leaving mid-card that came the other way: the setup is English → Italian');

// ---- Italian → English never counts for the % ----
const p = personeOrder[personeOrder.length - 1];
for (let i = 0; i < 12; i++) ev(`srsAnswer('nouns', 'it-en', ${JSON.stringify(p)}, true)`);
ev("showSetup();");
ok(toGo('persone') === 3, 'twelve right Italian → English: Persone still three short');

// ---- fading reads either way ----
const old = {}, oldBack = {};
tempo.forEach(k => { old[k] = { ...srs[k], l: T - 30, rl: T - 30 }; });
oldBack[tempo[0]] = { b: 2, d: T + 3, l: T - 1, rl: T - 1, rd: 1, h: '1' };   // right Italian → English yesterday
B = boot({ ...store(), 'sostantivi-stats-v1:srs': JSON.stringify({ ...srs, ...old }), 'sostantivi-stats-iten-v1:srs': JSON.stringify(oldBack) });
({ d, ev } = B);
const it0 = ev(`SUBJECTS.nouns.items.find(n => n.noun === ${JSON.stringify(tempo[0])}).it`);
const sq = [...row('tempo').querySelectorAll('.map-cell')].find(c => c.title.startsWith(it0 + ' —'));
ok(!sq.classList.contains('fading') && row('tempo').querySelectorAll('.map-cell.fading').length === tempo.length - 1 && !row('tempo').classList.contains('done'),
   'last right English → Italian a month ago, but Italian → English yesterday: fresh; the rest fade, and the laurel goes');

// ---- Ripasso turns nothing round ----
ev(`localStorage.setItem('sostantivi-stats-v1:srs', JSON.stringify(Object.fromEntries(${JSON.stringify(tempo)}.map(k => [k, { b: 5, d: ${T}, l: ${T - 2}, rl: ${T - 2}, rd: 4, h: '1111111111' }])))); showSetup();`);
ev('startRipasso()');
ok(ev('deck.length') > 0 && ev('deck.every(c => !c.flip)') && ev('direction') === 'en-it', 'Ripasso: every card English → Italian');

// ---- Numeri keeps its own switch ----
B = boot({ 'flipcards-subject': 'numeri' });
ok(!!B.d.querySelector('#direction-toggle [data-direction="it-en"]') && !!B.d.querySelector('#mode-toggle [data-mode="it-en"]'), 'Numeri keeps In cifre (its IT → EN)');
B.ev("numeriSetMode('it-en'); showSetup();");
ok(B.ev('direction') === 'it-en', 'and keeps it chosen');
ok(B.errors.length === 0, 'no errors');
done();
