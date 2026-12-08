// La mappa in the other word sections — Presente (the regular and irregular verbs), adjectives — as in
// Sostantivi: a line per topic, the known first and dotted, the % of the topic you know,
// topics ranked by it, a panel beside with the topic's items and actions, and the section's
// own chart under I progressi. The page's top: the intro and its controls left, Start right.
const { boot, ok, done } = require('./harness');

for (const [subj, charts, word] of [['presente', ['Le desinenze', 'Gli irregolari'], 'verb'], ['adjectives', ['Le concordanze'], 'adjective']]) {
  const B = boot({ 'flipcards-subject': subj });
  const map = B.d.getElementById('noun-map');
  ok(map && map.querySelectorAll('.map-row').length === B.ev(`SUBJECTS.${subj}.themes.length`) && B.ev(`SUBJECTS.${subj}.themes`).every(t => map.querySelector(`.map-row[data-topic="${t.key}"]`).querySelectorAll('.map-cell').length === t.nouns.length),
     `${subj}: La mappa — a line per topic, a square per ${word}`);
  ok(B.d.getElementById('theme-row').hidden && !B.d.querySelector('.setup-side') && B.d.querySelector('details.grid-fold summary').textContent.startsWith(`Every ${word}, one by one`), `${subj}: the theme chips and side column give way to it; the ${word}s fold away underneath`);
  ok(B.d.querySelector('#map-panel .endings-title').textContent === 'I progressi' && !B.d.querySelector('#map-panel .map-chart'), `${subj}: the panel — I progressi`);
  B.d.getElementById('rules-btn').click();
  const titles = [...B.d.querySelectorAll('#chart-overlay .endings-title')].map(h => h.textContent);
  ok(titles.join() === charts.join(), `${subj}: Le regole, by the title, opens ${charts.join(' and ')} (${titles.join(', ')})`);
  B.d.getElementById('chart-close').click();
  ok(B.d.querySelector('header #head-sub #mode-toggle') && B.d.querySelector('#hand .setup-options #direction-toggle') && (subj === 'adjectives' || B.d.querySelector('.section-tools #person-picker')) && B.d.querySelector('#hand #start-btn'),
     `${subj}: practice mode and direction in the hand${subj === 'adjectives' ? '' : ', the persons above the map'} — Start on the right`);
  ok(new RegExp(`${word}s over time`, 'i').test(map.textContent) && B.errors.length === 0, `${subj}: in its own words (${word}s over time), without errors`);
}

// ---- Verb history in the verbs' own format counts; conjugating a verb right through makes it known ----
let B = boot({ 'flipcards-subject': 'presente', 'verbi-regolari-stats': JSON.stringify({ parlare: { attempts: 6, wrongs: 0 }, cantare: { attempts: 6, wrongs: 5 } }) });
const topicOf = k => B.ev(`SUBJECTS.presente.themes.find(t => t.nouns.includes(${JSON.stringify(k)})).key`);
const cell = k => [...B.d.querySelectorAll(`.map-row[data-topic="${topicOf(k)}"] .map-cell`)].find(c => c.title.startsWith(B.ev(`VERB_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).it || ${JSON.stringify(k)}`)));
ok(cell('parlare') && cell('parlare').classList.contains('known') && /right 6 of 6 · known/.test(cell('parlare').title) && !cell('cantare').classList.contains('known'),
   'parlare, right 6 of 6 in the verbs\' own history: known; cantare, 1 of 6: not');
B.ev("verbMode = 'conjugations'; showSetup(); selectedNouns = new Set(['ballare']); updateReadout();");
B.d.getElementById('start-btn').click();
let guard = 0;
while (B.d.querySelector('.container').dataset.view === 'game' && B.ev('index < deck.length') && guard++ < 20) {
  B.d.getElementById('answer').value = B.ev('(currentCard ? currentCard() : deck[index]).italian'); B.d.getElementById('submit').click(); B.d.getElementById('submit').click();
}
B.ev('showSetup()');
const ballare = () => B.ev("knowState(loadSrs('verbs', 'en-it').ballare, readStats('verbs', 'en-it').ballare)");
ok(!ballare().known && ballare().why === 'right on 1 day — needs 3 different days', 'ballare, conjugated right through (six persons) in one round: not yet — right on 1 day');
B.ev(`(() => { const t0 = today(); today = () => t0 + 1; srsAnswer('verbs', 'en-it', 'ballare', true); today = () => t0 + 2; srsAnswer('verbs', 'en-it', 'ballare', true); today = () => t0; showSetup(); })()`);
ok(ballare().known && cell('ballare').classList.contains('known'), '…and right on each of the next two days: known — every answer counts');
const scores = [...B.d.querySelectorAll('#noun-map .map-row')].map(r => parseInt(r.querySelector('.map-score').textContent, 10));
ok(scores.every((x, i) => i === 0 || scores[i - 1] >= x), 'topics ranked by how much of them you know');

// ---- A topic opens in the panel; its actions work on verbs ----
B.d.querySelector(`.map-row[data-topic="${topicOf('cantare')}"] .map-head`).click();
const panel = B.d.getElementById('map-panel');
ok(/^.+ · \d+ of \d+ known$/.test(panel.querySelector('.endings-sub').textContent) && !/one by one/.test(panel.textContent) && /To work on/.test(panel.textContent), 'the topic opens beside the map: one line under its name (how many known), no hint');
const verbsNotKnown = B.ev('mapNotKnown(mapTopic(SUBJECTS[subject].themes.find(t => t.key === mapOpen), new Map(SUBJECTS[subject].items.map(n => [n.noun, n])))).map(c => c.key)');
panel.querySelector('[data-map-pick="unknown"]').click();
ok(B.d.querySelector('.container').dataset.view === 'game' && verbsNotKnown.includes('cantare') && B.ev(`deck.length > 0 && deck.every(c => ${JSON.stringify(verbsNotKnown)}.includes(c.noun))`),
   `Practise the ones not yet known: a round of just those verbs (${verbsNotKnown.length}, cantare among them), conjugated`);
B.ev('showSetup()');
B.d.querySelector('#subject-toggle [data-subject="adjectives"]').click();
ok(!B.d.querySelector('#noun-map .map-row.open') && B.d.querySelector('#map-panel .endings-title').textContent === 'I progressi', 'another section: no topic left open');
ok(B.errors.length === 0, 'no errors along the way');
done();
