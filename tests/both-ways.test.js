// Both ways (Dec 2026, Nassim chose B of the canvas "Il Mazzo — Italian to English, earned"):
// A topic's % is English → Italian only. Italian → English is a choice on the hand's switch — never the default, never
// dealt by itself (Nassim, Dec 6: "always just an option, not the default and never forced"); chosen, it plays the words
// of topics 80% known English → Italian that way, and the rest stay English → Italian. Those answers keep a word fresh
// (fading reads the last right answer either way) but never count for the %. A topic with every word known and none
// fading — known both ways, English → Italian and Italian → English (Dec 7, Nassim: 100% English → Italian alone isn't
// it) — wears a postmark in place of its %, dated the day it lasts till (Dec 7: il timbro, in place of the laurel): completo, per ora. Numeri and Pronomi keep their switch (their directions are modes).
const { boot, ok, done } = require('./harness');
const T = boot({}).ev('today()');
const Z = boot({});
const tempo = Z.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns");
const persone = Z.ev("NOUN_THEMES.find(t => t.key === 'persone').nouns.filter(k => !NOUN_THEMES.some(t => t.key !== 'persone' && t.nouns.includes(k)))");
const st = {}, srs = {}, back = {}, backSt = {};
const known = (k, age = 2) => { st[k] = { seen: 10, wrong: 0 }; srs[k] = { b: 5, d: T + 9, l: T - age, rl: T - age, rd: 4, h: '1111111111' }; };
const knownBack = (k, age = 2) => { backSt[k] = { seen: 10, wrong: 0 }; back[k] = { b: 5, d: T + 9, l: T - age, rl: T - age, rd: 4, h: '1111111111' }; };
tempo.forEach(k => { known(k); knownBack(k); });                 // Tempo: every word known both ways, all fresh — completo
const personeAll = Z.ev("NOUN_THEMES.find(t => t.key === 'persone').nouns"), need = Math.ceil(personeAll.length * 0.8);
const personeOrder = [...persone, ...personeAll.filter(k => !persone.includes(k) && !tempo.includes(k))];   // its own words first, then those it shares
personeOrder.slice(0, need - 3 - personeAll.filter(k => tempo.includes(k)).length).forEach(k => known(k));   // Persone: three short of 80% (Tempo's words in it count)
const real = w => { delete w.MAZZO_IT_EN_OPEN; };   // the harness opens every topic; here the 80% rule decides
const store = extra => ({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs),
  'sostantivi-stats-iten-v1': JSON.stringify(backSt), 'sostantivi-stats-iten-v1:srs': JSON.stringify(back), ...extra });
let B = boot(store(), real);
let { d, ev } = B;
const row = k => d.querySelector(`.map-row[data-topic="${k}"]`);
const toGo = k => ev(`(() => { const c = SUBJECTS.nouns; return mapTopic(c.themes.find(t => t.key === '${k}'), new Map(c.items.map(n => [n.noun, n])), loadSrs('nouns', mapDir('nouns')), readStats('nouns', mapDir('nouns')), mapBack('nouns')).toGo; })()`);

ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or warnings');

// ---- the switch ----
ok(ev('direction') === 'en-it' && d.querySelector('#direction-toggle [data-direction="en-it"]').classList.contains('active'), 'English → Italian by default');
ok(!!d.querySelector('#direction-toggle [data-direction="it-en"]') && /80%/.test(d.querySelector('#direction-toggle [data-direction="it-en"]').title),
   'IT → EN is there to choose, its title saying it plays the topics at 80%');

// ---- the map ----
const till = ev(`(() => { const c = SUBJECTS.nouns; return mapTopic(c.themes.find(t => t.key === 'tempo'), new Map(c.items.map(n => [n.noun, n]))).freshTill; })()`);
const tillDay = new Date(till * 86400000), MONTHS = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'];
const stamp = row('tempo').querySelector('.map-score.map-done svg.stamp');
ok(row('tempo').classList.contains('done') && !!stamp && !row('tempo').querySelector('.map-score.map-done b')
   && row('tempo').querySelector('.map-done-note').textContent === 'completo · per ora', 'Tempo, all known and fresh: the postmark in place of the %, “completo · per ora”');
ok([...stamp.querySelectorAll('.stamp-ring text')].map(t => t.textContent).join('') === 'COMPLETO·PERORA·' && stamp.getAttribute('aria-hidden') === 'true',
   'its ring says COMPLETO · PER ORA, hidden from screen readers (the title and the row\'s label say it)');
ok(stamp.querySelector('.stamp-day').textContent === String(tillDay.getUTCDate()) && stamp.querySelector('.stamp-mon').textContent === MONTHS[tillDay.getUTCMonth()],
   `dated the day it lasts till: ${stamp.querySelector('.stamp-day').textContent} ${stamp.querySelector('.stamp-mon').textContent}`);
ok(!!row('tempo').querySelector('.map-score.map-done .stamp-waves') && !d.querySelector('.laurel'), 'with its cancel waves; no laurel anywhere');
ok(/Completo, per ora: all \d+ known both ways, none fading — till about \w{3} \d+ \w{3}/.test(row('tempo').querySelector('.map-done').title), `its title gives the day it lasts till: “${row('tempo').querySelector('.map-done').title}”`);
ok(toGo('persone') === 3 && !row('persone').querySelector('.map-notes, .map-ways'), 'Persone: three to go, and nothing about it under its name (Dec 2026: the panel says it)');
ok(/⇄ IT → EN opens at 80%/.test(d.querySelector('.map-key').textContent) && !!d.querySelector('.map-key .mk-stamp .stamp') && /completo, per ora/.test(d.querySelector('.map-key').textContent),
   'the key names IT → EN at 80% and the postmark');
ok(/the postmark: completo, per ora — every word known both ways, English → Italian and Italian → English, and none fading/.test(d.querySelector('.map-how').textContent), 'How it\'s scored: the postmark needs both ways');
ok(/the % is how much of the topic you know, English → Italian/.test(d.querySelector('.map-how').textContent) && /⇄ Italian → English: a topic opens once 80%/.test(d.querySelector('.map-how').textContent) && /Choose IT → EN on your hand's switch/.test(d.querySelector('.map-how').textContent),
   'How it\'s scored explains both');
// the columns: one width for the score and one for the button on every row, so a % and the postmark line up
const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
ok(/\.map-head \{ display: grid; grid-template-columns: 132px minmax\(0, 1fr\) 52px;/.test(css) && /\.map-line \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 44px;/.test(css)
   && /\.map-score \{ justify-self: center;/.test(css) && /\.map-add \{ position: relative; width: 100%;/.test(css), 'the score and the button sit in fixed-width columns, the score centred (the button a small card since Dec 2026: 44px)');

// ---- the panel ----
row('tempo').querySelector('.map-head').click();
let panel = d.getElementById('map-panel');
ok(!!panel.querySelector('.map-ways-box.done .stamp') && /Completo, per ora/.test(panel.textContent) && /stays so till about/.test(panel.textContent), 'Tempo\'s panel: completo, and till when');
ok(/All \d+ known both ways, none fading/.test(panel.textContent), 'it says known both ways');
ok(/▶ Practise the \d+ you know/.test(panel.textContent) && ![...panel.querySelectorAll('button')].some(b => /both ways/.test(b.textContent)), 'its known words, no “both ways” button: the switch decides');
ok(!panel.querySelector('.map-ways-box.open'), 'completo says nothing else (the open box is for a topic not yet completo)');
row('persone').querySelector('.map-head').click();
panel = d.getElementById('map-panel');
ok(/⇄ Italian → English at 80% — 3 more/.test(panel.textContent) && /Till then its words stay English → Italian/.test(panel.textContent), 'Persone\'s panel: three more to go');

// ---- 100% English → Italian, one word short Italian → English: no postmark ----
{
  const shortBack = { ...back }, shortSt = { ...backSt }; delete shortBack[tempo[0]]; delete shortSt[tempo[0]];
  const S = boot(store({ 'sostantivi-stats-iten-v1': JSON.stringify(shortSt), 'sostantivi-stats-iten-v1:srs': JSON.stringify(shortBack) }), real);
  const r = S.d.querySelector('.map-row[data-topic="tempo"]');
  ok(!r.classList.contains('done') && !r.querySelector('.map-done, .stamp, .map-done-note') && r.querySelector('.map-score').textContent === '100%',
     'every word known English → Italian, one not yet Italian → English: a plain 100%, no postmark');
  ok(new RegExp(`· ${tempo.length - 1} Italian → English`).test(r.querySelector('.map-score').title), `the %'s title counts Italian → English: “${r.querySelector('.map-score').title}”`);
  S.ev(`selectedNouns = new Set(${JSON.stringify(tempo)}); deckTopics = null; updateReadout();`);
  ok(!!S.d.querySelector('.hand-card[data-topic="tempo"]') && !S.d.querySelector('.hand-card.hand-done, .hand-stamp'), 'and no gold or postmark on its hand card');
  r.querySelector('.map-head').click();
  const pn = S.d.getElementById('map-panel');
  ok(!pn.querySelector('.map-ways-box.done') && !!pn.querySelector('.map-ways-box.open')
     && new RegExp(`Completo: all ${tempo.length} known both ways\\. Italian → English: ${tempo.length - 1} of ${tempo.length} known`).test(pn.textContent),
     'its panel: Italian → English open, and how far to completo');
  ok(S.errors.length === 0, 'no errors');
}

// ---- English → Italian, the default: nothing turned round ----
ev(`selectedNouns = new Set(${JSON.stringify([...tempo, ...persone])}); deckTopics = null; updateReadout();`);
const tempoCard = d.querySelector('.hand-card[data-topic="tempo"]');
ok(tempoCard.classList.contains('hand-done') && !!tempoCard.querySelector('svg.stamp.hand-stamp .stamp-day') && tempoCard.querySelector('.stamp-day').textContent === String(tillDay.getUTCDate()),
   'Tempo\'s hand card wears the postmark on its corner, the same date');
ok(d.getElementById('hand-ways').hidden, 'English → Italian: the dock says nothing about the other way');
d.getElementById('start-btn').click();
ok(ev('deck.length') > 0 && ev('deck.every(c => cardDir(c) === "en-it")'), 'a round English → Italian: every card that way, Tempo\'s included');
for (let i = 0; i < Math.min(5, ev('deck.length')); i++) { ev(`index = ${i}; render();`); if (ev('direction') !== 'en-it') break; }
ok(ev('direction') === 'en-it', 'no card turns round by itself');
ev('showSetup()');

// ---- IT → EN chosen: Tempo (100%) that way, Persone (under 80%) stays English → Italian ----
d.querySelector('#direction-toggle [data-direction="it-en"]').click();
ok(ev('direction') === 'it-en' && /English → Italian/.test(d.querySelector('#noun-map .map-dir').textContent), 'IT → EN chosen: the map still reads English → Italian');
const ways = d.getElementById('hand-ways').textContent;
ok(!d.getElementById('hand-ways').hidden && /Italian → English · the rest under 80%/.test(ways), `the dock says how many go that way: “${ways}”`);
d.getElementById('start-btn').click();
const dirs = ev('deck.map(c => [c.noun, cardDir(c)])');
ok(dirs.filter(([k]) => tempo.includes(k)).every(([, x]) => x === 'it-en') && dirs.filter(([k]) => persone.includes(k)).every(([, x]) => x === 'en-it')
   && dirs.some(([k]) => persone.includes(k)), 'Tempo\'s words Italian → English, Persone\'s English → Italian');
const at = ev(`deck.findIndex(c => ${JSON.stringify(tempo)}.includes(c.noun))`);
ev(`index = ${at}; render();`);
const card = ev('deck[index]');
ok(ev('direction') === 'it-en' && d.getElementById('prompt').textContent.trim() === card.italian && !/under 80%/.test(d.getElementById('card-section').textContent),
   `a Tempo card: the Italian asked (${card.italian})`);
const enBefore = JSON.stringify(ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}]`));
d.getElementById('answer').value = card.english.replace(/\s*\(.*?\)/g, '').split('/')[0].trim();
d.getElementById('submit').click();
ok(ev(`loadSrs('nouns', 'it-en')[${JSON.stringify(card.noun)}].rl`) === T && JSON.stringify(ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}]`)) === enBefore,
   'answered: it goes on the Italian → English record, the English → Italian one untouched');
const heldAt = ev(`deck.findIndex(c => ${JSON.stringify(persone)}.includes(c.noun))`);
ev(`index = ${heldAt}; render();`);
ok(ev('direction') === 'en-it' && d.getElementById('prompt').textContent.trim() !== ev('deck[index].italian') && /EN → IT · under 80%/.test(d.getElementById('card-section').textContent),
   'a Persone card: English → Italian, its corner saying why');
ev('showSetup()');
ok(ev('direction') === 'it-en' && ev('flipBase') === null, 'back on the page: IT → EN still chosen');
d.querySelector('#direction-toggle [data-direction="en-it"]').click();
ok(ev('direction') === 'en-it', 'and English → Italian again with a tap');

// ---- Italian → English never counts for the % ----
const p = personeOrder[personeOrder.length - 1];
for (let i = 0; i < 12; i++) ev(`srsAnswer('nouns', 'it-en', ${JSON.stringify(p)}, true)`);
ev("showSetup();");
ok(toGo('persone') === 3, 'twelve right Italian → English: Persone still three short');

// ---- fading reads either way ----
const old = {}, oldBack = {};
tempo.forEach(k => { old[k] = { ...srs[k], l: T - 30, rl: T - 30 }; });
oldBack[tempo[0]] = { b: 2, d: T + 3, l: T - 1, rl: T - 1, rd: 1, h: '1' };   // right Italian → English yesterday
B = boot({ ...store(), 'sostantivi-stats-v1:srs': JSON.stringify({ ...srs, ...old }), 'sostantivi-stats-iten-v1:srs': JSON.stringify(oldBack) }, real);
({ d, ev } = B);
const it0 = ev(`SUBJECTS.nouns.items.find(n => n.noun === ${JSON.stringify(tempo[0])}).it`);
const sq = [...row('tempo').querySelectorAll('.map-cell')].find(c => c.title.startsWith(it0 + ' —'));
ok(!sq.classList.contains('fading') && row('tempo').querySelectorAll('.map-cell.fading').length === tempo.length - 1 && !row('tempo').classList.contains('done'),
   'last right English → Italian a month ago, but Italian → English yesterday: fresh; the rest fade, and the laurel goes');

// ---- Ripasso turns nothing round ----
ev(`localStorage.setItem('sostantivi-stats-v1:srs', JSON.stringify(Object.fromEntries(${JSON.stringify(tempo)}.map(k => [k, { b: 5, d: ${T}, l: ${T - 2}, rl: ${T - 2}, rd: 4, h: '1111111111' }])))); showSetup();`);
ev("direction = 'it-en'; showSetup(); startRipasso();");
ok(ev('deck.length') > 0 && ev('direction') === 'en-it' && ev('deck.every(c => cardDir(c) === "en-it")'), 'Ripasso, even with IT → EN chosen: every card English → Italian');

// ---- Numeri keeps its own switch ----
B = boot({ 'flipcards-subject': 'numeri' });
ok(!!B.d.querySelector('#direction-toggle [data-direction="it-en"]') && !!B.d.querySelector('#mode-toggle [data-mode="it-en"]'), 'Numeri keeps In cifre (its IT → EN)');
B.ev("numeriSetMode('it-en'); showSetup();");
ok(B.ev('direction') === 'it-en', 'and keeps it chosen');
ok(B.errors.length === 0, 'no errors');
done();
