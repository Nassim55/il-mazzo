// Where a word comes from (Dec 2026, chosen on the canvas "Il Mazzo — where the word comes from"): on the
// card's back, the rule above the note carries one or two origin marks (where the word began → the language
// that brought it to Italian; Latin is never a route) and a label; a word that goes back to Latin also lists
// a few English relatives from the same Latin, each tagged direct or via French / Italian….
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev, warns, errors } = B;
const data = (kind, key) => ev(`JSON.stringify(ORIGINS.${kind}.get(${JSON.stringify(key)}) || null)`);
const get = (kind, key) => JSON.parse(data(kind, key));

ok(!warns.some(w => /\[origins\]/.test(w)), 'the origin data passes its start-up check');

// ---- the data ----
const codes = JSON.parse(ev('JSON.stringify(Object.keys(ORIGIN_NAMES))'));
ok(codes.length === 17 && codes.every(c => ev(`typeof ORIGIN_ICONS[${JSON.stringify(c)}]`) === 'string'), 'seventeen marks, each with its drawing');
ok(codes.every(c => !/<script|on\w+=/i.test(ev(`ORIGIN_ICONS[${JSON.stringify(c)}]`))), 'the drawings are plain SVG: no scripts, no handlers');
const counts = JSON.parse(ev("JSON.stringify(Object.fromEntries(Object.entries(ORIGINS).map(([k, m]) => [k, m.size])))"));
ok(counts.n > 1200 && counts.v > 200 && counts.a > 250 && counts.d > 200, `most words have their origin (nouns ${counts.n}, verbs ${counts.v}, adjectives ${counts.a}, small words ${counts.d})`);
const all = JSON.parse(ev("JSON.stringify(Object.values(ORIGINS).flatMap(m => [...m.values()]))"));
ok(all.every(o => o.marks.length >= 1 && o.marks.length <= 2), 'every word has one or two marks');
ok(all.every(o => o.marks[1] !== 'latin'), 'Latin is never the route');
ok(all.every(o => o.en.length <= 3), 'never more than three English relatives');
ok(all.filter(o => o.en.length).every(o => o.marks.length), 'English relatives only with an origin');

const fin = get('n', 'finestra');
ok(fin && fin.marks.join() === 'latin' && fin.en.some(([w, r]) => w === 'fenestration' && r === ''), 'finestra: Latin, and fenestration straight from Latin');
const ar = get('n', 'arancia');
ok(ar && ar.marks.join() === 'persian,arabic', "l'arancia: Persian → Arabic");
const ci = get('n', 'cioccolato');
// Dec 11 2026 (Nassim): the card's own English goes on the chips, first, whenever it descends from the same word
ok(ci && ci.marks.join() === 'americas,spanish' && ci.en[0]?.[0] === 'chocolate', 'il cioccolato: the Americas → Spanish, and chocolate first among the relatives');
ok(get('v', 'studiare')?.en[0]?.[0] === 'study' && get('v', 'preparare')?.en[0]?.[0] === 'prepare', 'the translation leads the chips (study, prepare)');
ok(get('v', 'rubare')?.en.some(([w]) => w === 'rob') && get('v', 'salutare')?.en.some(([w]) => w === 'salute') && get('v', 'temere')?.en.some(([w]) => w === 'intimidate'), 'true relatives filled in (rob, salute, intimidate)');
ok(!get('v', 'temere')?.en.some(([w]) => w === 'tremor'), 'but no look-alikes (tremor is tremere\'s)');
ok(get('n', 'bar')?.marks.join() === 'english', 'il bar: English');
ok(get('n', 'pizza')?.marks.join() === 'unknown', 'la pizza: nobody knows');
ok(get('n', 'cravatta')?.marks[0] === 'named', 'la cravatta: named after');
ok(get('n', 'computer')?.marks.join() === 'roundtrip', 'il computer: a round trip');
ok(get('n', 'teiera')?.marks[0] === 'chinese', 'la teiera: Chinese');

// every noun (Dec 2026, Nassim: none left out): a note and an origin line. Since Dec 2026 (Nassim: drop the repeat) the
// note no longer names the relatives and the word it began as: the origin line shows them right above it
const nouns = JSON.parse(ev("JSON.stringify(NOUN_ITEMS.map(n => ({ k: String(n.noun), note: n.note || '', o: ORIGINS.n.get(String(n.noun)) || null })))"));
ok(nouns.every(n => n.note), 'every noun has a note');
const noLine = nouns.filter(n => !n.o || !n.o.marks.length).map(n => n.k);
ok(noLine.length === 0, `every noun has an origin line${noLine.length ? ': missing ' + noLine.slice(0, 10).join(', ') : ''}`);
const quoted = nouns.filter(n => n.o && n.o.en.some(([w]) => n.note.includes(`'${w}'`))).map(n => n.k);
ok(quoted.length === 0, `no note lists the English relatives again${quoted.length ? ': ' + quoted.slice(0, 10).join(', ') : ''}`);
const words = nouns.filter(n => n.o && n.o.word);
ok(words.length > 1000, `most nouns show the word they began as (${words.length})`);
ok(get('n', 'quadro')?.word === 'quadrus', 'il quadro began as Latin quadrus');
ok(get('n', 'cestino')?.marks[0] === 'greek' && get('n', 'cestino')?.word === 'kistē', 'il cestino: the word under the first mark, Greek kistē (not Latin cista)');
ok(!get('n', 'giardino')?.word, 'il giardino: no Frankish word on record, so none shown');

// the verbs, adjectives and small words too (Dec 11 2026, Nassim: condividere had none): every word a line, every word a note
const rest = JSON.parse(ev(`JSON.stringify(['v', 'a', 'd'].flatMap(kind => ORIGIN_SECTIONS[kind].flatMap(s => SUBJECTS[s].items.map(n =>
  ({ k: kind + '|' + n.noun, note: n.note || '', o: ORIGINS[kind].get(String(n.noun)) || null })))))`));
const restNoLine = rest.filter(n => !n.o || !n.o.marks.length).map(n => n.k);
ok(rest.length > 750 && restNoLine.length === 0, `every verb, adjective and small word has an origin line${restNoLine.length ? ': missing ' + restNoLine.slice(0, 10).join(', ') : ''}`);
ok(rest.every(n => n.note), 'and a note');
ok(get('v', 'condividere')?.word === 'dividere', 'condividere: con + dividere');

// the verbs, adjectives and small words too (Dec 2026): the word each began as
const others = JSON.parse(ev(`JSON.stringify(['v', 'a', 'd'].flatMap(kind => [...ORIGINS[kind]].filter(([, o]) => o.word).map(([key, o]) => {
  const item = ORIGIN_SECTIONS[kind].map(s => SUBJECTS[s].items.find(n => String(n.noun) === key)).find(Boolean);
  return { kind, key, word: o.word, note: (item && item.note) || '' };
})))`));
const byKind = k => others.filter(o => o.kind === k).length;
ok(byKind('v') > 150 && byKind('a') > 200 && byKind('d') > 150, `verbs, adjectives and small words show theirs too (${byKind('v')}, ${byKind('a')}, ${byKind('d')})`);
ok(get('v', 'lavorare')?.word === 'laborare' && get('a', 'grande')?.word === 'grandis' && get('d', 'sempre')?.word === 'semper', 'lavorare ← laborare, grande ← grandis, sempre ← semper');

// ---- on the card ----
ev("selectedNouns = new Set(['finestra']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'la finestra'; d.getElementById('submit').click();
const origin = () => d.querySelector('.card .feedback .origin');
ok(origin() && origin().querySelectorAll('.origin-seal svg').length === 1 && origin().querySelector('.origin-lbl').textContent === 'Latin', 'a typed answer: the mark and its label sit on the rule');
const chips = [...d.querySelectorAll('.card .origin-en .origin-chip')];
ok(chips.length && chips.some(c => /fenestration/.test(c.textContent) && c.querySelector('.origin-tag.direct')), 'the English relatives follow, each tagged');
ok(d.querySelector('.feedback-note').classList.contains('after-origin'), 'the note sits under the marks, its own rule dropped');
const pos = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & B.w.Node.DOCUMENT_POSITION_FOLLOWING));
ok(pos(origin(), d.querySelector('.feedback-note')), 'the marks come before the note');
ok(d.querySelector('.fb-answer')?.textContent === 'la finestra', 'the answer is still the big word on the back (the seals add nothing to it)');
const srcWord = () => origin()?.querySelector('.origin-src .origin-word');
ok(srcWord()?.textContent === 'fenestra' && pos(origin().querySelector('.origin-lbl'), srcWord()), 'under the seal: the language, then the word it began as');

// the word under the seal, in the full journey and the short band; none where the note names none
const backOf = key => { ev(`showSetup(); selectedNouns = new Set([${JSON.stringify(key)}]); updateReadout();`); d.getElementById('start-btn').click(); d.getElementById('skip-btn').click(); return origin(); };
ok(backOf('quadro')?.querySelector('.origin-src .origin-word')?.textContent === 'quadrus', 'il quadro: Latin, quadrus');
const shortBand = backOf('bacio');
ok(shortBand?.classList.contains('compact') && shortBand.querySelector('.origin-word')?.textContent === 'basium', 'il bacio, no English relatives: the short band ends with basium');
ok(backOf('giardino') && !origin().querySelector('.origin-word'), 'il giardino: just the language');

// two marks, with the arrow between them
ev("showSetup(); selectedNouns = new Set(['arancia']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'wrong'; d.getElementById('submit').click();
ok(origin()?.querySelectorAll('.origin-seal').length === 2 && origin().querySelector('.origin-via')?.textContent === '→', 'a wrong answer too: two marks, source → route');
ok(/via Arabic/i.test(origin().textContent), 'the journey names the route (on the Italian road, now that arancia has English relatives)');

// two marks and the route's word too (Dec 2026, design 2): each word under its own seal, the label under both
ok(get('n', 'sentiero')?.routeWord === 'sentier' && get('a', 'orgoglioso')?.routeWord === 'orgueil', 'the line\'s seventh field is the word the route\'s language had');
const withRoute = all.filter(o => o.routeWord);
ok(withRoute.length >= 12 && withRoute.every(o => o.marks.length === 2 && !o.en.length), 'every route word sits on a line of two marks with no English relatives');
const pair = backOf('sentiero');
const pairWords = [...(pair?.querySelectorAll('.origin-pair > .origin-word') || [])];
ok(pair?.classList.contains('pair') && pair.querySelectorAll('.origin-pair > .origin-seal').length === 2 && pair.querySelector('.origin-pair > .origin-via')?.textContent === '→',
  'il sentiero: both seals in a row, the arrow between');
ok(pairWords.map(w => w.textContent).join(' / ') === 'semita / sentier' && pairWords[1].classList.contains('is-route'), 'semita under the Latin seal, sentier under the French');
ok(pair?.lastElementChild?.classList.contains('origin-lbl') && pair.lastElementChild.textContent === 'Latin · via French', 'the label comes last, under both');
const onlyRoute = backOf('bugia');
ok(onlyRoute?.classList.contains('pair') && onlyRoute.querySelectorAll('.origin-pair > .origin-word').length === 1 && onlyRoute.querySelector('.origin-word.is-route')?.textContent === 'bauzia',
  'la bugia: no word for the Frankish, bauzia under the Provençal seal');
ev("ORIGINS.n.get('sentiero').routeWord = ''");
const plain = backOf('sentiero');
ok(plain?.classList.contains('compact') && !plain.classList.contains('pair') && plain.lastElementChild?.textContent === 'semita', 'without a route word, the short band is as before');
ev("ORIGINS.n.get('sentiero').routeWord = 'sentier'");


// a verb in Presente, an adjective, a small word
const firstWith = (s, kind) => ev(`(SUBJECTS.${s}.items.find(n => ORIGINS.${kind}.has(String(n.noun))) || {}).noun`);
const verb = firstWith('presente', 'v');
ev(`showSetup(); applySubject('presente'); clearHand(); selectedNouns = new Set([${JSON.stringify(verb)}]); updateReadout();`);
d.getElementById('start-btn').click();
d.getElementById('skip-btn').click();
ok(origin()?.querySelector('.origin-seal'), `Presente: ${verb} shows its marks`);
ok(!get('v', verb)?.word || origin().querySelector('.origin-word')?.textContent === get('v', verb).word, `and the word it began as (${get('v', verb)?.word || 'none'})`);
const adj = firstWith('adjectives', 'a');
ev(`showSetup(); applySubject('adjectives'); clearHand(); selectedNouns = new Set([${JSON.stringify(adj)}]); updateReadout();`);
d.getElementById('start-btn').click();
d.getElementById('skip-btn').click();
ok(origin()?.querySelector('.origin-seal'), `Aggettivi: ${adj} shows its marks`);
const avv = firstWith('avverbi', 'd');
ev(`showSetup(); applySubject('avverbi'); clearHand(); selectedNouns = new Set([${JSON.stringify(avv)}]); updateReadout();`);
d.getElementById('start-btn').click();
d.getElementById('skip-btn').click();
ok(origin()?.querySelector('.origin-seal'), `Avverbi: ${avv} shows its marks`);

// a phrase has none, and its note keeps its own rule
ev("showSetup(); applySubject('phrases'); clearHand(); selectedNouns = new Set([SUBJECTS.phrases.items[0].noun]); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('skip-btn').click();
ok(!origin() && d.querySelector('.feedback-note') && !d.querySelector('.feedback-note.after-origin'), 'a phrase card: no marks, the note as before');

ok(errors.length === 0, 'no runtime errors');
done();
