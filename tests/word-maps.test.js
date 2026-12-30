// La mappa in the other word sections — Presente (the regular and irregular verbs), adjectives — as in
// Sostantivi: a line per topic, the known first and dotted, the % of the topic you know,
// topics ranked by it, a panel beside with the topic's items and actions, and the section's
// own chart under the progress card. The page's top: the intro and its controls left, Start right. Presente in Conjugations
// (the harness's mode) scores each form on its own (Dec 2026): a square a form, each verb's side by side.
const { boot, ok, done } = require('./harness');

for (const [subj, charts, word, unit, per] of [['presente', ['Le desinenze', 'Gli irregolari'], 'verb', 'form', 6], ['adjectives', ['Le concordanze'], 'adjective', 'adjective', 1]]) {
  const B = boot({ 'flipcards-subject': subj });
  const map = B.d.getElementById('noun-map');
  ok(map && map.querySelectorAll('.map-row').length === B.ev(`SUBJECTS.${subj}.themes.length`) && B.ev(`SUBJECTS.${subj}.themes`).every(t => map.querySelector(`.map-row[data-topic="${t.key}"]`).querySelectorAll('.map-cell').length === t.nouns.length * per),
     `${subj}: La mappa — a line per topic, a square per ${unit}`);
  if (per > 1) ok(B.ev('SUBJECTS.presente.themes').every(t => [...map.querySelectorAll(`.map-row[data-topic="${t.key}"] .map-verb`)].filter(g => g.querySelectorAll('.map-cell').length === per).length === t.nouns.length),
     `${subj}: each verb's ${per} forms side by side`);
  ok(B.d.getElementById('theme-row').hidden && !B.d.querySelector('.setup-side') && B.d.querySelector('details.grid-fold summary').textContent.startsWith(`Every ${word}, one by one`), `${subj}: the theme chips and side column give way to it; the ${word}s fold away underneath`);
  ok(/ progress/.test(B.d.querySelector('#map-panel .prog-title').textContent) && !B.d.querySelector('#map-panel .map-chart'), `${subj}: beside it, its progress (${B.d.querySelector('#map-panel .prog-title').textContent})`);
  B.d.getElementById('rules-btn').click();
  const titles = [...B.d.querySelectorAll('#chart-overlay .endings-title')].map(h => h.textContent);
  ok(titles.join() === charts.join(), `${subj}: Le regole, by the title, opens ${charts.join(' and ')} (${titles.join(', ')})`);
  B.d.getElementById('chart-close').click();
  ok(B.d.querySelector('header #head-sub #mode-toggle') && B.d.querySelector('#hand .setup-options #direction-toggle') && (subj === 'adjectives' || B.d.querySelector('.section-tools #person-picker')) && B.d.querySelector('#hand #start-btn'),
     `${subj}: practice mode and direction in the hand${subj === 'adjectives' ? '' : ', the persons above the map'} — Start on the right`);
  B.ev(`(() => { const s = formsOn() ? 'forme' : subject, d = mapDir(subject); for (const p of storeParts(s)) saveHist(p, formsOn() ? d : partDir(subject, p, d), Object.fromEntries([3, 2, 1].map(i => [today() - i, { n: 4, r: 3, k: 4 - i, p: 5 }]))); drawNounMap(); })()`);
  ok(map.querySelector('.prog-chart').getAttribute('aria-label').toLowerCase() === `${unit}s known over time` && B.errors.length === 0, `${subj}: its chart in its own words (${unit}s over time), without errors`);
}

// ---- The verb's own history counts for the verb (Infinitives only); conjugating it counts for each form (Dec 2026) ----
let B = boot({ 'flipcards-subject': 'presente', 'verbi-regolari-stats': JSON.stringify({ parlare: { attempts: 6, wrongs: 0 }, cantare: { attempts: 6, wrongs: 5 } }) });
const topicOf = k => B.ev(`SUBJECTS.presente.themes.find(t => t.nouns.includes(${JSON.stringify(k)})).key`);
const cellIn = (k, word) => [...B.d.querySelectorAll(`.map-row[data-topic="${topicOf(k)}"] .map-cell`)].find(c => c.title.startsWith(`${word} — `));
const conj = (k, p) => B.ev(`VERB_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).verb.conj.${p}`);
B.d.querySelector('#mode-toggle [data-mode="infinitives"]').click(); B.ev('drawNounMap()');
ok(cellIn('parlare', 'parlare') && cellIn('parlare', 'parlare').classList.contains('known') && /right 6 of 6 · known/.test(cellIn('parlare', 'parlare').title) && !cellIn('cantare', 'cantare').classList.contains('known'),
   'Infinitives: parlare, right 6 of 6 in the verbs\' own history: known; cantare, 1 of 6: not');
B.d.querySelector('#mode-toggle [data-mode="conjugations"]').click(); B.ev('drawNounMap()');
ok(cellIn('parlare', conj('parlare', 'io')).classList.contains('new') && /not tried yet/.test(cellIn('parlare', conj('parlare', 'io')).title),
   "Conjugations: parlo is a word of its own — not tried yet, whatever the verb's record");
B.ev("showSetup(); selectedNouns = new Set(['ballare']); updateReadout();");
B.d.getElementById('start-btn').click();
let guard = 0;
while (B.d.querySelector('.container').dataset.view === 'game' && B.ev('index < deck.length') && guard++ < 20) {
  B.d.getElementById('answer').value = B.ev('(currentCard ? currentCard() : deck[index]).italian'); B.d.getElementById('submit').click(); B.d.getElementById('submit').click();
}
B.ev('showSetup()');
const form = p => B.ev(`knowState(loadSrs('forme', 'en-it')['ballare|${p}'], readStats('forme', 'en-it')['ballare|${p}'])`);
ok(['io', 'tu', 'lui', 'noi', 'voi', 'loro'].every(p => !form(p).known && form(p).why === '4 more right answers to count'), 'ballare, conjugated right through (six persons) in one round: one right answer for each form — none known yet');
ok(B.ev("!readStats('verbs', 'en-it').ballare && !loadSrs('verbs', 'en-it').ballare.h && loadSrs('verbs', 'en-it').ballare.d > today()"), "the verb's own record: no answer counted for it, only its review moved on");
B.ev(`(() => { const t0 = today(); for (let i = 0; i < 4; i++) srsAnswer('forme', 'en-it', 'ballare|io', true); today = () => t0 + 1; srsAnswer('forme', 'en-it', 'ballare|io', true); today = () => t0 + 2; srsAnswer('forme', 'en-it', 'ballare|io', true); today = () => t0; showSetup(); })()`);
ok(form('io').known && cellIn('ballare', conj('ballare', 'io')).classList.contains('known') && !cellIn('ballare', conj('ballare', 'tu')).classList.contains('known'),
   '…ballo, right four more times and on each of the next two days: known, its square dotted — balli not yet');
const scores = [...B.d.querySelectorAll('#noun-map .map-row')].map(r => parseInt(r.querySelector('.map-score').textContent, 10));
ok(scores.every((x, i) => i === 0 || scores[i - 1] >= x), 'topics ranked by how much of them you know');

// ---- A band opens in the panel: its tiles are verbs (what goes in your deck), its counts and rounds forms ----
B.d.querySelector(`.map-row[data-topic="${topicOf('ballare')}"] .map-head`).click();
const panel = B.d.getElementById('map-panel');
ok(/^.+ · \d+ of \d+ forms known$/.test(panel.querySelector('.endings-sub').textContent) && !/one by one/.test(panel.textContent) && /To work on/.test(panel.textContent)
   && /1 of 6 forms known/.test(panel.querySelector('[data-map-noun="ballare"]').title), 'the band opens beside the map: one line under its name (how many forms known), no hint; ballare a tile to work on, 1 of 6 forms known');
const formsNotKnown = B.ev('mapNotKnown(scopeTopic(mapScope(), SUBJECTS[subject].themes.find(t => t.key === mapOpen))).map(c => c.key)');
panel.querySelector('[data-map-pick="unknown"]').click();
ok(B.d.querySelector('.container').dataset.view === 'game' && !formsNotKnown.includes('ballare|io') && formsNotKnown.includes('ballare|tu')
   && B.ev(`deck.length > 0 && deck.every(c => ${JSON.stringify(formsNotKnown)}.includes(formKey(c.noun, c.person))) && deck.some(c => c.noun === 'ballare') && !deck.some(c => c.noun === 'ballare' && c.person === 'io')`),
   `Practise the ones not yet known: a round of just those forms (${formsNotKnown.length}; ballo, known, left out)`);
B.ev('showSetup()');
B.d.querySelector('#subject-toggle [data-subject="adjectives"]').click();
ok(!B.d.querySelector('#noun-map .map-row.open') && B.d.querySelector('#map-panel .prog-title').textContent === 'Adjectives progress', 'another section: no topic left open');
ok(B.errors.length === 0, 'no errors along the way');
done();
