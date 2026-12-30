// A new word's first look (Dec 2026, Nassim): a card whose word has never been answered, in any direction,
// says so ("new noun", "new verb"…) and its Skip is free — the answer shows and is typed out, but nothing is
// counted (score, streak, history, review, missed list). Once per word: the free look is kept, synced and
// backed up, so the word's next card is an ordinary one. Typing an answer instead counts as it always has.
const { boot, ok, done } = require('./harness');

const fresh = w => { delete w.MAZZO_NEW_WORDS; };   // the harness turns the feature off for the other suites
const round = (subj, keys, { storage = {}, dir = 'en-it', setup = fresh } = {}) => {
  const B = boot({ 'flipcards-subject': subj, ...storage }, setup);
  B.ev(`direction = ${JSON.stringify(dir)}; selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`);
  B.d.getElementById('start-btn').click();
  return B;
};
const tag = d => d.getElementById('card-new');
const skip = d => d.getElementById('skip-btn');
const fbText = d => d.getElementById('feedback').textContent.replace(/’/g, "'");

// ---- A never-answered noun: the tag, and Skip · free ----
let B = round('nouns', ['casa']);
let { d, ev } = B;
const card = ev('deck[0]');
ok(!tag(d).hidden && tag(d).textContent === 'new noun', 'a never-answered noun says so above its prompt: new noun');
ok(skip(d).textContent === 'Skip · free' && skip(d).classList.contains('free')
   && d.getElementById('skip-top').textContent === 'Skip · free', 'its Skip reads Skip · free (the phone\'s Skip up top too)');
ok(!skip(d).hasAttribute('title') && !d.getElementById('skip-top').hasAttribute('title'), 'no tooltip on either Skip (Dec 11 2026, Nassim)');
ev('streak = 4; score = 2;');
skip(d).click();
const fb = d.getElementById('feedback');
ok(fb.classList.contains('fresh') && !fb.classList.contains('incorrect') && new RegExp(`New noun — the answer is ${card.italian}`).test(fbText(d)),
   'the free look: "New noun — the answer is …", in gold, not marked wrong');
ok(ev(`stats[${JSON.stringify(card.noun)}] === undefined`) && ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(card.noun)}] === undefined`)
   && ev('score') === 2 && ev('streak') === 4 && !ev(`roundMissed.has(${JSON.stringify(card.key)})`),
   'nothing counted: no history, no review, the score and streak as they were, not among the missed');
ok(ev(`!!freeLooks()['nouns:${card.noun}']`) && JSON.parse(ev(`localStorage.getItem('mazzo-free-look-v1')`))[`nouns:${card.noun}`].at > 0, 'the free look is kept, so it is given once');
ok(d.getElementById('submit').textContent === 'Write it again →' && /first look is free — type it below/.test(d.getElementById('retype-hint').textContent),
   'then the answer is typed out, as after any skip');
d.getElementById('answer').value = card.italian; d.getElementById('submit').click();
ok(ev('index') === 1 && B.errors.length === 0, 'typed out: on to the next card');

// ---- The same word next time: an ordinary card ----
const kept = { 'mazzo-free-look-v1': ev(`localStorage.getItem('mazzo-free-look-v1')`) };
({ d, ev } = B = round('nouns', ['casa'], { storage: kept }));
ok(tag(d).hidden && skip(d).textContent === 'Skip' && !skip(d).classList.contains('free'), 'next time, its free look taken: no tag, the ordinary Skip');
skip(d).click();
ok(d.getElementById('feedback').classList.contains('incorrect') && /Skipped — the answer is/.test(fbText(d)) && ev(`stats.casa.wrong`) === 1,
   'and a skip counts as wrong again');

// ---- Typing instead counts as always, and the word is no longer new ----
({ d, ev } = B = round('nouns', ['pane']));
d.getElementById('answer').value = 'il pan'; d.getElementById('submit').click();
ok(d.getElementById('feedback').classList.contains('incorrect') && ev('stats.pane.wrong') === 1 && ev("roundMissed.has(deck[0].key)"), 'a new word typed wrong counts as any miss');
const typed = { 'sostantivi-stats-v1': ev(`localStorage.getItem('sostantivi-stats-v1')`) };
({ d, ev } = round('nouns', ['pane'], { storage: typed }));
ok(tag(d).hidden && skip(d).textContent === 'Skip', 'once answered, it is no longer new');

// ---- Answered in another direction: not new ----
({ d, ev } = round('nouns', ['libro'], { storage: { 'sostantivi-stats-iten-v1': JSON.stringify({ libro: { seen: 1, wrong: 0 } }) } }));
ok(tag(d).hidden && skip(d).textContent === 'Skip', 'a word answered only Italian → English is not new English → Italian');

// ---- Presente: under the verb's own part; the infinitive card isn't tagged ----
({ d, ev } = round('presente', ['parlare']));
ok(!tag(d).hidden && tag(d).textContent === 'new verb', 'Present tense: new verb');
skip(d).click();
ok(/New verb — the answer is/.test(fbText(d)) && ev(`!!freeLooks()['verbs:parlare']`), 'its free look is kept under its part (verbs:parlare)');
({ d, ev } = round('presente', ['parlare'], { setup: w => { fresh(w); w.MAZZO_INFINITIVE_FIRST = true; } }));
ok(!!ev('verbGate') && tag(d).hidden && skip(d).textContent === 'Skip', 'the infinitive card (it counts for nothing anyway) has no tag');
d.getElementById('answer').value = 'parlare'; d.getElementById('submit').click();
d.getElementById('submit').click();   // Avanti: on to its forms
ok(!ev('verbGate') && !tag(d).hidden && skip(d).textContent === 'Skip · free', 'its first form is the new word\'s first card');

// ---- A sentence section ----
({ d, ev } = round('mipiace', ['mi-manca-l-italia']));
ok(tag(d).textContent === 'new sentence', 'Al contrario: new sentence');
skip(d).click();
ok(/New sentence — the sentence is Mi manca l'Italia\./.test(fbText(d)) && d.getElementById('submit').textContent === 'Write it again →', 'its free look: New sentence — the sentence is …, then typed out');

// ---- Kept in backups, synced ----
ok(ev("storageKeys().includes('mazzo-free-look-v1')") && ev("syncedKeys().get('mazzo-free-look-v1')") === 'latest', 'the free looks are in backups and synced (latest per word)');

// ---- The other suites: off ----
({ d, ev } = round('nouns', ['casa'], { setup: null }));
ok(tag(d).hidden && skip(d).textContent === 'Skip', 'with the harness\'s MAZZO_NEW_WORDS = false, no tag and the ordinary Skip');

done();
