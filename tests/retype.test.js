// After a miss, the right answer has to be typed before the next card: the box clears,
// the button reads Riscrivi →, and only a right copy moves on (as leniently checked as
// the answer itself). It's practice: score, history and review schedule stay as the miss
// left them. Every section, and a round across them — but only where the answer is Italian: it's there
// for the Italian spelling, so an English answer (Italian → English) is never typed out.
const { boot, ok, done } = require('./harness');
const key = (d, k) => d.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: k, bubbles: true }));

const round = (subj, keys, dir = 'en-it') => {
  const B = boot({ 'flipcards-subject': subj });
  B.ev(`direction = ${JSON.stringify(dir)}; selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`);
  B.d.getElementById('start-btn').click();
  return B;
};

// ---- Sostantivi: the whole flow ----
let { d, ev } = round('nouns', ['casa', 'pane']);
const first = ev('deck[0]'), placeholder = d.getElementById('answer').placeholder;
const statsBefore = ev(`JSON.stringify(stats[${JSON.stringify(first.noun)}] || null)`);
d.getElementById('answer').value = 'qualcosa';
d.getElementById('submit').click();
const ans = () => d.getElementById('answer'), sub = () => d.getElementById('submit');
ok(!ans().disabled && ans().value === '' && sub().textContent === 'Write it again →' && ans().classList.contains('retype') && ans().placeholder !== placeholder
   && /Type it below to go on/.test(d.getElementById('feedback').textContent), 'a miss: the box clears for the right answer, and the button reads Write it again →');
const after = { score: ev('score'), stats: ev(`JSON.stringify(stats[${JSON.stringify(first.noun)}])`), srs: ev(`JSON.stringify(loadSrs('nouns', 'en-it')[${JSON.stringify(first.noun)}])`) };
key(d, 'Enter');
ok(ev('index') === 0 && /Type the answer to go on/.test(d.getElementById('retype-hint').textContent), 'Enter alone does not move on');
ans().value = 'la cosa sbagliata';
sub().click();
ok(ev('index') === 0 && /Not quite/.test(d.getElementById('retype-hint').textContent) && ans().classList.contains('retype-miss'), 'nor does a wrong copy (the box shakes)');
ans().value = first.italian.toUpperCase();
key(d, 'Enter');
ok(ev('index') === 1, 'the right answer (capitals forgiven, like the answer itself) moves on');
ok(ev('score') === after.score && ev(`JSON.stringify(stats[${JSON.stringify(first.noun)}])`) === after.stats && ev(`JSON.stringify(loadSrs('nouns', 'en-it')[${JSON.stringify(first.noun)}])`) === after.srs && statsBefore !== after.stats,
   'the retype is practice: the score, the card\'s history and its review stay as the miss left them');
ok(!ans().classList.contains('retype') && ans().placeholder === placeholder && sub().textContent === 'Check' && ans().value === '', 'the next card starts clean');
ans().value = ev('deck[1].italian');
sub().click();
ok(sub().textContent === 'Next →' && ans().dataset.locked === '1' && !ans().disabled, 'a right answer needs no retype: Next as before — the box locked, keeping its focus (and a phone its keyboard)');

// ---- Nothing typed: asked for an answer, nothing counted ----
({ d, ev } = round('nouns', ['casa', 'pane']));
const card0 = ev('deck[0]'), ph = d.getElementById('answer').placeholder, stats0 = ev(`JSON.stringify(stats[${JSON.stringify(card0.noun)}] || null)`);
key(d, 'Enter');
d.getElementById('submit').click();
ok(ev('index') === 0 && d.getElementById('feedback').classList.contains('hidden') && !ev('answered') && d.getElementById('answer').placeholder === 'type your answer first…'
   && d.getElementById('answer').classList.contains('retype-miss') && ev('score') === 0 && ev('roundMissed.size') === 0 && ev(`JSON.stringify(stats[${JSON.stringify(card0.noun)}] || null)`) === stats0,
   'an empty answer (Enter by accident) is never wrong: the box asks for an answer, and nothing is counted');
d.getElementById('answer').value = 'sbagliato'; d.getElementById('submit').click();
d.getElementById('answer').value = card0.italian; d.getElementById('submit').click();
ok(ev('index') === 1 && d.getElementById('answer').placeholder === ph, 'after a nudge and a miss, the next card gets its own placeholder back');

// ---- Skip: a skip counts as wrong, shows the answer, then it's typed out ----
({ d, ev } = round('nouns', ['casa', 'pane']));
const skipCard = ev('deck[0]'), skipBtn = () => d.getElementById('skip-btn');
const skipStats0 = ev(`JSON.parse(JSON.stringify(stats[${JSON.stringify(skipCard.noun)}] || { seen: 0, wrong: 0 }))`);
ok(skipBtn() && !skipBtn().hidden && skipBtn().textContent === 'Skip' && !skipBtn().classList.contains('ghost') && skipBtn().closest('.answer-extras') && d.querySelector('.answer-extras').previousElementSibling.classList.contains('input-row'), 'Skip is a button under the answer box, on the accent keys’ line, on every new card');
ok(['backgroundColor', 'boxShadow', 'borderRadius', 'height'].every(k => d.defaultView.getComputedStyle(skipBtn())[k] === d.defaultView.getComputedStyle(d.querySelector('.accent-key'))[k]), 'a key like the accents beside it (S2)');
skipBtn().click();
const skipStats1 = ev(`stats[${JSON.stringify(skipCard.noun)}]`);
ok(new RegExp('Skipped — the answer is ' + skipCard.italian).test(d.getElementById('feedback').textContent) && d.getElementById('feedback').classList.contains('incorrect')
   && skipStats1.seen === skipStats0.seen + 1 && skipStats1.wrong === (skipStats0.wrong || 0) + 1 && ev('score') === 0 && ev(`roundMissed.has(${JSON.stringify(skipCard.key)})`),
   'Skip: "Skipped — the answer is …", and it counts as wrong (history, missed list)');
ok(d.getElementById('submit').textContent === 'Write it again →' && !d.getElementById('answer').disabled && skipBtn().hidden, 'then the answer is to be typed out, as after any miss (Skip out of the way)');
d.getElementById('answer').value = skipCard.italian; d.getElementById('submit').click();
ok(ev('index') === 1 && !skipBtn().hidden, 'typed out: on to the next card, which offers Skip again');
d.getElementById('answer').value = ev('deck[1].italian'); d.getElementById('submit').click();
ok(d.getElementById('feedback').classList.contains('correct'), 'Check is never taken for a skip (it gets a click event, not true)');
({ d, ev } = round('presente', ['parlare']));
const formOf = "JSON.stringify(readStats('forme', direction)[formKey(deck[index].noun, deck[index].person)] || null)";   // a conjugation counts for its form (Dec 2026)
const v0 = ev(formOf);
d.getElementById('skip-btn').click();
ok(ev(formOf) !== v0 && /Skipped — the answer is/.test(d.getElementById('feedback').textContent), 'Present tense: a skip counts too now (for the form skipped)');
({ d, ev } = round('mipiace', ['mi-manca-l-italia']));
d.getElementById('skip-btn').click();
ok(/Skipped — the sentence is Mi manca l'Italia\./.test(d.getElementById('feedback').textContent.replace(/’/g, "'")) && d.getElementById('submit').textContent === 'Write it again →', 'Al contrario (sentence cards): Skipped — the sentence is …, then typed out');
({ d, ev } = round('nouns', ['casa'], 'it-en'));
d.getElementById('skip-btn').click();
ok(/Skipped — la casa means/.test(d.getElementById('feedback').textContent) && !d.getElementById('override-btn'), 'Italian → English: Skipped — … means …, with no "I was right" (there was no answer)');

// ---- Italian → English: no retype (it's for the Italian spelling); "I was right" still there ----
({ d, ev } = round('nouns', ['casa', 'pane'], 'it-en'));
d.getElementById('answer').value = 'home sweet home';
d.getElementById('submit').click();
ok(d.getElementById('submit').textContent === 'Next →' && d.getElementById('answer').dataset.locked === '1' && !d.getElementById('retype-hint')
   && !d.getElementById('answer').classList.contains('retype') && !ev('mustRetype') && ev('roundMissed.size') === 1,
   'Italian → English: a miss counts, but the English is not typed out — Next, the box locked');
ok(!!d.getElementById('override-btn'), 'and "I was right — count it" is still offered');
key(d, 'Enter');
ok(ev('index') === 1, 'Enter moves straight on');
d.getElementById('skip-btn').click();
ok(d.getElementById('submit').textContent === 'Next →' && !d.getElementById('retype-hint'), 'a skip, too: the meaning shows, Next moves on');
({ d, ev } = round('nouns', ['casa'], 'it-en'));
d.getElementById('answer').value = 'home sweet home';
d.getElementById('submit').click();
d.getElementById('override-btn').click();
ok(d.getElementById('submit').textContent === 'Next →' && d.querySelector('#feedback.correct'), '"I was right — count it" turns the back right');
key(d, 'Enter');
ok(!!d.querySelector('.complete'), 'and Enter moves on');
({ d, ev } = round('pronomi', ['lo-vedo'], 'it-en'));
d.getElementById('answer').value = 'la vedo'; d.getElementById('submit').click();
ok(d.getElementById('submit').textContent === 'Write it again →' && ev('mustRetype'), 'Pronouns, whose answer is Italian both ways: still typed out');
d.getElementById('answer').value = 'Lo vedo.'; d.getElementById('submit').click();
ok(!!d.querySelector('.complete'), 'and moves on once it is typed right');

// ---- Verbs, sentences (Al contrario's, since Scrittura was removed in Dec 2026), prepositions, your most missed ----
({ d, ev } = round('presente', ['parlare']));
d.getElementById('answer').value = 'xyz'; d.getElementById('submit').click();
d.getElementById('answer').value = ev('deck[index].italian'); d.getElementById('submit').click();
ok(ev('index') === 1, 'Present tense: the conjugation, typed right, moves on');
({ d, ev } = round('mipiace', ['mi-manca-l-italia']));
d.getElementById('answer').value = 'mi mancano italia'; d.getElementById('submit').click();
d.getElementById('answer').value = 'mi manca l italia'; d.getElementById('submit').click();
ok(ev('index') === 1 && !!d.querySelector('.complete'), "Al contrario: the sentence, as leniently as the answer (no capital, no full stop, l italia)");
({ d, ev } = round('prepositions', ['parlo-del-libro', 'parlo-dei-libri']));
d.getElementById('answer').value = 'parlo di il libro'; d.getElementById('submit').click();
ok(d.getElementById('submit').textContent === 'Write it again →' && !!d.querySelector('.sent-why'), 'Preposizioni: the Why stays on screen to copy from');
d.getElementById('answer').value = 'Parlo del libro'; d.getElementById('submit').click();
ok(ev('index') === 1 && ev('deck[index].italian') === 'Parlo dei libri.', 'and the plural follows once it is typed right');
const R = boot({ 'flipcards-subject': 'nouns' });
R.ev(`(() => { const s = loadSrs('nouns', 'en-it'); s.casa = { b: 1, d: today(), l: today() - 1, h: '00' }; saveSrs('nouns', 'en-it', s); writeStats('nouns', 'en-it', { casa: { seen: 2, wrong: 2 } }); startMissed(); })()`);
R.d.getElementById('answer').value = 'no'; R.d.getElementById('submit').click();
ok(R.d.getElementById('submit').textContent === 'Write it again →', 'a round of your most missed asks for it too');
R.d.getElementById('answer').value = R.ev('deck[index].italian'); R.d.getElementById('submit').click();
ok(!!R.d.querySelector('.complete'), 'and moves on once it is typed right');
done();
