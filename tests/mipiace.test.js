// Mi piace: verbs like piacere, drilled — natural English in, the Italian turned round out.
// The thing liked is the subject; the person goes in the pronoun. Word for word after you
// answer; Why explains a slip.
const { boot, ok, done } = require('./harness');

const deal = (keys, dir = 'en-it') => {
  const B = boot({ 'flipcards-subject': 'mipiace' });
  B.ev(`direction = ${JSON.stringify(dir)}; selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`);
  B.d.getElementById('start-btn').click();
  return B;
};
const key = (B, it) => B.ev(`sentenceKey(${JSON.stringify(it)})`);
const answer = (B, text) => { B.d.getElementById('answer').value = text; B.d.getElementById('submit').click(); return B.d.getElementById('feedback'); };
const why = fb => { const w = fb.querySelector('[class*=why]'); return w ? w.textContent.replace(/\s+/g, ' ').trim() : ''; };
const one = it => { const B0 = boot({ 'flipcards-subject': 'mipiace' }); const k = key(B0, it); return deal([k]); };

// ---- The section ----
let B = boot({ 'flipcards-subject': 'mipiace' });
ok(B.warns.length === 0 && B.errors.length === 0, 'loads cleanly — every word of every accepted answer in the deck, nothing twice');
const tabs = [...B.d.querySelectorAll('#subject-toggle .mode-option, #subject-toggle .family-go')].map(b => (b.querySelector('.section-name') || b.querySelector('.family-name') || b).textContent.trim());
ok(tabs[7] === 'Pronouns' && tabs[8] === 'Prepositions' && !tabs.includes('Backwards verbs') && tabs[2] === 'Present tense' && B.ev('SUBJECTS.mipiace.subtitle') === 'Memento Vocabula · Verbs that work backwards',
   'Al contrario — the verbs that work backwards — is in Pronouns, in Grammar, since Dec 22 2026 (the verbs themselves are in Parole, under Present tense)');
ok(B.ev('MIPIACE_ITEMS.length') === 133 && B.ev('MP_BACKWARDS.length') === 20 && B.ev("MP_BACKWARDS.every(r => MIPIACE_ITEMS.some(n => n.it === r[3]) && MIPIACE_ITEMS.some(n => n.lemma === r[0]))"),
   '133 sentences across 20 backwards verbs — every verb has some, and its example is one of them');
ok(B.ev("MIPIACE_LEVELS.length") === 14 && B.ev("SUBJECTS.pronouns.frequency.slice(-133).join('|')") === B.ev("MIPIACE_ORDER.join('|')"),
   'the sentences keep the levels\' order, easiest first: piace or piacciono … fixed expressions, then the newer verbs');
const T = it => B.ev(`(() => { const n = MIPIACE_ITEMS.find(n => n.it === ${JSON.stringify(it)}); return [n.chi.join('+'), n.cosa.join('+'), n.lemma, n.frase.join('+')].join(' / '); })()`);
ok(T('Gli piacciono gli animali.') === 'lui / piu / piacere / affermative' && T('Mi fanno male gli occhi.') === 'mi / piu / fare male / affermative'
   && T('Lei ti piace.') === 'ti / persona / piacere / affermative' && T('Ci piace andare al lago.') === 'ci / fare / piacere / affermative'
   && T('Gli piace viaggiare.') === 'loro / fare / piacere / affermative' && T('Le dispiace aspettare?') === 'Lei / fare / dispiacere / domande',
   'each sentence sorted by who and what: gli occhi is an article, Lei ti piace is a person, al lago is a place, Gli piace viaggiare is "they"');
ok(T('Il gelato piace a tutti.') === 'nome / una / piacere / affermative' && T('Manco ai miei genitori.') === 'nome / persona / mancare / affermative'
   && T('Anche a me.') === 'mi / una / piacere / a-me' && T('Basta così.') === 'nessuno / una / bastare / affermative'
   && T('A lui piacciono le montagne, a lei piace il mare.') === 'lui+lei / piu+una / piacere / a-me'
   && T('Ti conviene partire domani.') === 'ti / fare / convenire / affermative' && T('Le conviene prendere il treno.') === 'Lei / fare / convenire / affermative',
   '…and a + someone, a reply with no verb, nobody at all, two people in one sentence, conviene');
ok(T('Cosa ti succede?') === 'ti / una / succedere / domande' && T('Capita a tutti.') === 'nome / una / capitare / affermative' && T('Mi rimangono due giorni.') === 'mi / piu / rimanere / affermative'
   && T('Cosa Le occorre?') === 'Lei / una / occorrere / domande' && T('Mi pare di sì.') === 'mi / una / parere / affermative' && T('Spetta a te decidere.') === 'ti / fare / spettare / a-me'
   && T('Le scarpe ti stanno bene.') === 'ti / piu / stare bene / affermative',
   'the newer verbs too: succede, capita, rimangono, occorre, pare, spetta, stanno bene (le scarpe is an article again)');

// ---- The backwards verbs, listed: on the setup, in a round, on every card ----
const rows = [...B.d.querySelectorAll('#noun-map .map-row[data-group="contrario"]')].map(x => `${x.dataset.topic} ${B.ev(`themeByKey('${x.dataset.topic}').nouns.length`)}`);
ok(rows.join() === 'piacere 55,mancare 14,servire-bastare 16,interessare-importare 12,sembrare-parere 10,succedere-toccare 9,andare-stare-bene 9,fare-male 8',
   `the twenty verbs are eight topics on the map, the commonest first (${rows.join(', ')})`);
ok(B.ev("MIPIACE_ITEMS.every(n => MIPIACE_THEMES.filter(t => t.nouns.includes(n.noun)).length === 1)"), 'every sentence in exactly one of them');
B.d.getElementById('rules-btn').click();   // the chart opens from Le regole, by the title (Nov 2026)
const panel = B.d.querySelector('#chart-overlay .phrases-panel[aria-label="Verbs like piacere"]');
ok(panel && panel.querySelectorAll('.mpv-row').length === 20 && /mancare — to missliterally, to be missing to/.test(panel.textContent.replace(/\s+/g, ' ')) && panel.querySelectorAll('.eg-cell').length === 16 && /The thing is the subject/.test(panel.textContent),
   'The rules opens the chart: the twenty verbs, what each means and literally says, the pronouns and the rules');
B.d.getElementById('chart-close').click();
ok(B.d.getElementById('theme-row').hidden && !B.d.getElementById('mp-choose'), 'one way to choose, the map: the old rows of filters are gone (Dec 22 2026)');
const noteOf = it => B.ev(`MIPIACE_ITEMS.find(n => n.it === ${JSON.stringify(it)}).note`).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
ok(/^The backwards verb mancare , to miss — literally, to be missing to Word for word To me lacks the Italy\.$/.test(noteOf("Mi manca l'Italia."))
   && /backwards verb fare male , to hurt/.test(noteOf('Mi fa male la schiena.')) && /backwards verb stare bene , to suit/.test(noteOf('Ti sta bene il rosso.')) && /backwards verb piacere /.test(noteOf('Anche a me.')),
   'after answering, each card names its backwards verb before the word for word');
ok(B.ev("syncedKeys().get('mipiace-stats-v1')") === 'counters', 'its progress syncs like any section\'s (the stores keep their names, so nothing is lost)');

// ---- Natural English in, the word for word after ----
B = one('Mi piace la spiaggia.');
ok(B.d.getElementById('prompt').textContent.trim() === 'I like the beach.' && B.d.getElementById('natural-en').hidden, 'the prompt is the natural English — the flip is yours to do');
let fb = answer(B, 'mi piace la spiaggia');
ok(fb.classList.contains('correct') && /Word for word/.test(fb.textContent) && /To me pleases the beach\./.test(fb.textContent), 'right (capitals and full stop optional), and the word for word shows the structure');
for (const alt of ['A me piace la spiaggia.', 'La spiaggia mi piace.']) {
  const X = one('Mi piace la spiaggia.');
  ok(answer(X, alt).classList.contains('correct'), `also right: ${alt}`);
}
B = one('Le piace la camera?');
ok(B.d.getElementById('prompt').textContent.trim() === 'Do you like the room? (formal)', 'formal you is marked, so there\'s one right answer (Le)');

// ---- Why ----
const cases = [
  ['Mi piacciono le fragole.', 'Mi piace le fragole.', /piacciono, not piace: le fragole are doing the pleasing — they are the subject, so the verb is plural/],
  ['Ti piace guidare?', 'Ti piacciono guidare?', /an activity — is doing the pleasing, and an activity counts as singular/],
  ['Le piace il cioccolato.', 'Gli piace il cioccolato.', /le, not gli: le is to her/],
  ['Ci piaci.', 'Ci piace.', /the subject is tu — you are doing the pleasing — so the verb takes the tu form/],
  ['Mi basta un caffè.', 'Mi bastano un caffè.', /basta, not bastano: un caffè is doing the being enough/],
  ['Le piace la camera?', 'Ti piace la camera?', /le, not ti: le is to you \(formal\)/],
  ['Non mi importa il prezzo.', 'Non mi importano il prezzo.', /importa, not importano: il prezzo is doing the mattering/],
  ['Mi fanno male gli occhi.', 'Mi fa male gli occhi.', /fanno, not fa: gli occhi are doing the hurting/],
];
for (const [right, wrong, re] of cases) {
  const X = one(right);
  const f = answer(X, wrong);
  ok(f.classList.contains('incorrect') && re.test(why(f)), `Why: ${wrong} → ${right}`);
}

// ---- The extra verbs, and the small words ----
B = boot({ 'flipcards-subject': 'mipiace' });
ok(B.ev("sentenceSegments('Mi basta').find(s => s.text === 'basta').ref") === 'extra:bastare' && B.ev("sentenceSegments('Non mi importa').find(s => s.text === 'importa').ref") === 'extra:importare'
   && !B.ev("verbData.some(v => v.it === 'bastare' || v.it === 'importare')"), 'bastare and importare are known to the sentences, without becoming conjugation cards ("I am enough", "I import")');
ok(['succede', 'capita', 'occorre', 'spetta'].every(w => B.ev(`sentenceSegments('Mi ${w}').find(s => s.text === '${w}').ref`) === 'extra:' + { succede: 'succedere', capita: 'capitare', occorre: 'occorrere', spetta: 'spettare' }[w]),
   'succedere, capitare, occorrere and spettare are known to the sentences without cards of their own, like bastare and importare');
ok(['tutti', 'neanche', 'così', 'suoi'].every(w => B.ev(`!!sentenceSegments(${JSON.stringify(w)})[0].ref`)), 'tutti, neanche, così, suoi: small words the deck now knows');

// ---- Other directions, the chart in a round ----
B = deal([key(B, 'Mi manca l\'Italia.')], 'it-en');
ok(B.d.getElementById('prompt').textContent.trim() === B.ev('deck[0].english') && answer(B, "Mi manca l'Italia").classList.contains('correct'), 'Pronouns on In place of the noun: a backwards verb is still asked from the English');
ok(B.ev("readStats('mipiace', 'en-it')['mi-manca-l-italia'].seen") === 1 && B.ev("Object.keys(readStats('mipiace', 'it-en')).length") === 0, '…and counted there');
B = one('Gli piacciono i film vecchi.');
B.d.getElementById('chart-btn').click();
ok(!B.d.getElementById('chart-overlay').hidden && /Verbs like piacere/.test(B.d.getElementById('chart-overlay').textContent), 'in a round, ▦ opens the chart');
ok(B.errors.length === 0, 'no errors along the way');
done();
