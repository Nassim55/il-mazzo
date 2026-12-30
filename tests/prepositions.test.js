// Preposizioni: the old preposizioni game rebuilt inside Il Mazzo — fusion drills and usage
// cards from the deck's own words, a rule for every kind of slip (Why), the fusion table,
// La mappa in six groups with one Practise switch (Nov 30), and sync.
const { boot, ok, done } = require('./harness');
const { w, d, ev, errors, warns } = boot({ 'flipcards-subject': 'prepositions' });
ok(errors.length === 0 && warns.length === 0, 'loads cleanly: every word of every card is in the deck, a small word or a name');
const tabs = [...d.querySelectorAll('#subject-toggle .mode-option, #subject-toggle .family-go')].map(b => (b.querySelector('.section-name') || b.querySelector('.family-name') || b).textContent.trim());
ok(tabs.join('|') === 'Nouns|Adjectives|Present tense|Past participles|Adverbs and conjunctions|Numbers|My, this, some|Pronouns|Prepositions|Expressions|Stories'
   && d.querySelector('#subject-toggle [data-subject="prepositions"]').classList.contains('active'), 'Preposizioni is a section of its own, in Grammatica after Pronomi');
ok(ev('PREP_ITEMS.length') === 380 && ev('PREP_ITEMS.flatMap(cardsForItem).length') === 380 && ev("PREP_ITEMS.filter(n => n.number === 'pl').length") === 79 && ev('PREP_THEMES.length') === 30 && ev('PREP_GROUPS.length') === 6,
   '380 phrases, one card each — 79 of them the plurals of the articolate, items of their own (Dec 2026) — in 30 themes (da + persona and its three rows), six groups');
// Everything the old game drilled, with at least as many cards (it called some of them by English names)
const OLD = { 'di-art': 22, 'a-art': 8, 'da-art': 22, 'in-art': 8, 'su-art': 8, citta: 6, paesi: 6, 'da-persona': 6, luoghi: 8, possesso: 6, origine: 6, momenti: 7, periodi: 8, 'verbi-a': 7, 'verbi-di': 6, 'verbi-inf': 8 };
const size = k => ev(`PREP_ITEMS.filter(n => PREP_THEMES.find(t => t.key === ${JSON.stringify(k)}).nouns.includes(n.noun)).flatMap(cardsForItem).length`);   // cards, a pair counting two; a topic with rows inside counts theirs
ok(Object.entries(OLD).every(([k, n]) => size(k) >= n), `every one of the old game's 16 patterns is here, with at least as many cards (di + articolo ${size('di-art')}, da + articolo ${size('da-art')})`);
ok(ev('PREP_THEMES.every(t => t.nouns.length) && PREP_ITEMS.every(n => n.rule && n.rule.length > 20)'), 'every theme has cards, and every card a rule for when its preposition is wrong');

// ---- The fusion drills are right, from the deck's own articles ----
const bad = ev(`(() => {
  const out = [], join = Object.fromEntries(PREP_TABLE.flatMap(([art, forms]) => forms.map((f, i) => [['di', 'a', 'da', 'in', 'su'][i] + '|' + art, f])));
  const check = (prompt, it, plural, lemma) => {
    const m = /^(di|a|da|in|su) \\+ (il|lo|l'|la|i|gli|le) ?(.+)$/.exec(prompt);
    if (!m) return out.push('prompt: ' + prompt);
    const [, prep, art, word] = m;
    const key = NOUN_ITEMS.some(x => x.noun === word) ? word : (sentencePluralNoun(word, storyIndex()) || '').replace(/^nouns:/, '');
    const item = NOUN_ITEMS.find(x => x.noun === key);   // looked up as a noun: on its own, a word like cucina reads as a verb
    if (!item) return out.push('not a deck noun: ' + word);
    if (lemma && item.noun !== lemma) out.push(prompt + ': not the plural of ' + lemma);
    const sing = item.it.match(/^(il|lo|la|l')/)[1];
    const want = !plural ? sing : item.g === 'f' ? 'le' : (sing === 'lo' || sing === "l'") ? 'gli' : 'i';
    if (art !== want) out.push(prompt + ': the article should be ' + want);
    const fused = join[prep + '|' + art] + (art === "l'" ? '' : ' ') + word;
    if (fused !== it) out.push(prompt + ' → ' + it + ' (should be ' + fused + ')');
    return item.noun;
  };
  const VERB = { 'di-art': ['Parlo', 'Parlo'], 'a-art': ['Vado', 'Vado'], 'da-art': ['Vengo', 'Vengo'], 'in-art': ['È', 'Sono'], 'su-art': ['È', 'Sono'] };
  if (PREP_ITEMS.some(n => n.mech && !n.pair)) out.push('a fusion drill without its pair');
  for (const n of PREP_ITEMS.filter(n => n.mech && n.number === 'sg')) {
    const lemma = check(n.mechPrompt, n.fused, false);
    const pl = PREP_ITEMS.find(x => x.pair === n.noun && x.number === 'pl');
    if (n.pair !== n.noun || !pl) { out.push(n.it + ': no plural'); continue; }
    if (pl.level !== n.level) out.push(pl.it + ': not in the topic of its singular');
    check(pl.mechPrompt, pl.fused, true, lemma);
    const [v1, v2] = VERB[n.level];
    if (n.it !== v1 + ' ' + n.fused + '.') out.push(n.it + ': should be ' + v1 + ' ' + n.fused + '.');
    if (pl.it !== v2 + ' ' + pl.fused + '.') out.push(pl.it + ': should be ' + v2 + ' ' + pl.fused + '.');
  }
  return out;
})()`);
ok(bad.length === 0, `every fusion pair: its deck noun's own article (the plural's from the singular and its gender), joined correctly, after one easy verb per preposition — parlo di, vado a, vengo da, è / sono in, è / sono su (${ev("PREP_ITEMS.filter(n => n.mech && n.number === 'sg').length")} pairs)${bad.length ? ': ' + bad.join('; ') : ''}`);
ok(ev(`PREP_TABLE.every(([art, forms]) => forms.every((f, i) => JSON.stringify(SENT_JOIN[f]) === JSON.stringify([['di', 'a', 'da', 'in', 'su'][i], art])))`), 'the table in the side panel matches the joins Why explains (all 35)');

// ---- Playing them ----
const play = (key, raw, dir = 'en-it') => {
  ev(`direction = ${JSON.stringify(dir)}; selectedNouns = new Set([${JSON.stringify(key)}]); updateReadout();`);
  d.getElementById('start-btn').click();
  const p = d.getElementById('prompt'), r0 = { shown: p.textContent, mech: p.classList.contains('mech') };
  d.getElementById('answer').value = raw;
  d.getElementById('submit').click();
  const fb = d.getElementById('feedback');
  const r = { ...r0, html: fb.innerHTML, text: fb.textContent.replace(/\s+/g, ' '), right: fb.classList.contains('correct'), why: [...fb.querySelectorAll('.sent-why-list li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
              note: ((fb.querySelector('.feedback-note') || {}).textContent || '').replace(/\s+/g, ' ').trim() };
  d.getElementById('change-btn').click();
  ev("direction = 'en-it'");
  return r;
};
let r = play('parlo-del-libro', 'Parlo del libro');
ok(r.right && r.shown === 'I talk about the book.' && /In una parola di \+ il libro → del libro/.test(r.note) && /Word for word I speak of-the book\./.test(r.note),
   'a fusion drill with its verb: I talk about the book → Parlo del libro; after, the pieces (di + il libro → del libro) and word for word (I speak of-the book)');
ok(play('parlo-del-libro', 'Io parlo del libro').right && play('e-sul-tavolo', 'è sul tavolo').right, 'the subject pronoun is optional as ever; È sul tavolo needs none');
ok(ev("PREP_ITEMS.filter(n => n.mech).every(n => !/\\+/.test(n.en))") && new Set(ev('PREP_ITEMS.flatMap(cardsForItem).map(c => c.english.toLowerCase())')).size === ev('PREP_ITEMS.flatMap(cardsForItem).length'),
   'every English prompt is English, and no two cards share one — (m.) and (f.) where the English could be either (to the friend\'s)');
r = play('parlo-del-libro', "Parlo del'libro");
ok(!r.right && /del, not del': no apostrophe here — it stands for a dropped vowel, and only before another vowel/.test(r.why) && play('parlo-dell-amico', 'parlo dell amico').right,
   "an apostrophe Italian doesn't have is wrong (del'libro), with the reason; a missing one is forgiven (dell amico)");
ok(!/\.prompt\.mech\s*\{[^}]*font/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'app.css'), 'utf8')), "fusion drills use the cards' usual face, like every other prompt");
ok(play('parlo-dell-amico', 'parlo dell amico').right && play('parlo-dell-amico', "parlo dell'amico").right && play('parlo-della-citta', 'parlo della citta').right, "apostrophes and accents are forgiven (dell amico, della citta)");
ok(/del = di \+ il: these prepositions join the article into one word/.test(play('parlo-del-libro', 'parlo di il libro').why), 'why: di il libro — they join into one word');
ok(/dello, not del: dello = di \+ lo — studente is masculine and starts with s \+ consonant\./.test(play('parlo-dello-studente', 'parlo del studente').why), 'why: dello, because studente starts with s + consonant');
// Dec 2026: gli's reason is the noun's own start — amici starts with a vowel, not s + consonant or z
r = play('parlo-degli-amici', 'parlo dei amici');
ok(/degli, not dei: degli = di \+ gli — amici is masculine plural and starts with a vowel\./.test(r.why) && !/consonant/.test(r.why), 'why: degli, because amici starts with a vowel (not s + consonant)');
ok(/nell', not nella: nell' = in \+ l' — armadio starts with a vowel/.test(play('e-nell-armadio', 'è nella armadio').why), "why: nell', because armadio starts with a vowel");
ok(/dal, not al: venire da is to come from/.test(play('vengo-dal-medico', 'vengo al medico').why), 'why, the wrong preposition: the verb it goes with (venire da)');
r = play('vado-a-roma', 'vado in Roma');
ok(!r.right && /a, not in: cities take a — a Roma, a Milano \(countries take in: in Italia\)/.test(r.why) && play('vado-a-roma', 'Io vado a Roma').right, 'why: cities take a (and the subject pronoun is optional)');
ok(/in, not a: countries and regions take in/.test(play('vado-in-italia', 'vado a Italia').why), 'why: countries take in');
r = play('aspetto-l-autobus', "aspetto per l'autobus");
ok(/per isn't needed here: no preposition in Italian — aspettare is to wait for/.test(r.why) && /Word for word I wait the bus/.test(r.note), "why: aspetto l'autobus needs no preposition; word for word, I wait the bus");
ok(/Correct\s*Aspetto l'autobus/.test(r.text || '') || !/>Io</.test(r.html || ''), 'the comparison uses the plain version — an optional Io is not shown as missing');
ok(/Missing a: pensare a: to think about/.test(play('penso-a-te', 'penso te').why), 'why: a missing preposition, with the verb\'s own rule');
// Places (Dec 2026): each card's Why names its group — a + the article, plain in, plain a — then the other two
ok(/in, not nella: cucina is a room, and rooms take plain in, no article/.test(play('sono-in-cucina', 'sono nella cucina').why), 'why: in cucina takes no article — rooms take plain in');
r = play('vado-al-cinema', 'Vado in cinema');
ok(!r.right && /al, not in: cinema takes the default for places, a \+ the article — al cinema/.test(r.why) && /Only two kinds drop the article: rooms, shops ending in -ia, areas and a few buildings take plain in .*a short list takes plain a \(a casa, a scuola, a letto, a teatro\)/.test(r.why),
   'why: al cinema, not in — cinema takes the default (a + the article), and the two kinds that drop it');
ok(/al, not a: cinema takes the default for places/.test(play('vado-al-cinema', 'vado a cinema').why), 'why: a cinema, the article dropped — the same line');
r = play('vado-a-scuola', 'vado in scuola');
ok(/a, not in: scuola is on the short list that takes plain a, no article/.test(r.why) && /most other places take a \+ the article/.test(r.why), 'why: a scuola — the short list, then the other two groups');
ok(/in, not al: banca is one of a few buildings that take plain in/.test(play('sono-in-banca', 'sono al banca').why) && /in, not a: centro is an area/.test(play('vado-in-centro', 'vado a centro').why), 'why: in banca (a building), in centro (an area)');
ok(ev("PREP_ITEMS.filter(n => n.level === 'luoghi').every(n => n.ownRule && /^<em>\\w+<\\/em> (takes the default|is)/.test(n.ownRule))"), 'every places card has its own line, naming its group');
// About 20 each (Dec 2026, Nassim): places, getting about, where things are, da + a person
ok(size('luoghi') === 20 && size('mezzi') === 21 && size('posizione') === 20, `places ${size('luoghi')}, getting about ${size('mezzi')}, where things are ${size('posizione')} cards`);
// da + persona in three rows of 15 (Dec 2026, Nassim: too many ideas in one row, then 15 each)
ok(size('da-nome') === 15 && size('da-mestiere') === 15 && size('da-famiglia') === 15 && size('da-persona') === 45 && ev("PREP_ITEMS.some(n => n.level === 'da-persona')") === false,
   `da + persona: ${size('da-nome')} names and pronouns, ${size('da-mestiere')} trades and titles, ${size('da-famiglia')} family and friends — ${size('da-persona')} in all, every card in one of its rows`);
ok(/dal, not al: a shop can go by the person who runs it/.test(play('compro-il-pane-dal-fornaio', 'compro il pane al fornaio').why) && /da, not dalla: mia \+ one family member takes no article/.test(play('mangio-da-mia-madre', 'mangio dalla mia madre').why)
   && /dai, not da: family in the plural keeps its article/.test(play('torno-dai-miei-genitori', 'torno da miei genitori').why) && /da, not dal: with a pronoun, da has nothing to join/.test(play('vado-da-lui', 'vado dal lui').why),
   'why: dal fornaio (the shop by its shopkeeper), da mia madre but dai miei genitori, da lui');
ok(/in, not alla: farmacia is a shop ending in -ia, and those take plain in/.test(play('vado-in-farmacia', 'vado alla farmacia').why) && /a, not al: teatro is on the short list/.test(play('andiamo-a-teatro', 'andiamo al teatro').why),
   'why: in farmacia (a shop in -ia, a group of its own now), a teatro (the short list)');
ok(/a, not in: on horseback is a cavallo: like a piedi/.test(play('vado-a-cavallo', 'vado in cavallo').why) && /con, not in: one particular vehicle takes con \+ the article/.test(play('vado-con-la-macchina-di-marco', 'vado in macchina di Marco').why)
   && play('parto-con-il-treno-delle-otto', 'parto col treno delle otto').right, 'why: a cavallo is like a piedi; con + the article for one particular vehicle (col accepted)');
ok(/sull', not all': getting on is salire su/.test(play('salgo-sull-autobus', "salgo all'autobus").why) && /dal, not del: .*getting off is scendere da/.test(play('scendo-dal-treno', 'scendo del treno').why),
   'why: getting on (salire su) and off (scendere da)');
ok(/a, not in: two prepositions here: cities take a — a Roma; and a vehicle takes plain in/.test(play('andiamo-a-roma-in-treno', 'andiamo in Roma in treno').why) && /in, not a: two prepositions here/.test(play('vado-al-lavoro-in-macchina', 'vado al lavoro a macchina').why),
   'why: a place and a vehicle in one sentence — each preposition its own reason');
ok(/alla, not della: in mezzo takes a, joined to the article/.test(play('il-tavolo-e-in-mezzo-alla-stanza', 'il tavolo è in mezzo della stanza').why) && /della, not alla: a destra takes di/.test(play('la-posta-e-a-destra-della-banca', 'la posta è a destra alla banca').why)
   && play('camminiamo-intorno-al-lago', 'camminiamo intorno al lago').right, 'why: in mezzo takes a, a destra takes di; intorno is its Avverbi card');
ok(/Missing di: before a pronoun, dietro takes di/.test(play('marco-e-dietro-di-me', 'Marco è dietro me').why) && /a, not di: with a pronoun, vicino a keeps its a/.test(play('abito-vicino-a-te', 'abito vicino di te').why),
   'why: dietro di me, but vicino a te');
ok(ev("PREP_ITEMS.filter(n => n.level === 'posizione').every(n => n.ownRule)"), 'every where-things-are card has its own line');
ok(/da, not per: for or since: Italian uses da with the present tense/.test(play('abito-qui-da-tre-anni', 'abito qui per tre anni').why), 'why: da + the present tense for "have lived … for"');
ok(play('abito-negli-stati-uniti', 'abito negli Stati Uniti').right && /a country that takes the article joins it/.test(play('abito-negli-stati-uniti', 'abito in Stati Uniti').why),
   'negli Stati Uniti, with its own rule');
ok(/all', not alle: one o'clock is singular/.test(play('all-una', 'alle una').why), "a card's own lesson comes first: all'una, because one o'clock is singular");
r = play('parlo-del-libro', 'I talk about the book', 'it-en');
ok(r.right && r.shown === 'Parlo del libro.', 'Italian → English: Parlo del libro → I talk about the book');
ok(play('vado-da-marco', "I'm going to Marco's", 'it-en').right && play('vengo-dal-medico', "I'm coming from the doctor's", 'it-en').right, "Italian → English: I'm going to Marco's · at the doctor's");

// ---- Pairs: the singular, then its plural ----
ok(play('parlo-del-libro', 'I talk about the books', 'it-en').right === false && (() => { const B = boot({ 'flipcards-subject': 'prepositions' });
  B.ev("direction = 'it-en'; selectedNouns = new Set(['parlo-del-libro', 'parlo-dei-libri']); updateReadout();"); B.d.getElementById('start-btn').click();
  B.d.getElementById('answer').value = 'I talk about the book'; B.d.getElementById('submit').click(); B.d.getElementById('submit').click();
  const second = B.d.getElementById('prompt').textContent; B.d.getElementById('answer').value = 'I talk about the books'; B.d.getElementById('submit').click();
  return second === 'Parlo dei libri.' && B.d.getElementById('feedback').classList.contains('correct'); })(), 'Italian → English too: Parlo del libro, then Parlo dei libri → I talk about the books');
const pairsOk = () => {
  const cards = ev('deck.map(c => [c.pair || c.noun, c.number || null, c.italian])');
  for (let i = 0; i < cards.length; i++) {
    if (cards[i][1] === 'sg' && !(cards[i + 1] && cards[i + 1][0] === cards[i][0] && cards[i + 1][1] === 'pl')) return false;
    if (cards[i][1] === 'pl' && !(cards[i - 1] && cards[i - 1][0] === cards[i][0] && cards[i - 1][1] === 'sg')) return false;
  }
  return true;
};
ev("selectedNouns = new Set(PREP_ITEMS.filter(n => n.mech).slice(0, 24).map(n => n.noun).concat(['vado-a-roma', 'penso-a-te'])); updateReadout();");
d.getElementById('start-btn').click();
let together = pairsOk();
for (let k = 0; k < 3; k++) { d.getElementById('reshuffle-btn').click(); together = together && pairsOk(); }
ok(together && ev('deck.length') === 26, 'in a round each pair (both its squares in the deck) stays together, singular first — through every reshuffle');
d.getElementById('change-btn').click();
ev("selectedNouns = new Set(['parlo-del-libro', 'parlo-dei-libri', 'vado-al-mercato', 'vado-ai-mercati']); capValue = '3'; updateReadout();");
d.getElementById('start-btn').click();
ok(ev('deck.length') === 4 && pairsOk(), 'a deck cut to an odd size never splits a pair (3 → both pairs)');
d.getElementById('change-btn').click();
ev("capValue = ''; selectedNouns = new Set(); updateReadout();");
const grid = ev('nounData.filter(n => n.mech).map(n => n.display)');
ok(grid.length === 158 && grid.includes('Parlo del libro.') && grid.includes('Parlo dei libri.') && grid.indexOf('Parlo dei libri.') === grid.indexOf('Parlo del libro.') + 1,
   'every plural is an item of its own, right after its singular');
{
  const row = d.querySelector('.map-row[data-topic="di-art"]');
  ok(row.querySelectorAll('.map-cell').length === 34 && [...row.querySelectorAll('.map-cell')].some(c => /^Parlo dei libri\./.test(c.title)), 'La mappa: a square each — di + articolo has 34, Parlo dei libri among them');
}

// ---- Chosen like Possessivi (Nov 30): La mappa, one Practise switch ----
const groups = [...d.querySelectorAll('#noun-map .map-group')].map(g => `${g.dataset.label}: ${d.querySelectorAll(`#noun-map .map-row[data-group="${g.dataset.group}"]`).length}`);
ok(groups.join(' · ') === 'Le articolate: 5 · Dove: 9 · Di chi, di cosa: 5 · Quando: 4 · Con i verbi: 4 · Con, per, tra: 3', `La mappa: the 30 themes as rows under their six group headings (${groups.join(' · ')})`);
const rows = [...d.querySelectorAll('#noun-map .map-row')].map(r => r.dataset.topic);
ok(rows.join() === ev('PREP_THEMES.map(t => t.key).join()') && rows[0] === 'di-art', 'the rows keep their teaching order — the articolate first — whatever you know best');
ok(d.getElementById('theme-row').hidden && d.getElementById('grid-fold').hidden && !d.getElementById('number-toggle') && !d.getElementById('weak-panel') && d.getElementById('map-panel'),
   'no theme chips, no grid of phrases, no Singolare/Plurale toggle, no Da ripassare: the map is the way to choose');
// ---- No Practise switch (Dec 2026, Nassim: fold singular and plural into the same decks) ----
ok(!d.getElementById('mode-toggle') && !/Singolare/.test(d.querySelector('.container').textContent),
   'no Practise switch: no Singolare · Singolare e plurale');
ev("selectedNouns = new Set(['parlo-del-libro', 'parlo-dei-libri', 'vado-al-mercato', 'vado-a-roma']); updateReadout();");
ok(/4 phrases · 4 cards/.test(d.querySelector('.deck-readout').textContent.replace(/\s+/g, ' ')), 'each square is one card: 4 phrases · 4 cards');
d.getElementById('start-btn').click();
ok(ev("deck.length === 4 && deck.findIndex(c => c.noun === 'parlo-dei-libri') === deck.findIndex(c => c.noun === 'parlo-del-libro') + 1 && deck.filter(c => c.number === 'pl').length === 1"),
   '…both of a pair dealt side by side, singular first; a singular without its plural, alone');
d.getElementById('change-btn').click();
{
  const P = boot({ 'flipcards-subject': 'prepositions', 'mazzo-verb-persons-v1': JSON.stringify({ prepositions: ['sg'], possessivi: ['sg'] }) });
  ok(P.ev("PREP_ITEMS.every(n => cardsForItem(n).length === 1)"), 'an old singular-only setting changes nothing: every item is one card');
  P.ev("applySubject('determiners'); showSetup();");
  ok(P.ev("activeNumbers().join()") === 'sg' && P.d.getElementById('mode-toggle'), "My, this, some keeps its own switch, and the setting Possessivi had");
}
ev('selectedNouns = new Set(); deckTopics = []; updateReadout();');
['di-art', 'a-art', 'da-art', 'in-art', 'su-art'].forEach(k => d.querySelector(`.map-row[data-topic="${k}"] .map-add`).click());
ok(ev('selectedNouns.size') === 158 && ev('PREP_ITEMS.filter(n => n.mech).every(n => selectedNouns.has(n.noun))'), "＋ Add on the five articolate rows: all 79 fusion pairs, singular and plural, in your hand");
ev('selectedNouns = new Set(); deckTopics = []; updateReadout();');
d.querySelector('.map-row[data-topic="luoghi"] .map-head').click();   // the places topic's panel opens with the same three groups
{
  const intro = d.getElementById('map-panel').querySelector('.map-intro');
  ok(intro && [...intro.querySelectorAll('.mpv-row')].map(x => x.dataset.place).join(' ') === 'art in a' && /Habit more than logic/.test(intro.textContent),
     'the places topic: its panel opens with the three groups');
}
ev('mapOpen = null; showSetup()');
d.querySelector('.map-row[data-topic="posizione"] .map-head').click();   // where things are: four groups
{
  const intro = d.getElementById('map-panel').querySelector('.map-intro');
  ok(intro && [...intro.querySelectorAll('.mpv-row')].map(x => x.dataset.pos).join(' ') === 'a da di none' && /dietro di me, sopra di noi/.test(intro.textContent),
     'the where-things-are topic: its panel opens with the four groups (a, da, di, nothing) and the pronoun rule');
}
ev('mapOpen = null; showSetup()');
d.querySelector('.map-row[data-topic="mezzi"] .map-head').click();   // getting about: the same pattern as Le regole
{
  const intro = d.getElementById('map-panel').querySelector('.map-intro');
  ok(intro && [...intro.querySelectorAll('.mpv-row')].map(x => x.dataset.way).join(' ') === 'in a con' && /same split as English/.test(intro.textContent),
     'the getting-about topic: its panel opens with in (by), a (on) and con');
  ok(/where English says .by./.test(ev("PREP_ITEMS.find(n => n.it === 'Vado in treno.').rule")) && /as English says .on./.test(ev("PREP_ITEMS.find(n => n.it === 'Vado a piedi.').rule")),
     '… and Why says the same: in treno is English by, a piedi is on');
}
// ---- da + persona, three rows inside it (Dec 2026, Nassim: too many ideas in one row) ----
ev('mapOpen = null; selectedNouns = new Set(); deckTopics = []; showSetup()');
{
  const row = k => d.querySelector(`#noun-map .map-row[data-topic="${k}"]`), subs = ['da-nome', 'da-mestiere', 'da-famiglia'];
  const parent = row('da-persona');
  ok(parent.classList.contains('map-parent') && !parent.querySelector('.map-cell') && /three patterns/.test(parent.querySelector('.map-subs-note').textContent)
     && /· 45/.test(parent.querySelector('.map-en').textContent) && parent.querySelector('.map-add').textContent.trim() === '＋ Add all',
     'La mappa: da + persona names its three patterns in place of squares, and adds all 45');
  ok(subs.every(k => row(k).classList.contains('map-sub') && row(k).dataset.sub === 'da-persona' && row(k).querySelectorAll('.map-cell').length === 15)
     && [...d.querySelectorAll('#noun-map .map-row')].map(r => r.dataset.topic).join() .includes('da-persona,da-nome,da-mestiere,da-famiglia'),
     '… and under it, indented, its three rows of 15 squares: names and pronouns, trades and titles, family and friends');
  parent.querySelector('.map-add').click();
  ok(ev('selectedNouns.size') === 45 && subs.every(k => row(k).querySelector('.map-add').textContent.trim() === '✓ In deck') && row('da-persona').querySelector('.map-add').textContent.trim() === '✓ In deck'
     && [...d.querySelectorAll('#hand-fan .hand-card[data-topic]')].map(c => c.dataset.topic).join() === 'da-persona',
     '＋ Add all: the 45 in your deck, each row ✓ In deck, one card in your hand');
  row('da-mestiere').querySelector('.map-add').click();
  ok(ev('selectedNouns.size') === 30 && row('da-mestiere').querySelector('.map-add').textContent.trim() === '＋ Add' && row('da-nome').querySelector('.map-add').textContent.trim() === '✓ In deck'
     && /30\/45/.test(d.querySelector('#hand-fan .hand-card[data-topic="da-persona"] .hand-n').textContent),
     '… taking one row out leaves the other two: 30/45 on the hand\'s card');
  ev('selectedNouns = new Set(); deckTopics = []; updateReadout();');
  row('da-famiglia').querySelector('.map-add').click();
  ok(ev('selectedNouns.size') === 15 && [...d.querySelectorAll('#hand-fan .hand-card[data-topic]')].map(c => c.dataset.topic).join() === 'da-famiglia' && row('da-persona').querySelector('.map-add').textContent.trim() === '＋ Add all',
     'one row on its own: its 15, a card of its own in your hand');
  ev('selectedNouns = new Set(); deckTopics = []; updateReadout();');
  const intro = k => { ev(`mapOpen = null; showSetup()`); row(k).querySelector('.map-head').click(); return d.getElementById('map-panel').querySelector('.map-intro'); };
  let x = intro('da-persona');
  ok(x && [...x.querySelectorAll('.mpv-row')].map(r => r.dataset.who).join(' ') === 'nome mestiere famiglia' && /say it without da/.test(x.textContent) && d.getElementById('map-panel').querySelectorAll('.map-tile').length === 45,
     'its panel: the three patterns, the test (say it without da), all 45 tiles');
  x = intro('da-nome');
  ok(x && [...x.querySelectorAll('.mpv-row')].map(r => r.dataset.who).join(' ') === 'name pronoun chi' && /dalla signora Ferrari/.test(x.textContent), 'names and pronouns: plain da — and a title brings the article back');
  x = intro('da-mestiere');
  ok(x && [...x.querySelectorAll('.mpv-row')].map(r => r.dataset.who).join(' ') === 'il l title' && /in panetteria/.test(x.textContent), "trades: dal, dall', dalla signora — and the shop itself takes in");
  x = intro('da-famiglia');
  ok(x && [...x.querySelectorAll('.mpv-row')].map(r => r.dataset.who).join(' ') === 'mio art friend' && /da un amico/.test(x.textContent), 'family: da with mio + one, the article back in the plural and with loro, friends keep it');
  ok(ev("italianoPatterns(() => ({ known: () => false, seen: () => false })).find(p => p.label === 'Dove').total") === ev("new Set(PREP_THEMES.filter(t => t.group === 'dove').flatMap(t => t.nouns)).size"),
     "Il mio italiano counts each card of Dove once, rows inside a topic or not");
}
ok(/dalla, not da: a title takes the article, even before a name/.test(play('vado-dalla-signora-ferrari', 'vado da signora Ferrari').why) && play('vado-dalla-signora-ferrari', 'Vado dalla signora Ferrari').right,
   'why: dalla signora Ferrari — a title takes the article');
ok(/dalla, not da: loro always keeps its article/.test(play('dormono-dalla-loro-nonna', 'dormono da loro nonna').why) && /da, not dal: mio \+ one family member takes no article/.test(play('vado-da-mio-fratello', 'vado dal mio fratello').why),
   'why: dalla loro nonna, but da mio fratello');
ok(/dal, not da: only family drops the article after mio — a friend isn't family/.test(play('mangio-dal-mio-amico', 'mangio da mio amico').why) && /da, not dal: un and una never join a preposition/.test(play('vado-da-un-amico', 'vado dal un amico').why),
   "why: dal mio amico (a friend isn't family), da un amico (un never joins)");
ok(/da, not dal: da chi\? asks whose place/.test(play('da-chi-vai', 'dal chi vai').why) && /dall', not dal: before a vowel the article is l', for a woman too/.test(play('sono-dall-estetista', 'sono dal estetista').why)
   && /da, not a: da \+ a name or a pronoun means to or at their place/.test(play('la-festa-e-da-giovanni', 'la festa è a Giovanni').why),
   "why: da chi?, dall'estetista, and a name's row rule");

ev('mapOpen = null; showSetup()');
d.getElementById('rules-btn').click();   // the chart opens from Le regole, by the title (Nov 2026)
const cells = [...d.querySelectorAll('#chart-overlay .prep-panel .eg-cell')].map(c => c.textContent.trim());
ok(cells.length === 35 && cells.includes('dello') && cells.includes("nell'") && cells.includes('sugli') && /Stay apart/.test(d.querySelector('#chart-overlay .prep-panel').textContent), 'Le regole: the 35 joined forms, and what stays apart (con, per, tra)');
{
  const rows = [...d.querySelectorAll('#chart-overlay .prep-meanings .mpv-row')];
  const hook = p => (rows.find(r => r.dataset.prep === p)?.querySelector('.mpv-lit')?.textContent || '');
  ok(rows.map(r => r.dataset.prep).join(' ') === 'di da a in su', 'What they mean: di, da, a, in, su — di and da side by side');
  ok(rows.map(r => r.querySelector('.mpv-en').textContent).join('|') === 'of|from|to, at|in|on', '… each with its meaning');
  ok(/Lady Di/.test(hook('di')) && /da Vinci/.test(hook('da')) && /@/.test(hook('a')) && hook('in') === '' && /sumo/.test(hook('su')),
     '… and its hook (none for in)');
  const places = d.querySelector('#chart-overlay .prep-places');
  ok(places && /Places: a, in or al\?/.test(places.textContent) && [...places.querySelectorAll('.mpv-row')].map(x => x.dataset.place).join(' ') === 'art in a'
     && /al cinema/.test(places.textContent) && /in farmacia/.test(places.textContent) && /a teatro/.test(places.textContent) && /nella banca di mio padre/.test(places.textContent),
     'Le regole: places — a + the article (the default), plain in, plain a — and the article back for a particular one');
  const person = d.querySelector('#chart-overlay .prep-person');
  ok(person && /At someone's place: da or dal\?/.test(person.querySelector('.en-label').textContent) && [...person.querySelectorAll('.mpv-row')].map(x => x.dataset.who).join(' ') === 'nome mestiere famiglia'
     && person.previousElementSibling.classList.contains('prep-places') && person.nextElementSibling.classList.contains('prep-transport'),
     "Le regole: at someone's place — da, dal, or it depends — between places and getting about, as on the map");
}
d.getElementById('chart-close').click();

// ---- Synced, and a round ends properly ----
ev(`(() => { const s = loadSrs('prepositions', 'en-it'); s['parlo-del-libro'] = { b: 1, d: today(), l: today() - 1, h: '000' }; saveSrs('prepositions', 'en-it', s); writeStats('prepositions', 'en-it', { ...readStats('prepositions', 'en-it'), 'parlo-del-libro': { seen: 3, wrong: 3 } }); })()`);
ok(ev("sectionFigures('prepositions').missed.some(c => c.key === 'parlo-del-libro')") && !ev("mostMissed().some(c => c.s === 'prepositions')"),
   'your palest and most missed are single words: a phrase you keep missing stays here');
d.getElementById('change-btn').click();
ok(ev("syncedKeys().has('preposizioni-stats-v1') && syncedKeys().has('preposizioni-stats-v1:srs') && storageKeys().includes('preposizioni-stats-v1')"), 'and their progress syncs and is backed up');
const errs = [];
w.addEventListener('error', e => errs.push(e.message));
ev("selectedNouns = new Set(['parlo-del-libro', 'vado-a-roma', 'penso-a-te']); updateReadout();");
d.getElementById('start-btn').click();
for (let k = 0, n = ev('deck.length'); k < n; k++) { d.getElementById('answer').value = k === 0 ? 'sbagliato' : ev('deck[index].italian'); d.getElementById('submit').click(); if (k === 0) d.getElementById('answer').value = ev('deck[index].italian'); d.getElementById('submit').click(); }
ok(!!d.querySelector('.complete') && errs.length === 0 && d.querySelectorAll('.missed-item').length === 1, 'a round with a miss ends on its summary');

// ---- Every slip of these kinds explained, none broken ----
const sweep = ev(`(() => {
  let tried = 0, shown = 0, bad = 0; const PREPS = ['di', 'a', 'da', 'in', 'su', 'con', 'per', 'tra'];
  for (const card of PREP_ITEMS.flatMap(cardsForItem)) {
    const words = sentenceWords(card.italian), norm = words.map(sentenceNorm);
    words.forEach((wd, j) => {
      const base = sentPrepOf(norm[j]);
      if (!base) return;
      const reps = [null, ...PREPS.filter(x => x !== base)];
      if (own(SENT_JOIN, norm[j])) for (const [f, [pp]] of Object.entries(SENT_JOIN)) if (pp === base && f !== norm[j]) reps.push(f);
      for (const rep of reps) {
        const g = [...words]; if (rep === null) g.splice(j, 1); else g[j] = rep;
        const raw = g.join(' ').replace(/' /g, "'");
        if (card.accepted.some(a => sentenceNorm(a.replace(/[.?!]/g, '')) === sentenceNorm(raw))) continue;
        tried++;
        const html = sentenceDiffHTML(raw, card);
        if (/sent-why/.test(html)) shown++;
        if (/undefined|NaN|\\[object/.test(html)) bad++;
      }
    });
  }
  return { tried, shown, bad };
})()`);
ok(sweep.tried > 1500 && sweep.shown === sweep.tried && sweep.bad === 0, `every preposition swapped for another, dropped, or joined to the wrong article: each explained, none broken (${sweep.shown}/${sweep.tried})`);
ok(ev("sentenceSegments('le spiagge').find(s => s.text === 'spiagge').ref") === 'nouns:spiaggia' && ev("sentenceSegments('le valigie').find(s => s.text === 'valigie').ref") === 'nouns:valigia',
   'plurals that drop the i are known: spiaggia → spiagge (and valigia → valigie keeps it)');
done();
