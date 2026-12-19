// Both ways (Dec 2026, Nassim chose B of the canvas "Il Mazzo — Italian to English, earned"):
// A topic's % is English → Italian only. Italian → English is a choice on the hand's switch — never the default, never
// dealt by itself (Nassim, Dec 6: "always just an option, not the default and never forced"); chosen, it plays the words
// of topics 80% known English → Italian that way, and the rest stay English → Italian. Those answers keep a word fresh
// (fading reads the last right answer either way) but never count for the %. A topic with every word known and none
// fading — known both ways, English → Italian and Italian → English (Dec 7, Nassim: 100% English → Italian alone isn't
// it) — wears a postmark in place of its %, dated the day it lasts till (Dec 7: il timbro, in place of the laurel): completo, per ora. Numeri and Pronomi keep their switch (their directions are modes).
// Locked till 80% (Dec 2026, Nassim chose B of the canvas "Il Mazzo — locking Italian → English"): IT → EN can be chosen
// only when every word in the hand is in a topic at 80% — till then a padlock and a filling bar, and why in a pop-out.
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
const itBtn = () => d.querySelector('#direction-toggle [data-direction="it-en"]');
ok(!!itBtn() && itBtn().classList.contains('locked') && itBtn().getAttribute('aria-disabled') === 'true' && /80%/.test(itBtn().getAttribute('aria-label')),
   'IT → EN is there but locked with an empty hand, its label saying it opens at 80%');
ok(itBtn().textContent.trim() === 'IT → EN' && !!itBtn().querySelector('.lock-ico') && !!itBtn().querySelector('.lock-bar i'), 'its words stay IT → EN; a padlock and a bar inside');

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
ok(/IT → EN opens at 80%/.test(d.querySelector('.map-key').textContent) && !!d.querySelector('.map-key .mk-ways .mk-line') && !!d.querySelector('.map-key .mk-stamp .stamp') && /completo, per ora/.test(d.querySelector('.map-key').textContent),
   'the key names IT → EN at 80%, by a sample of its line, and the postmark');
// ---- the Italian → English line under the squares (Dec 18 2026, C of the canvas "Il Mazzo — Italian → English, how far along") ----
{ const line = row('tempo').querySelector('.map-strip .map-back-line');
  ok(!!line && line.classList.contains('open') && line === line.parentElement.lastElementChild && !line.textContent,
     'Tempo, open: a bare line closes its strip of squares, no words');
  ok(line.title === `Italian → English: ${tempo.length} known · 0 to work on · 0 not tried` && line.style.getPropertyValue('--k') === '100%' && line.style.getPropertyValue('--w') === '100%',
     `its title gives the numbers: “${line.title}”, and it is drawn all known`);
  ok(/, Italian → English open, \d+ known that way/.test(row('tempo').querySelector('.map-head').getAttribute('aria-label')), 'the row\'s label says how many are known that way');
  const shut = row('persone').querySelector('.map-strip .map-back-line');
  ok(!!shut && !shut.classList.contains('open') && !shut.title && !shut.getAttribute('style'), 'Persone, locked: the line\'s space kept, nothing drawn and no title');
  ok([...d.querySelectorAll('.map-row:not(.map-parent)')].every(r => r.querySelectorAll('.map-back-line').length === 1), 'every topic row has the line or its space, so the rows are one height');
  ok(ev("mapBackLineHTML({ ways: null, backKnown: null, cells: [{}] })") === '' && !ev("bothWays('pronomi')"), 'Pronomi (its directions are modes): no line');
  const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
  ok(/\.map-head \.map-strip \{ justify-self: start; \}/.test(css) && /\.map-back-line \{ flex: 0 0 100%; height: 10px; padding: 3px 0;/.test(css),
     'the strip is as wide as its squares and the line under it as wide; 10px to hover, 4px drawn (Dec 19: 4px, Nassim)'); }
{ // to work on: tried Italian → English, not known yet
  const someSt = { ...backSt }, someSrs = { ...back };
  delete someSrs[tempo[0]]; someSt[tempo[0]] = { seen: 2, wrong: 1 };
  delete someSrs[tempo[1]]; delete someSt[tempo[1]];
  const S = boot(store({ 'sostantivi-stats-iten-v1': JSON.stringify(someSt), 'sostantivi-stats-iten-v1:srs': JSON.stringify(someSrs) }), real);
  const line = S.d.querySelector('.map-row[data-topic="tempo"] .map-back-line.open'), n = tempo.length, pc = v => `${+(v / n * 100).toFixed(2)}%`;
  ok(!!line && line.title === `Italian → English: ${n - 2} known · 1 to work on · 1 not tried`, `one tried and missed, one not tried: “${line && line.title}”`);
  ok(line.style.getPropertyValue('--k') === pc(n - 2) && line.style.getPropertyValue('--w') === pc(n - 1), 'drawn known, then to work on, then the rest');
  ok(S.errors.length === 0, 'no errors'); }
{ const how = [...d.querySelectorAll('.map-how .how-table tr')].map(r => `${r.querySelector('th').textContent}: ${r.querySelector('td').textContent}`);
  ok(how.includes('Postmark: every word known both ways, none fading · dated till the first would fade'), 'How it\'s scored: the postmark needs both ways');
  ok(how.includes('%: how much of the topic is known, English → Italian') && how.some(x => /^⇄ IT → EN: opens for a topic at 80% known English → Italian · your hand’s switch unlocks when every topic in it is open/.test(x)),
     'How it\'s scored explains both'); }
// the columns: one width for the score and one for the button on every row, so a % and the postmark line up
const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
ok(/\.map-head \{ display: grid; grid-template-columns: 132px minmax\(0, 1fr\) 52px;/.test(css) && /\.map-line \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 44px;/.test(css)
   && /\.map-score \{ justify-self: center;/.test(css) && /\.map-add \{ position: relative; width: 100%;/.test(css), 'the score and the button sit in fixed-width columns, the score centred (the button a small card since Dec 2026: 44px)');

// ---- the panel ----
row('tempo').querySelector('.map-head').click();
let panel = d.getElementById('map-panel');
ok(!!panel.querySelector('.map-ways-box.done .stamp') && /Completo, per ora/.test(panel.textContent) && /All \d+ known both ways · till about/.test(panel.textContent), 'Tempo\'s panel: completo, known both ways, and till when');
ok(/▶ Practise the \d+ you know/.test(panel.textContent) && ![...panel.querySelectorAll('button')].some(b => /both ways/.test(b.textContent)), 'its known words, no “both ways” button: the switch decides');
ok(!panel.querySelector('.map-ways-box.open'), 'completo says nothing else (the open box is for a topic not yet completo)');
row('persone').querySelector('.map-head').click();
panel = d.getElementById('map-panel');
ok(!panel.querySelector('.map-ways-box') && !/opens with/.test(panel.textContent), 'Persone\'s panel (locked): no IT → EN line (Dec 19 2026, Nassim: not needed)');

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
     && pn.querySelector('.map-ways-box.open').textContent === `⇄ IT → EN open · ${tempo.length - 1} of ${tempo.length} known that way`,
     'its panel: Italian → English open, and how far to completo');
  ok(S.errors.length === 0, 'no errors');
}

// ---- English → Italian, the default: nothing turned round ----
ev(`selectedNouns = new Set(${JSON.stringify([...tempo, ...persone])}); deckTopics = null; updateReadout();`);
const tempoCard = d.querySelector('.hand-card[data-topic="tempo"]');
ok(tempoCard.classList.contains('hand-done') && !!tempoCard.querySelector('svg.stamp.hand-stamp .stamp-day') && tempoCard.querySelector('.stamp-day').textContent === String(tillDay.getUTCDate()),
   'Tempo\'s hand card wears the postmark on its corner, the same date');
ok(!d.getElementById('hand-ways') && !d.getElementById('lock-pop'), 'no line under the count, and no pop-out till asked (Nassim: nothing moves the dock)');
d.getElementById('start-btn').click();
ok(ev('deck.length') > 0 && ev('deck.every(c => cardDir(c) === "en-it")'), 'a round English → Italian: every card that way, Tempo\'s included');
for (let i = 0; i < Math.min(5, ev('deck.length')); i++) { ev(`index = ${i}; render();`); if (ev('direction') !== 'en-it') break; }
ok(ev('direction') === 'en-it', 'no card turns round by itself');
// the round menu's switch: a Persone card in the round keeps it shut
let roundIt = d.querySelector('#controls .direction-toggle [data-dir="it-en"]');
ok(roundIt.classList.contains('locked') && !!roundIt.querySelector('.lock-bar'), 'in the round: IT → EN locked too');
const before = ev('deck.map(c => c.key).join()');
roundIt.click();
ok(ev('direction') === 'en-it' && ev('deck.map(c => c.key).join()') === before, 'a tap on it: nothing changes, the round goes on');
ok(!d.getElementById('lock-pop').hidden && /Persone/.test(d.getElementById('lock-pop').textContent), `and a pop-out says why: “${d.getElementById('lock-pop').textContent}”`);
ev('showSetup()');
ok(d.getElementById('lock-pop').hidden, 'leaving the round hides it');

// ---- Tempo (100%) with Persone (three short): locked ----
ok(itBtn().classList.contains('locked'), 'Tempo and Persone in the hand: IT → EN locked');
const fill = +itBtn().style.getPropertyValue('--lock-fill');
ok(fill > 0.9 && fill < 1, `its bar nearly full: Persone is three short (${fill.toFixed(2)})`);
ok(/Persone: 3 more words/.test(itBtn().getAttribute('aria-label')) && itBtn().dataset.why === 'Persone · 3 more to 80%', `its why names the topic holding it: “${itBtn().getAttribute('aria-label')}” (a phone's list: “${itBtn().dataset.why}”)`);
const dockBefore = d.getElementById('table').innerHTML.replace(/ class="[^"]*"| style="[^"]*"/g, '');
itBtn().click();
ok(ev('direction') === 'en-it' && d.querySelector('#direction-toggle [data-direction="en-it"]').classList.contains('active'), 'a tap on it chooses nothing: still English → Italian');
ok(itBtn().classList.contains('nudge'), 'it gives a small shake');
const pop = d.getElementById('lock-pop');
ok(!!pop && !pop.hidden && pop.parentElement === d.body && /Italian → English opens at 80%/.test(pop.textContent) && /Persone/.test(pop.textContent) && /3 more words/.test(pop.textContent),
   `why, in a pop-out on the page, not in the dock: “${pop.textContent}”`);
ok(d.getElementById('table').innerHTML.replace(/ class="[^"]*"| style="[^"]*"/g, '') === dockBefore, 'the dock itself unchanged: nothing added to it');
d.body.click();
ok(pop.hidden, 'a click elsewhere hides it');

// ---- every topic holding it, furthest from 80% first (Dec 2026, Nassim: not just the weakest) ----
{
  const other = ev(`NOUN_THEMES.find(t => !t.sub && !NOUN_THEMES.some(p => p.sub === t.key) && t.nouns.every(k => !${JSON.stringify([...tempo, ...personeAll])}.includes(k)))`);
  ev(`selectedNouns = new Set(${JSON.stringify([...tempo, ...persone, ...other.nouns])}); deckTopics = null; updateReadout();`);
  itBtn().click();
  const names = [...pop.querySelectorAll('.lp-row .lp-name')].map(e => e.textContent);
  ok(names.length === 2 && names[0] === other.label && names[1] === 'Persone' && /3 more words/.test(pop.querySelectorAll('.lp-row')[1].textContent),
     `the pop-out lists both topics under 80%, the furthest first: ${names.join(', ')}`);
  ok(/: \d+ more words · 1 more topic under 80%/.test(itBtn().getAttribute('aria-label')), `its label counts the other: “${itBtn().getAttribute('aria-label')}”`);
  d.body.click();
  ev('selectedNouns = new Set(nounData.map(n => n.noun)); deckTopics = null; updateReadout();');
  const held = ev('handLock().held.length');
  itBtn().click();
  ok(held > 7 && pop.querySelectorAll('.lp-row').length === 6 && pop.querySelector('.lp-more').textContent === `+ ${held - 6} more topics under 80%`,
     `a big hand: six listed, the rest counted (${held} in all)`);
  d.body.click();
  ev(`selectedNouns = new Set(${JSON.stringify([...tempo, ...persone])}); deckTopics = null; updateReadout();`);
}

// ---- Tempo alone: open ----
ev(`selectedNouns = new Set(${JSON.stringify(tempo)}); deckTopics = null; updateReadout();`);
ok(!itBtn().classList.contains('locked') && !itBtn().hasAttribute('aria-disabled') && itBtn().classList.contains('just-opened'), 'Persone out: IT → EN opens, the bar filling green as it does');
itBtn().click();
ok(ev('direction') === 'it-en' && /English → Italian/.test(d.querySelector('#noun-map .map-dir').textContent), 'IT → EN chosen: the map still reads English → Italian');
d.getElementById('start-btn').click();
ok(ev('deck.length') > 0 && ev('deck.every(c => cardDir(c) === "it-en")'), 'every card of the round Italian → English');
roundIt = d.querySelector('#controls .direction-toggle [data-dir="it-en"]');
ok(roundIt.classList.contains('active') && !roundIt.classList.contains('locked'), 'the round menu: IT → EN chosen, no lock');
const card = ev('deck[index]');
ok(ev('direction') === 'it-en' && d.getElementById('prompt').textContent.trim() === card.italian && !/under 80%/.test(d.getElementById('card-section').textContent),
   `a Tempo card: the Italian asked (${card.italian})`);
const enBefore = JSON.stringify(ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}]`));
d.getElementById('answer').value = card.english.replace(/\s*\(.*?\)/g, '').split('/')[0].trim();
d.getElementById('submit').click();
ok(ev(`loadSrs('nouns', 'it-en')[${JSON.stringify(card.noun)}].rl`) === T && JSON.stringify(ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}]`)) === enBefore,
   'answered: it goes on the Italian → English record, the English → Italian one untouched');
ev('showSetup()');
ok(ev('direction') === 'it-en' && ev('flipBase') === null, 'back on the page: IT → EN still chosen');

// ---- a topic under 80% back in the hand: back to English → Italian ----
ev(`selectedNouns = new Set(${JSON.stringify([...tempo, ...persone])}); deckTopics = null; updateReadout();`);
ok(ev('direction') === 'en-it' && itBtn().classList.contains('locked') && d.querySelector('#direction-toggle [data-direction="en-it"]').classList.contains('active'),
   'Persone back in: IT → EN locks again and the hand is English → Italian');

// ---- a round that was Italian → English before the lock (a saved deck): a card under 80% still plays English → Italian ----
ev('direction = "it-en"; startGame();');
const heldAt = ev(`deck.findIndex(c => ${JSON.stringify(persone)}.includes(c.noun))`);
ev(`index = ${heldAt}; render();`);
ok(ev('direction') === 'en-it' && d.getElementById('prompt').textContent.trim() !== ev('deck[index].italian') && /EN → IT · under 80%/.test(d.getElementById('card-section').textContent),
   'a Persone card: English → Italian, its corner saying why');
ev('showSetup()');
ok(ev('direction') === 'en-it', 'and back on the page the lock puts the hand English → Italian');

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
