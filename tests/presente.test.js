// Presente (Dec 2026): the regular and irregular verbs in one section, under two headings — with their history left
// exactly where it was. Presente has no stores of its own: it reads Verbi regolari's and Verbi irregolari's together
// and writes each verb back to its own. And the menu: Verbi is Presente and Participi; Frasi is in Grammatica;
// Scrittura and Dialoghi have been deleted (the Racconti cover them).
const { boot, ok, done } = require('./harness');

const reg = { parlare: { attempts: 6, wrongs: 1 }, essere: { attempts: 9, wrongs: 9 } };   // a stray essere in the regular store, as an old game might have left
const B = boot({ 'flipcards-subject': 'verbs', 'verbi-regolari-stats': JSON.stringify(reg), 'verbi-irregolari-stats': JSON.stringify({ essere: { attempts: 3, wrongs: 0 } }),
  'mazzo-verb-persons-v1': JSON.stringify({ verbs: ['io', 'tu'] }), 'verbi-irregolari-assoc-v1': JSON.stringify({ essere: 'to be or not' }) });
const { d, ev } = B;
const store = k => JSON.parse(B.w.localStorage.getItem(k) || '{}');
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly');
ok(ev('subject') === 'presente' && d.querySelector('.pill-name').textContent === 'Present tense', 'last on Verbi regolari: you land on Present tense');

// ---- The menu ----
const menu = [...d.querySelectorAll('#subject-toggle [data-subject]')].map(b => b.dataset.subject);
ok(menu.join() === 'nouns,adjectives,presente,participi,avverbi,numeri,determiners,pronouns,prepositions,expressions',
   'the menu: Present tense and Past participles under Verbi; four sections in Grammar; no Scrittura or Dialoghi');
ok(ev('FAMILIES.map(f => f.key).join()') === 'parole,grammatica,racconti', 'three families: Parole, Grammar, Stories');
for (const [from, to] of [['irregular', 'presente'], ['sentences', 'nouns'], ['dialoghi', 'nouns']]) {   // a deleted section: the first one, as any unknown
  const X = boot({ 'flipcards-subject': from });
  ok(X.ev('subject') === to && X.warns.length === 0, `last on ${from}: you land on ${to}`);
}
ok(ev("!SUBJECTS.sentences && !SUBJECTS.dialoghi && !storageKeys().some(k => /scrittura|dialoghi/.test(k)) && ![...syncedKeys().keys()].some(k => /scrittura|dialoghi/.test(k))"),
   'Scrittura and Dialoghi are gone, and nothing of them is backed up or synced');

// ---- The page ----
const R = boot({ 'flipcards-subject': 'presente' }, w => { delete w.MAZZO_VERB_MODE; });   // the real default, not the harness's
ok([...R.d.querySelectorAll('#mode-toggle .mode-option')].map(b => b.dataset.mode).join() === 'infinitives,conjugations' && R.ev('verbMode') === 'infinitives'
   && R.d.querySelector('#mode-toggle .mode-option.active').dataset.mode === 'infinitives' && R.d.getElementById('person-picker').hidden,
   'Practise: Infinitives only first, and chosen when the page opens — the persons hidden until Conjugations');
R.ev("selectedNouns = new Set(['parlare', 'essere']); updateReadout();");
ok(R.d.getElementById('card-count').textContent === '2', 'one card a verb, to begin with');
R.d.querySelector('#mode-toggle [data-mode="conjugations"]').click();
ok(R.ev('verbMode') === 'conjugations' && !R.d.getElementById('person-picker').hidden && R.d.getElementById('card-count').textContent === '12', 'Conjugations: the persons, six cards a verb');
const groups = [...d.querySelectorAll('#noun-map .map-group[data-group]')].map(g => `${g.dataset.label}: ${d.querySelectorAll(`#noun-map .map-row[data-group="${g.dataset.group}"]`).length}`);
ok(groups.join(' · ') === 'Regolari: 4 · Irregolari: 2', `The map: ${groups.join(' · ')}`);
ok(ev('SUBJECTS.presente.items.length') === 250 && ev('SUBJECTS.presente.frequency.length') === 250 && ev("SUBJECTS.presente.frequency.slice(0, 3).join()") === 'essere,avere,fare',
   'all 250 verbs, the most common first');
ok(ev("JSON.stringify({ p: stats.parlare, e: stats.essere })") === JSON.stringify({ p: { seen: 6, wrong: 1 }, e: { seen: 3, wrong: 0 } }),
   "Present tense reads both stores — each verb from its own (the stray essere doesn't win)");
ok(ev("associations.essere") === 'to be or not', "and the irregular verbs' associations");
ok(ev("activePersons('presente').join()") === 'io,tu', "the persons start from the regular verbs' choice");
ok(ev("!SUBJECTS.presente.statsKeys && !storageKeys().some(k => /presente/.test(k) && !/presente-forme/.test(k)) && ![...syncedKeys().keys()].some(k => /presente/.test(k) && !/presente-forme/.test(k))"),
   'no stores of its own to back up or sync — only its forms\' (Dec 2026: each conjugation scored on its own)');
d.getElementById('rules-btn').click();
const chart = d.getElementById('chart-overlay').textContent;
ok(/The endings/.test(chart) && /The irregulars/.test(chart), "The rules: both charts");
d.getElementById('chart-close').click();
ev("topicsIn(['freq1', 'irr1']); renderHand();");
const handEn = [...d.querySelectorAll('#hand-fan .hand-card[data-topic]')].map(c => c.textContent.replace(/\s+/g, ' '));
ok(handEn.some(t => /regular · the 50 most common/.test(t)) && handEn.some(t => /irregular · the 25 most common/.test(t)), 'a hand card says regular or irregular');
ev('clearHand(); selectedNouns.clear(); updateReadout();');

// ---- Playing: a conjugation counts for its form; the verb's own answers go to the verb's own store ----
ev("selectedNouns = new Set(['parlare', 'essere']); saveVerbPersons('presente', ['io']); capValue = ''; updateReadout();");
d.getElementById('start-btn').click();
const charts = [];
for (let i = 0; i < 2; i++) {
  charts.push(`${ev('deck[index].noun')}:${d.getElementById('chart-btn').getAttribute('aria-label').replace(/^Chart: /, '')}`);
  d.getElementById('answer').value = ev('deck[index].italian');
  d.getElementById('submit').click(); d.getElementById('submit').click();
}
ok(charts.includes('parlare:The endings') && charts.includes('essere:The irregulars'), "in a round, the chart is the card's own");
ev('showSetup()');
const fm = store('presente-forme-stats-v1');   // the deck is shuffled: either verb may come first
ok(Object.keys(fm).sort().join() === 'essere|io,parlare|io' && ['essere|io', 'parlare|io'].every(k => fm[k].seen === 1 && fm[k].wrong === 0)
   && store('verbi-regolari-stats').parlare.attempts === 6 && store('verbi-irregolari-stats').essere.attempts === 3,
   'Conjugations: parlo and sono each counted as a form of their own — the verbs\' counts left as they were');
ok(store('verbi-regolari-stats:srs').parlare && store('verbi-irregolari-stats:srs').essere && !store('verbi-regolari-stats:srs').parlare.h && !store('verbi-irregolari-stats:srs').essere.h,
   "each verb's review moved on in its own schedule, with no answer logged towards knowing it");
d.querySelector('#mode-toggle [data-mode="infinitives"]').click();
d.getElementById('start-btn').click();
for (let i = 0; i < 2; i++) {
  d.getElementById('answer').value = ev('deck[index].italian');
  d.getElementById('submit').click(); d.getElementById('submit').click();
}
ev('showSetup()');
ok(store('verbi-regolari-stats').parlare.attempts === 7 && store('verbi-irregolari-stats').essere.attempts === 4, 'parlare counted in the regular store, essere in the irregular one');
ok(store('verbi-regolari-stats').essere.attempts === 9 && !store('verbi-irregolari-stats').parlare, "what a store holds for another verb is left as it was");
ok(store('verbi-regolari-stats:srs').parlare && !store('verbi-regolari-stats:srs').essere && store('verbi-irregolari-stats:srs').essere, 'the schedules too');
const t = ev('today()'), hr = store('verbi-regolari-stats:hist')[t], hi = store('verbi-irregolari-stats:hist')[t];
ok(hr.n === 1 && hi.n === 1 && ev(`loadHist('presente', 'en-it')[${t}].n`) === 2 && store('presente-forme-stats-v1:hist')[t].n === 2, 'the day’s answers: in Infinitives one in each part’s history, two in Present tense’s; the two conjugations in the forms’');
ok(ev("JSON.stringify(sumHist([{ 1: { n: 2, r: 1, k: 5, p: 9 }, 3: { n: 1, r: 1, k: 6, p: 9 } }, { 2: { n: 4, r: 4, k: 2, p: 3 } }]))")
   === JSON.stringify({ 1: { n: 2, r: 1, k: 5, p: 9 }, 2: { n: 4, r: 4, k: 7, p: 12 }, 3: { n: 1, r: 1, k: 8, p: 12 } }), "Present tense's history: each part's known and practised as it last stood");

// ---- Your palest words and your most missed ----
ok(ev("WORD_SECTIONS.join()") === 'nouns,presente,participi,adjectives,numeri,avverbi,racconti', 'gathered from the sections of single words: Present tense in place of the two verb lists, and Past participles');
ev(`(() => { const t0 = today(); verbMode = 'infinitives'; for (const [s, k] of [['verbs', 'cantare'], ['irregular', 'avere']]) { const x = loadSrs(s, 'en-it'); x[k] = { b: 1, d: t0, l: t0 - 1, h: '000' }; saveSrs(s, 'en-it', x); writeStats(s, 'en-it', { ...readStats(s, 'en-it'), [k]: { seen: 3, wrong: 3 } }); } })()`);
const missed = ev("mostMissed().filter(c => c.s === 'presente').map(c => c.key).sort().join()");
ok(/avere/.test(missed) && /cantare/.test(missed), `the verbs you keep missing come from both stores, as Present tense's: ${missed}`);
ev("verbMode = 'conjugations'");

// ---- Restoring a backup made on Verbi irregolari ----
ok(ev("(() => { localStorage.setItem(SUBJECT_KEY, 'irregular'); applySubject('irregular'); showSetup(); return subject; })()") === 'presente', 'a backup or a link to an old verb section opens Present tense');
ok(B.errors.length === 0, 'no errors along the way');
done();
