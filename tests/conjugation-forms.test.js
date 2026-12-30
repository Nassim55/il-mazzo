// Each conjugation scored on its own (Dec 2026, Nassim chose A of the canvas "Il Mazzo — scoring each conjugation"):
// in Conjugations every form (parlo, parli…) keeps its own record, the map shows a square per form of the persons you
// practise, each verb's side by side, and I progressi counts forms — with each person's share and the verbs fully
// conjugated. The verb's own record is its meaning: only Infinitives counts for it.
const { boot, ok, done } = require('./harness');

const SIX = ['io', 'tu', 'lui', 'noi', 'voi', 'loro'];
const B = boot({ 'flipcards-subject': 'presente', 'mazzo-verb-persons-v1': JSON.stringify({ presente: SIX }) });
const { d, ev } = B;
const store = k => JSON.parse(B.w.localStorage.getItem(k) || '{}');
const panel = () => d.getElementById('map-panel');
const text = el => el.textContent.replace(/\s+/g, ' ');
const know = k => ev(`(() => { const real = today, t0 = today(); for (let i = 0; i < 6; i++) { today = () => t0 - 6 + i; srsAnswer('forme', 'en-it', '${k}', true); } today = real;
  const st = readStats('forme', 'en-it'); st['${k}'] = { seen: 6, wrong: 0 }; writeStats('forme', 'en-it', st); })()`);
const tried = (k, seen, wrong) => ev(`(() => { srsAnswer('forme', 'en-it', '${k}', ${wrong === 0}); const st = readStats('forme', 'en-it'); st['${k}'] = { seen: ${seen}, wrong: ${wrong} }; writeStats('forme', 'en-it', st); })()`);
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly');

// ---- The record: parlare known through, cantare but for loro (learning), ballare's lui learning ----
SIX.forEach(p => know(`parlare|${p}`));
SIX.slice(0, 5).forEach(p => know(`cantare|${p}`));
tried('cantare|loro', 1, 1); tried('ballare|lui', 2, 1);
ok(ev("knowState(loadSrs('forme', 'en-it')['parlare|io'], readStats('forme', 'en-it')['parlare|io']).known") && !ev("readStats('verbs', 'en-it').parlare"), 'a form known on its own record; the verb\'s own record untouched');
ev('drawNounMap()');

// ---- I progressi, in forms ----
const tiles = [...panel().querySelectorAll('.prog-tile')].map(text);
ok(/11 ?known/.test(tiles[0]) && /of 1500 forms · 1%/.test(tiles[0]) && /2 ?learning/.test(tiles[1]), `the tiles count forms, of the six persons' 1500 (${tiles.slice(0, 2).join(' | ')})`);
const rows = [...panel().querySelectorAll('.prog-persons li')];
ok(rows.length === 6 && rows.map(r => r.querySelector('.pp-name').textContent).join() === 'io,tu,lui / lei,noi,voi,loro'
   && rows.map(r => r.querySelector('.pp-n').textContent).join() === '2 · 1%,2 · 1%,2 · 1%,2 · 1%,2 · 1%,1 · 0%', 'By person: a row each, known of the 250 verbs');
ok(rows.filter(r => r.querySelector('.weakest')).length === 1 && rows[5].querySelector('.weakest'), 'the weakest person (loro) marked');
ok(rows.map(r => !!r.querySelector('button[data-prog-person]')).join() === 'false,false,true,false,false,true', 'a row plays only when it has forms you’re learning (lui, loro)');
ok(/^1 ?verbs fully conjugated ?all six forms known · 1 partly$/.test(text(panel().querySelector('.prog-full')).trim()), `verbs fully conjugated: parlare; cantare partly (${text(panel().querySelector('.prog-full')).trim()})`);
ok(/Forms over time/.test(text(panel())) && !/all six persons/.test(text(panel().querySelector('.prog-head:last-of-type') || panel())), 'Forms over time — every person picked, so no note');

// ---- The map: a square per form, each verb's side by side ----
const topicOf = k => ev(`SUBJECTS.presente.themes.find(t => t.nouns.includes('${k}')).key`);
const row = d.querySelector(`#noun-map .map-row[data-topic="${topicOf('parlare')}"]`);
const group = [...row.querySelectorAll('.map-verb')].find(g => g.firstElementChild.title.startsWith('parlo — '));
ok(group && group.children.length === 6 && [...group.children].every(c => c.classList.contains('known')) && group.children[1].title.startsWith('parli — '), "parlare's six forms side by side, each known");
ok(/Conjugations scores every form on its own/.test(ev("mapFullKeyHTML('presente')")) && !/Conjugations scores/.test(ev("mapFullKeyHTML('nouns')")), 'How it’s scored says so, for the verbs only');

// ---- Rounds from I progressi ----
panel().querySelector('[data-prog-person="loro"]').click();
ok(d.querySelector('.container').dataset.view === 'game' && ev("deck.map(c => formKey(c.noun, c.person)).join()") === 'cantare|loro', 'loro’s row: a round of the loro forms you’re learning — cantano');
ev('showSetup(); drawNounMap()');
panel().querySelector('[data-prog-play="known"]').click();
const played = ev("deck.map(c => formKey(c.noun, c.person)).sort().join()");
ok(played === [...SIX.map(p => `parlare|${p}`), ...SIX.slice(0, 5).map(p => `cantare|${p}`)].sort().join(), `Known: a round of the 11 forms known, not every form of their verbs (${ev('deck.length')})`);
ev('showSetup()');
ok(ev("selectedNouns.size") === 0, 'and the hand is as it was');

// ---- Only io: io squares, io forms ----
ev("saveVerbPersons('presente', ['io']); drawNounMap()");
const ioRow = d.querySelector(`#noun-map .map-row[data-topic="${topicOf('parlare')}"]`);
ok(!ioRow.querySelector('.map-verb') && ioRow.querySelectorAll('.map-cell').length === ev(`themeByKey('${topicOf('parlare')}').nouns.length`) && /· \d+ forms/.test(ioRow.querySelector('.map-n').textContent),
   'io only: one square a verb, its io form');
ok(/2 ?known ?of 250 forms/.test(text(panel().querySelector('.prog-tile'))) && !panel().querySelector('.prog-persons') && /all six persons/.test(text(panel())), 'I progressi: io forms only (parlo, canto), no By person; the chart says it counts all six');

// ---- Infinitives: the verbs, a square each ----
d.querySelector('#mode-toggle [data-mode="infinitives"]').click(); ev('drawNounMap()');
const infRow = d.querySelector(`#noun-map .map-row[data-topic="${topicOf('parlare')}"]`);
ok(!infRow.querySelector('.map-verb') && [...infRow.querySelectorAll('.map-cell')].some(c => c.title.startsWith('parlare — ')) && !/forms/.test(infRow.querySelector('.map-n').textContent), 'Infinitives: a square a verb');
ok(/0 ?known ?of 250 ·/.test(text(panel().querySelector('.prog-tile'))) && /Verbs over time/.test(text(panel())) && !panel().querySelector('.prog-persons'), 'I progressi counts verbs — none known yet: the forms don’t count for them');
d.querySelector('#mode-toggle [data-mode="conjugations"]').click();
ev("saveVerbPersons('presente', personOrder); drawNounMap()");

// ---- A form you keep missing comes back as itself; the answer counts for the form ----
ev(`(() => { const s = loadSrs('verbs', 'en-it'); s.ballare = { b: 2, d: today(), l: today() - 2, h: '11', rd: 1 }; saveSrs('verbs', 'en-it', s);
  writeStats('forme', 'en-it', { ...readStats('forme', 'en-it'), 'ballare|noi': { seen: 9, wrong: 8 } }); saveSrs('forme', 'en-it', { ...loadSrs('forme', 'en-it'), 'ballare|noi': { b: 1, d: today(), l: today() - 1, h: '000000001000', rd: 1 } }); startMissed(); })()`);
const rc = ev("deck.find(c => c.noun === 'ballare' && c.person === 'noi')");
ok(!!rc && ev("mostMissed()[0].key") === 'ballare|noi' && ev("deck.length === mostMissed().length && deck.every(c => mostMissed().some(m => m.key === `${c.noun}|${c.person}`))"), `your most missed, in Conjugations: forms, a card each, ballare’s noi the most (${ev("mostMissed().map(c => c.key).join(', ')")})`);
ev(`index = deck.findIndex(c => c.noun === 'ballare' && c.person === 'noi'); render();`);
const formBefore = (store('presente-forme-stats-v1')[`ballare|${rc.person}`] || { seen: 0 }).seen;
d.getElementById('answer').value = ev('deck[index].italian'); d.getElementById('submit').click();
const vs = store('verbi-regolari-stats:srs').ballare;
ok(store('presente-forme-stats-v1')[`ballare|${rc.person}`].seen === formBefore + 1 && vs.d > ev('today()') && vs.h === '11' && !store('verbi-regolari-stats').ballare,
   "the form counted; the verb's review moved on, with nothing logged towards knowing it");
ev('showSetup()');

// ---- I was right, on a form ----
ev("selectedNouns = new Set(['potere']); capValue = ''; updateReadout();");
d.getElementById('start-btn').click();
ev("setDirection(\'it-en\')");
ev("index = deck.findIndex(c => c.noun === 'potere' && c.person === 'io'); render();");
d.getElementById('answer').value = 'I am able to'; d.getElementById('submit').click();
ok(store('presente-forme-stats-iten-v1')['potere|io'].wrong === 1 && !!d.getElementById('override-btn'), 'a near miss on posso counts against the form, and offers I was right');
d.getElementById('override-btn').click();
const ps = store('presente-forme-stats-iten-v1:srs')['potere|io'];
ok(JSON.stringify(store('presente-forme-stats-iten-v1')['potere|io']) === JSON.stringify({ seen: 1, wrong: 0 }) && ps.h === '1' && ps.b === 2
   && store('presente-forme-stats-iten-v1:hist')[ev('today()')].r === 1, 'I was right: the form’s record, schedule and day as if right');
ok(!store('verbi-irregolari-stats-iten').potere && !store('verbi-irregolari-stats-iten:srs').potere.h, "the verb's own record still untouched");
ev('showSetup()');

// ---- A new verb's free look: once a verb, until it or any of its forms has an answer ----
const F = boot({ 'flipcards-subject': 'presente', 'presente-forme-stats-v1': JSON.stringify({ 'cantare|tu': { seen: 1, wrong: 0 } }) }, w => { delete w.MAZZO_NEW_WORDS; });
ok(F.ev("freshCard({ noun: 'ballare', person: 'io' }) && !freshCard({ noun: 'cantare', person: 'io' })"), 'a verb is new until any of its forms has an answer: ballare is, cantare (canti answered) is not');
ok(B.errors.length === 0 && F.errors.length === 0, 'no errors along the way');
done();
