// I temi del giro (Dec 2026, Nassim chose A of the canvas "Il Mazzo — the end of a round, richer", without its La mappa
// link): the end card draws La mappa's row for each topic the round's words come from — a square a word, the round's
// own outlined, those that became known in it ringed in gold, the % before → now, ⇄ when the round opened Italian →
// English. Most played first, at most 6 rows; a round across sections names each one. Nothing is saved.
const { boot, ok, done } = require('./harness');
const J = JSON.stringify;
const { w, d, ev, errors, warns } = boot({ 'flipcards-subject': 'possessives' });
ok(warns.length === 0 && errors.length === 0, 'loads cleanly');

const seed = (k, h, seen, wrong) => ev(`(() => {
  const s = loadSrs(subject, 'en-it'); s[${J(k)}] = { b: 3, d: today() + 3, l: today() - 1, h: ${J(h)}, rd: 3 }; saveSrs(subject, 'en-it', s);
  const st = readStats(subject, 'en-it'); st[${J(k)}] = { seen: ${seen}, wrong: ${wrong} }; writeStats(subject, 'en-it', st); stats = loadStats(); })()`);
const answer = (key, right) => {
  ev(`index = deck.findIndex(c => c.noun === ${J(key)}); render();`);
  d.getElementById('answer').value = right ? ev('deck[index].italian') : 'sbagliato';
  d.getElementById('submit').click();
};
const finish = () => ev('index = deck.length; render();');
const rows = () => [...d.querySelectorAll('.round-topics .rt-row')];
const rowOf = key => d.querySelector(`.round-topics .rt-row[data-topic="${key}"]`);
const line = r => r.querySelector('.rt-line').textContent;
const score = r => r.querySelector('.rt-score').textContent.replace(/\s+/g, '');

// ---- A round of Mio: one word becomes known, and the topic reaches 80% ----
const keys = ev("THEMES.find(t => t.key === 'mio').nouns");
const [k0, k1, k2, k3, k4] = keys;
ok(keys.length === 6 && ev(`THEMES.filter(t => t.nouns.some(k => ${J(keys)}.includes(k))).length`) === 1, `Mio: 6 phrases, in no other topic (${keys.join(', ')})`);
[k0, k1, k2, k3].forEach(k => seed(k, '1111111111', 10, 0));
seed(k4, '1111', 4, 0);   // one more right answer to count
ev(`selectedNouns = new Set(${J(keys)}); capValue = ''; updateReadout();`);
d.getElementById('start-btn').click();
ok(ev('deck.length') === 12, 'a round of the 6, singular and plural');
keys.forEach(k => answer(k, true));
finish();
const box = d.querySelector('.complete .round-topics');
ok(!!box && box.previousElementSibling.classList.contains('msg'), 'the end card: I temi del giro under the message');
const head = box.querySelector('.rt-head');
ok(head.textContent === 'I temi del giro' && head.dataset.gloss === 'i temi del giro' && ev("!!GLOSS['i temi del giro']"), 'its heading is glossed');
ok(!box.querySelector('a') && !/mappa/i.test(box.textContent), 'no link to La mappa (Nassim)');
let row = rowOf('mio');
ok(rows().length === 1 && !!row, 'one row: the round was all Mio');
ok(row.querySelectorAll('.rt-strip .map-cell').length === 6 && row.querySelector('.map-it').textContent === ev("THEMES.find(t => t.key === 'mio').label"), 'a square a phrase, as the map draws the row');
ok(row.querySelectorAll('.map-cell.up').length === 1 && row.querySelectorAll('.map-cell.in').length === 5 && !row.querySelector('.map-cell.up.in'),
   'the phrase known this round ringed in gold; the other 5 played outlined');
ok(line(row) === '6 this round · +1 known', `its line: "${line(row)}"`);
ok(score(row) === '67→83%' && row.querySelector('.rt-was').textContent === '67', `the % before and now: "${score(row)}"`);
ok(row.querySelector('.rt-opens') && row.querySelector('.rt-opens').textContent === '⇄ IT → EN now open', 'reaching 80%: Italian → English now open');
ok([...box.querySelectorAll('.rt-key span')].map(s => s.textContent).join('|') === 'in this round|known this round', 'the key says what the marks mean (nothing untried here)');
ok(!box.querySelector('.rt-sec') && !box.querySelector('.rt-more'), 'one section: no section names; few topics: nothing more to count');
ok(!Object.keys(w.localStorage).some(k => /giro|topic|before/i.test(k)), 'nothing new saved: the before is held in memory');

// ---- Play again: a fresh before; two mistakes in a row lose a phrase ----
seed(k0, '1111111110', 10, 1);   // known, its last answer wrong
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
ok(ev('container.dataset.view') === 'game' && ev('deck.length') === 12, 'Enter plays them all again');
answer(k0, false);
keys.slice(1).forEach(k => answer(k, true));
finish();
row = rowOf('mio');
ok(line(row) === '6 this round · 1 no longer known' && !row.querySelector('.map-cell.up'), `a new round, a new before: "${line(row)}"`);
ok(score(row) === '83→67%' && !row.querySelector('.rt-opens'), `the % falls: "${score(row)}"`);

// ---- A quick round of the missed keeps the round's before ----
d.getElementById('missed-quick').click();
ok(ev('container.dataset.view') === 'game' && ev('deck.length') === 1, 'a quick round of the one missed');
answer(k0, true);
finish();
row = rowOf('mio');
ok(ev('deck.length') === 12 && line(row) === '6 this round · 1 no longer known' && score(row) === '83→67%',
   `back on the round's summary, measured from the round's start: "${line(row)}", "${score(row)}"`);
d.getElementById('back-to-setup').click();

// ---- A round over many topics: the 6 most played, the rest counted, equal ones in the map's order ----
ev("clearHand(); applySubject('nouns'); showSetup();");
const picks = ev(`(() => { const th = SUBJECTS.nouns.themes, leaves = th.filter(t => !th.some(o => o.sub === t.key)), count = k => leaves.filter(t => t.nouns.includes(k)).length;
  return leaves.map(t => [t.key, t.nouns.find(k => count(k) === 1)]).filter(([, k]) => k).slice(0, 9); })()`);
ok(picks.length === 9, `a noun from each of 9 topics (${picks.map(p => p[1]).join(', ')})`);
ev(`selectedNouns = new Set(${J(picks.map(p => p[1]))}); capValue = ''; updateReadout();`);
d.getElementById('start-btn').click();
finish();
ok(rows().length === 6 && d.querySelector('.rt-more') && d.querySelector('.rt-more').textContent === '+ 3 more topics' && rows().every(r => line(r) === '1 this round'),
   `six rows and "${d.querySelector('.rt-more') && d.querySelector('.rt-more').textContent}"`);
ok(J(rows().map(r => r.dataset.topic)) === J(picks.slice(0, 6).map(p => p[0])), "equal counts keep the map's own order");
ok(d.querySelectorAll('.rt-strip .map-cell.in').length === 6 && !d.querySelector('.map-cell.up'), 'nothing answered: the words outlined, none ringed');
d.getElementById('back-to-setup').click();

// ---- A round across sections names each ----
ev(`startMixedSession([{ subj: 'nouns', n: SUBJECTS.nouns.items.find(i => i.noun === 'pane') }, { subj: 'avverbi', n: AVV_ITEMS[0] }],
  { title: 'Ripasso del giorno', subtitle: 'Il Mazzo', doc: 'Ripasso' })`);
ok(ev('reviewMode') || ev('deck.length') === 2, 'a mixed round of a noun and a little word');
finish();
const secs = [...d.querySelectorAll('.round-topics .rt-sec')].map(e => e.textContent);
ok(secs.length === 2 && secs.includes(ev("navLabel('nouns')")) && secs.includes(ev("navLabel('avverbi')")), `each section named over its rows (${secs.join(', ')})`);
ok(d.querySelectorAll('.round-topics .rt-rows').length === 2 && rows().length >= 2, 'its own rows under each');
ok(errors.length === 0 && warns.length === 0, `no errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);

// ---- Conjugations: a square a form, each verb's forms side by side ----
const P = boot({ 'flipcards-subject': 'presente' });
P.ev("selectedNouns = new Set(['parlare']); saveVerbPersons('presente', ['io', 'tu']); capValue = ''; updateReadout();");
P.d.getElementById('start-btn').click();
ok(P.ev('deck.length') === 2 && P.ev('deck.every(c => c.person)'), 'a round of two forms of parlare');
P.ev('index = deck.length; render();');
const prow = P.d.querySelector('.round-topics .rt-row');
ok(!!prow && prow.querySelector('.rt-strip').classList.contains('map-forms') && prow.querySelectorAll('.map-verb').length > 0
   && prow.querySelectorAll('.map-cell.in').length === 2 && / forms$/.test(prow.querySelector('.map-en').textContent),
   `its band's squares are forms, parlare's two outlined (${prow && prow.querySelector('.map-en').textContent})`);
ok(P.errors.length === 0 && P.warns.length === 0, 'no errors');

done();
