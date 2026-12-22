// Questo e quello (Dec 2026): this, that, all, every, some, none — built like Possessivi. Phrases, English in,
// Italian out; the ones that agree in pairs, singular then plural; a chart; a note after each answer saying what
// the word takes its shape from; and Why for each kind of slip: quello like the article, nessun like un, the
// noun's form, a singular noun after ogni and qualche, non kept before niente and nessuno, tutto's article.
// With it, chi, che cosa and quale join Avverbi's question words, and Pronomi gains the strong forms (con me).
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'determinanti' });
const { d, ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly — every word of every accepted answer in the deck, no phrase or English prompt twice, a note for every topic');
const tabs = [...d.querySelectorAll('#subject-toggle .mode-option, #subject-toggle .family-go')].map(b => (b.querySelector('.section-name') || b.querySelector('.family-name') || b).textContent.trim());
ok(tabs.length === 11 && tabs[6] === 'My, this, some' && tabs[7] === 'Pronouns' && d.getElementById('app-title').textContent === 'My, this, some'
   && ev("familyOf('determiners').key") === 'grammatica' && B.w.location.hash === '#/mio-questo-alcuni', 'in My, this, some (with Possessivi, Dec 22 2026), at #/mio-questo-alcuni');
ok(ev('DET_ITEMS.length') === 69 && ev('DET_ITEMS.filter(n => n.pl).length') === 14 && ev('DET_ITEMS.flatMap(cardsForItem).length') === 83,
   '69 phrases — 14 of them singular/plural pairs — 83 cards');
const groups = [...d.querySelectorAll('#noun-map .map-group')].map(g => `${g.dataset.label}: ${d.querySelectorAll(`#noun-map .map-row[data-group="${g.dataset.group}"]`).length}`);
ok(groups.join(' · ') === 'Di chi?: 7 · Casi speciali: 4 · Questo e quello: 2 · Quanti: 6 · Da soli: 6', `La mappa: questo and quello, the words of quantity, the ones that stand alone (${groups.join(' · ')})`);
const rows = [...d.querySelectorAll('#noun-map .map-row')].map(r => r.dataset.topic);
ok(rows.slice(11).join() === 'questo,quello,tutto,ogni,qualche,alcuni,nessun,molti,qualcosa,qualcuno,niente,nessuno,ognuno,tutti', 'the rows keep their teaching order');
ok([...d.querySelectorAll('#mode-toggle .mode-option')].map(b => b.textContent).join() === 'Singular and plural,Singular' && d.querySelector('#mode-toggle .mode-option.active').dataset.mode === 'both',
   'one Practise switch: Singular and plural · Singular — both, to start with');
d.querySelector('#mode-toggle [data-mode="sg"]').click();
ok(JSON.stringify(JSON.parse(B.w.localStorage.getItem('mazzo-verb-persons-v1')).determiners) === '["sg"]' && ev('DET_ITEMS.flatMap(cardsForItem).length') === 69,
   'Singular only: one card a phrase, kept for this section');
d.querySelector('#mode-toggle [data-mode="both"]').click();

// ---- The chart ----
d.getElementById('rules-btn').click();
const chart = d.querySelector('#chart-overlay .det-panel');
const cells = [...chart.querySelectorAll('.eg-det .eg-cell')].map(c => c.textContent.trim());
const arts = [...chart.querySelectorAll('.eg-det-art .eg-class, .eg-det-art .eg-cell')].map(c => c.textContent.trim());
ok(cells.length === 20 && cells.slice(0, 4).join() === 'questo,questa,questi,queste' && cells.slice(4, 8).join() === 'tutto il,tutta la,tutti i,tutte le'
   && arts.join() === "il,lo,l',la,quel,quello,quell',quella,i,gli,gli,le,quei,quegli,quegli,quelle"
   && ['Quello is like the article', 'Nessun is like un', 'Ogni and qualche never change', 'Non… niente', 'Tutti, tutto'].every(h => chart.textContent.includes(h)),
   'Le regole: the forms, quello beside the article, and the rules');
ok(ev('CHART_TITLES.determinanti') === 'This and that', 'and in a round, ▦ This and that opens it');
d.getElementById('chart-close').click();

// ---- A pair: the singular, then its plural ----
B = boot({ 'flipcards-subject': 'determinanti' });
B.ev("selectedNouns = new Set([DET_ITEMS.find(n => n.it === 'quello zaino').noun]); updateReadout();");
B.d.getElementById('start-btn').click();
ok(B.ev('deck.map(c => c.italian).join(" | ")') === 'quello zaino | quegli zaini', 'a pair is dealt together: quello zaino, then quegli zaini');
const answer = s => { B.d.getElementById('answer').value = s; B.d.getElementById('submit').click(); };
const fb = () => B.d.getElementById('feedback').textContent.replace(/\s+/g, ' ');
answer('quello zaino');
ok(/Like the article lo zaino → quello zaino/.test(fb()), 'after answering: quello takes the article\'s shape');
B.d.getElementById('submit').click();
answer('quegli zaini');
ok(/Like the article gli zaini → quegli zaini/.test(fb()), '…in the plural too');

// ---- The notes ----
const note = it => B.ev(`(() => { const n = DET_ITEMS.find(n => n.it === ${JSON.stringify(it)}); return n.note; })()`).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
ok(/^Like the article l'albero → quell'albero/.test(note("quell'albero")) && /^Like un uno studente → nessuno studente/.test(note("Non c'è nessuno studente."))
   && /^Agreement molta agrees with gente , feminine singular/.test(note('molta gente')) && /^With the article tutti i miei amici , and tutti agrees with amici/.test(note('tutti i miei amici'))
   && /^Qualche means a few/.test(note('qualche giorno')) && /^On its own it's always quello/.test(note('Voglio quello.')),
   'each note says what the word takes its shape from — the article, un, the noun — then the rule');

// ---- Checking, and Why ----
const why = (it, typed) => {
  B.w.__c = B.ev(`(() => { const n = DET_ITEMS.find(n => n.it === ${JSON.stringify(it)} || (n.pl && n.pl.it === ${JSON.stringify(it)})); subject = 'determinanti'; return cardsForItem(n).find(c => c.italian === ${JSON.stringify(it)}); })()`);
  if (B.ev(`checkCard(${JSON.stringify(typed)}, window.__c, false).correct`)) return 'accepted';
  return B.ev(`sentenceWhy(${JSON.stringify(typed)}, window.__c)`).map(s => s.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/\s+/g, ' ')).join(' / ');
};
ok(['tutti i giorni', 'Ogni giorno.'].every(t => why('ogni giorno', t) === 'accepted') && why('qualche giorno', 'alcuni giorni') === 'accepted' && why('Non voglio niente.', 'Non voglio nulla.') === 'accepted'
   && why("quest'anno", 'questo anno') === 'accepted' && why('Voglio quello.', 'Voglio quello lì.') === 'accepted' && why('Tutti lo sanno.', 'Lo sanno tutti.') === 'accepted'
   && why('Vuoi qualcosa?', 'Tu vuoi qualcosa?') === 'accepted',
   'accepted: tutti i giorni for ogni giorno, alcuni for qualche, nulla for niente, questo anno, quello lì, lo sanno tutti, the subject pronoun');
ok(why('quello zaino', 'quel zaino') === 'quello, not quel: before a noun quello changes like the article — lo zaino, so quello zaino.'
   && why('quegli alberi', 'quei alberi') === 'quegli, not quei: before a noun quello changes like the article — gli alberi, so quegli alberi.'
   && why("quell'albero", 'quello albero') === "quell', not quello: before a noun quello changes like the article — l'albero, so quell'albero.",
   'quel for quello zaino, quei for quegli alberi, quello for quell\'albero: quello changes like the article');
ok(why("Non c'è nessuno studente.", "Non c'è nessun studente.") === 'nessuno, not nessun: before a noun nessuno changes like un — uno studente, so nessuno studente.',
   'nessun studente: nessuno changes like un');
ok(why('Voglio quello.', 'Voglio quel.') === "quello, not quel: on its own it's quello · quella · quelli · quelle — quel only goes before a noun.", 'voglio quel: on its own, quello');
ok(why('questa casa', 'questo casa') === 'questa, not questo: it agrees with questa casa, feminine singular — questo · questa · questi · queste.'
   && /^questa, not questo: it agrees with mia sorella, what it points to, feminine singular/.test(why('Questa è mia sorella.', 'Questo è mia sorella.'))
   && why('molta gente', 'molto gente') === 'molta, not molto: it agrees with molta gente, feminine singular — molto · molta · molti · molte.',
   'the form: questa casa, questa for my sister, molta gente');
ok(why('ogni giorno', 'ogni giorni') === 'giorno, not giorni: after ogni the noun stays singular.' && why('qualche amico', 'qualche amici') === 'amico, not amici: after qualche the noun stays singular, though it means a few.',
   'ogni giorni, qualche amici: the noun stays singular');
ok(why('Non vedo niente.', 'Vedo niente.') === "Don't drop non: with niente after the verb, Italian keeps non as well — non vedo niente."
   && /^Don't drop non: with nessuno after the verb/.test(why('Non conosco nessuno.', 'Conosco nessuno.')),
   'vedo niente, conosco nessuno: non stays');
ok(why('tutto il giorno', 'tutto giorno') === "Don't drop the article: tutto il giorno — tutto takes the article after it.", 'tutto giorno: tutto takes the article');
ok(why('Tutti lo sanno.', 'Tutto lo sanno.') === 'tutti, not tutto: on its own tutti is everyone, with a plural verb, and tutto is everything.', 'tutto lo sanno: tutti is everyone');
ok(why('quel libro', 'questo libro') === 'quel, not questo: quel is that; questo is this.', 'questo for that: the other word');
B.w.__c = { accepted: ['È molto bella.'], english: "It's very beautiful.", sentPerson: 'cosa' };
ok(/^molto, not molta: before an adjective molto never changes\.$/.test(B.ev('sentenceWhy("È molta bella.", window.__c)').map(s => s.replace(/<[^>]+>/g, '')).join(' / ')),
   'molto before an adjective never changes — an adverb, not a word that agrees');
ok(B.ev("sentenceSegments('qualche domanda').map(s => s.ref).filter(Boolean).join()") === 'fn:qualche,nouns:domanda', 'qualche domanda reads domanda as the noun, not (I) ask');

// ---- Stores, Il mio italiano ----
ok(['determinanti-stats-v1', 'determinanti-stats-v1:srs', 'determinanti-stats-v1:hist', 'determinanti-stats-iten-v1', 'determinanti-stats-listen-v1', 'determinanti-assoc-v1'].every(k => B.ev(`storageKeys().includes(${JSON.stringify(k)})`))
   && B.ev("syncedKeys().get('determinanti-stats-v1')") === 'counters' && B.ev("syncedKeys().get('determinanti-assoc-v1')") === 'assoc',
   'its progress is backed up and syncs');
ok(B.ev("italianoPatterns(italianoReader()).filter(p => p.group === 'My, this, some').length") === 25, 'each topic is a grammar pattern in Il mio italiano, with the possessives\'');

// ---- Avverbi: chi, che cosa, quale ----
const avv = (k, guess, itToEn = false) => B.ev(`checkPhraseAnswer(${JSON.stringify(guess)}, cardsForItem(AVV_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0], ${itToEn}).correct`);
B.ev("subject = 'avverbi'");
ok(['chi', 'che-cosa', 'quale'].every(k => B.ev(`AVV_THEMES.find(t => t.key === 'domande').nouns.includes(${JSON.stringify(k)})`))
   && avv('chi', 'chi') && avv('che-cosa', 'cosa') && avv('che-cosa', 'che') && avv('quale', 'quali') && avv('quale', 'which one', true) && !avv('chi', 'che'),
   'chi, che cosa and quale join the question words: cosa and che are right for what, quali for which');
ok(B.ev("ORIGINS.d.get('quale').word") === 'qualis' && B.ev("ORIGINS.d.get('chi').word") === 'qui' && B.ev("AVV_ORDER.indexOf('chi') < AVV_ORDER.indexOf('quale')"), 'each has its origin, and its place by frequency');

// ---- Pronomi: the strong forms ----
B = boot({ 'flipcards-subject': 'pronomi' });
const pron = (it, typed) => B.ev(`(() => { const n = PRON_ITEMS.find(n => n.it === ${JSON.stringify(it)}); return checkCard(${JSON.stringify(typed)}, cardsForItem(n)[0], false).correct; })()`);
ok(B.ev("PRON_THEMES.find(t => t.key === 'con-me').nouns.length") === 8 && B.ev("PRON_THEMES.find(t => t.key === 'con-me').group") === 'tonici'
   && pron('Partiamo senza di loro.', 'Partiamo senza loro.') && pron('Vado con lui.', 'Vado con lui') && !pron('Vado con lui.', 'Lo vado con.'),
   'Pronomi: con me, per lui — eight cards after a preposition; senza loro is right as well as senza di loro');

ok(B.errors.length === 0, 'no errors along the way');
done();
