// Four grammar sections (Dec 22 2026, Nassim: seven were too many to keep track of; built as drawn on the canvas
// "Il Mazzo — four grammar sections"): My, this, some (Possessivi, Questo e quello), Pronouns (Pronomi, Al contrario),
// Prepositions as it was, Expressions (Si dice così, Frasi). Each joined section has no stores of its own: every card
// keeps the record it had, in the store it had it in; hands, rounds and settings kept before come along.
const { boot, ok, done } = require('./harness');

const J = JSON.stringify;
const read = (B, k) => JSON.parse(B.w.localStorage.getItem(k) || 'null');
const card = (B, k) => B.ev(`cardsForItem(SUBJECTS[subject].items.find(n => n.noun === ${J(k)}))[0]`);
const say = (B, t) => { B.d.getElementById('answer').value = t; B.d.getElementById('submit').click(); };
const round = (B, keys) => { B.ev(`clearHand(); ${J(keys)}.forEach(k => selectedNouns.add(k)); deckTopics = null; updateReadout();`); B.d.getElementById('start-btn').click(); };

// ---- The four, and every card in them ----
let B = boot({ 'flipcards-subject': 'nouns' });
ok(B.ev("FAMILIES.find(f => f.key === 'grammatica').sections.map(navLabel).join('|')") === 'My, this, some|Pronouns|Prepositions|Expressions', 'Grammar: four sections');
const JOINED = { determiners: ['possessives', 'determinanti', 140, 25], pronouns: ['pronomi', 'mipiace', 241, 19], expressions: ['sidice', 'phrases', 144, 18] };
for (const [s, [a, b, cards, topics]] of Object.entries(JOINED)) {
  ok(B.ev(`SUBJECTS.${s}.items.length`) === cards && B.ev(`SUBJECTS.${s}.themes.length`) === topics
     && B.ev(`['${a}', '${b}'].every(p => SUBJECTS[p].items.every(n => SUBJECTS.${s}.items.some(x => x.noun === n.noun) && SUBJECTS.${s}.themes.some(t => t.nouns.includes(n.noun))))`),
     `${s}: ${cards} cards in ${topics} topics — every card of both, each in a topic`);
  ok(!B.ev(`SUBJECTS.${s}.statsKeys || SUBJECTS.${s}.assocKey`), `${s}: no stores of its own`);
}
ok(['possessivi', 'determinanti', 'pronomi', 'mipiace', 'sidice', 'frasi'].every(k => B.ev(`storageKeys().includes('${k}-stats-v1') && syncedKeys().get('${k}-stats-v1:srs') === 'schedule' && syncedKeys().get('${k}-stats-v1:hist') === 'history' && storageKeys().includes('${k}-stats-v1:hist')`)),
   'the six old stores are all still backed up and synced, with a history each');
ok(B.warns.length === 0 && B.errors.length === 0, 'the start-up check finds nothing lost or twice');

// ---- Progress made before: shown, added to in place, in each old store ----
const before = { 'possessivi-stats-v1': { 'il-mio-libro': { seen: 5, wrong: 1 } }, 'determinanti-stats-v1': { 'questo-libro': { seen: 2, wrong: 2 } } };
B = boot({ 'flipcards-subject': 'possessives', 'mazzo-verb-persons-v1': J({ possessivi: ['sg'] }), ...Object.fromEntries(Object.entries(before).map(([k, v]) => [k, J(v)])) });
const dets = B.ev("[POSS_ITEMS[0].noun, DET_ITEMS[0].noun]");
ok(B.ev('subject') === 'determiners' && B.ev('activeNumbers().join()') === 'sg', 'last in Possessives, singular only: My, this, some opens, singular only');
B.ev(`localStorage.setItem('possessivi-stats-v1', ${J(J({ [dets[0]]: { seen: 5, wrong: 1 } }))}); localStorage.setItem('determinanti-stats-v1', ${J(J({ [dets[1]]: { seen: 2, wrong: 2 } }))}); stats = loadStats();`);
ok(B.ev(`stats[${J(dets[0])}].seen`) === 5 && B.ev(`stats[${J(dets[1])}].wrong`) === 2, 'both old records read together');
round(B, dets);
for (let i = 0; i < 2; i++) { say(B, B.ev('deck[index].italian')); B.d.getElementById('submit').click(); }
ok(read(B, 'possessivi-stats-v1')[dets[0]].seen === 6 && read(B, 'determinanti-stats-v1')[dets[1]].seen === 3 && Object.keys(read(B, 'possessivi-stats-v1')).length === 1
   && read(B, 'possessivi-stats-v1:srs')[dets[0]] && read(B, 'determinanti-stats-v1:srs')[dets[1]], 'a round adds to each in its own store, and to its schedule');
ok(!Object.keys(B.w.localStorage).some(k => /^determiners|^pronouns|^expressions/.test(k)), 'and writes no store of a new name');

// ---- Pronouns: the switch turns the pronouns; a backwards verb is asked from the English ----
B = boot({ 'flipcards-subject': 'mipiace', 'mipiace-stats-v1': J({ 'mi-manca-l-italia': { seen: 4, wrong: 0 } }), 'mipiace-stats-iten-v1': J({ 'mi-manca-l-italia': { seen: 9, wrong: 3 } }) });
ok(B.ev('subject') === 'pronouns', 'last in Backwards verbs: Pronouns opens');
B.d.querySelector('#mode-toggle [data-mode="it-en"]').click();
ok(B.ev("stats['mi-manca-l-italia'].seen") === 4, 'In place of the noun: the map still reads its English → Italian record');
round(B, ['lo-vedo', 'mi-manca-l-italia']);
const asked = {};
for (let i = 0; i < 2; i++) {
  asked[B.ev('deck[index].noun')] = B.d.getElementById('prompt').textContent.trim();
  ok(!/under 80%/.test(B.d.getElementById('card-section').textContent), 'no word of a locked topic in the corner');
  say(B, B.ev('deck[index].italian')); B.d.getElementById('submit').click();
}
ok(asked['lo-vedo'] === 'Vedo Marco.' && asked['mi-manca-l-italia'] === 'I miss Italy.', `one round: ${J(asked)}`);
ok(read(B, 'mipiace-stats-v1')['mi-manca-l-italia'].seen === 5 && read(B, 'mipiace-stats-iten-v1')['mi-manca-l-italia'].seen === 9 && read(B, 'pronomi-stats-sub-v1')['lo-vedo'].seen === 1 && !read(B, 'pronomi-stats-v1'),
   'each answer in its own store and direction; the old Italian → English record is left as it was');
B.ev('showSetup()');
B.w.confirm = () => true;
B.d.getElementById('reset-stats').click();
ok(read(B, 'mipiace-stats-v1')['mi-manca-l-italia'].seen === 5 && !Object.keys(read(B, 'pronomi-stats-sub-v1') || {}).length, 'resetting In place of the noun leaves the backwards verbs\' record alone');

// ---- Expressions: the three phrases both lists had are one card, with both records kept ----
B = boot({ 'flipcards-subject': 'phrases', 'sidice-stats-v1': J({ 'come-stai': { seen: 1, wrong: 1 } }), 'frasi-stats-v1': J({ 'come-stai': { seen: 8, wrong: 1 }, ciao: { seen: 3, wrong: 0 } }),
  'frasi-stats-v1:srs': J({ 'come-stai': { b: 4, due: 99999, seen: 20000 } }), 'frasi-assoc-v1': J({ 'come-stai': 'stand' }) });
ok(B.ev('subject') === 'expressions' && B.ev("nounData.filter(n => n.noun === 'come-stai').length") === 1 && B.ev("stats['come-stai'].seen") === 8 && B.ev("loadSrs('expressions', 'en-it')['come-stai'].b") === 4
   && B.ev("associations['come-stai']") === 'stand', 'come stai?: one card, with the record that got further, and its association');
round(B, ['come-stai']);
say(B, 'come stai'); B.ev('showSetup()');
ok(read(B, 'frasi-stats-v1')['come-stai'].seen === 9 && read(B, 'sidice-stats-v1')['come-stai'].seen === 9 && read(B, 'frasi-stats-v1').ciao.seen === 3, 'an answer goes to both stores, so neither falls behind');
B.ev("subject = 'expressions'");
ok(['come-stai', 'come-sta', 'come-ti-chiami'].every(k => B.ev(`[SIDICE_ITEMS, PHRASE_ITEMS].every(l => { const o = l.find(n => n.noun === ${J(k)}).phrase, c = cardsForItem(EXPRESSION_ITEMS.find(n => n.noun === ${J(k)}))[0]; return [o.it, ...o.itAlts].every(a => checkCard(a, c, false).correct) && [...o.en.split(' / '), ...o.enAlts].every(a => checkCard(a, c, true).correct); })`)),
   'and it takes every answer either list took');

// ---- A hand, and a round, kept before ----
B = boot({ 'flipcards-subject': 'nouns', 'mazzo-hand-v1': J({ sections: { nouns: { w: ['tempo'], t: [] }, possessives: { w: B.ev("POSS_THEMES[0].nouns"), t: ['mio'] }, determinanti: { w: B.ev("DET_THEMES[0].nouns"), t: ['questo'] },
  mipiace: { w: B.ev("MIPIACE_ITEMS.filter(n => n.lemma === 'dispiacere').map(n => n.noun)"), t: ['dispiacere'] } }, seq: ['possessives:mio', 'mipiace:dispiacere', 'determinanti:questo'], mp: { lemma: ['dispiacere'] } }) });
const fan = [...B.d.querySelectorAll('#hand-fan .hand-card:not(.hand-slot)')].map(c => c.textContent.replace(/\s+/g, ' ').trim());
ok(fan.length === 4 && /Mio/.test(fan[0]) && /Questo/.test(fan[1]) && B.ev('subjectState.determiners.selected.size') === 13
   && B.ev("subjectState.pronouns.selected.size") === B.ev("MIPIACE_ITEMS.filter(n => n.lemma === 'dispiacere').length"), `a hand from before: nothing dropped (${fan.join(' / ')})`);
ok(B.ev("['possessives', 'determinanti', 'mipiace'].every(s => !subjectState[s].selected.size)"), 'and nothing left behind in the old sections');
const C = boot({ 'flipcards-subject': 'nouns' });
C.ev("applySubject('phrases'); clearHand(); selectedNouns = new Set(['ciao', 'grazie']); startGame();");
const snap = C.ev('JSON.stringify({ deck: deckSnapshot() })').replace(/"subject":"\w+"/, '"subject":"phrases"');
B = boot({ 'flipcards-subject': 'nouns', 'mazzo-last-deck-v1': snap });
B.ev('resumeLastDeck(true)');
ok(B.ev('subject') === 'expressions' && B.ev("deck.map(c => c.noun).sort().join()") === 'ciao,grazie' && B.d.querySelector('.container').dataset.view === 'game', 'a round kept in Phrases goes on, in Expressions');
say(B, B.ev('deck[index].italian'));
ok(Object.keys(read(B, 'frasi-stats-v1')).length === 1, 'its answers in the phrases\' own store');
ok(B.errors.length === 0 && C.errors.length === 0, 'no errors along the way');
done();
