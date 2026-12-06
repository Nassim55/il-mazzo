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
ok(ci && ci.marks.join() === 'americas,spanish' && ci.en.length === 0, 'il cioccolato: the Americas → Spanish, and no English line (not from Latin)');
ok(get('n', 'bar')?.marks.join() === 'english', 'il bar: English');
ok(get('n', 'pizza')?.marks.join() === 'unknown', 'la pizza: nobody knows');
ok(get('n', 'cravatta')?.marks[0] === 'named', 'la cravatta: named after');
ok(get('n', 'computer')?.marks.join() === 'roundtrip', 'il computer: a round trip');
ok(get('n', 'teiera')?.marks[0] === 'chinese', 'la teiera: Chinese');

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
ok(d.querySelector('.feedback-body > strong:last-of-type')?.textContent === 'la finestra', 'the answer is still the big word on the back (the marks add no <strong>)');

// two marks, with the arrow between them
ev("showSetup(); selectedNouns = new Set(['arancia']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'wrong'; d.getElementById('submit').click();
ok(origin()?.querySelectorAll('.origin-seal').length === 2 && origin().querySelector('.origin-via')?.textContent === '→', 'a wrong answer too: two marks, source → route');
ok(/via/i.test(origin().querySelector('.origin-lbl').textContent), 'the label names the route');

// Gira's reveal
ev("showSetup(); selectedNouns = new Set(['finestra']); updateReadout(); setAnswerMode('turn');");
d.getElementById('start-btn').click();
d.getElementById('gira-turn').click();
ok(d.querySelector('.feedback.gira .origin .origin-seal'), 'Gira: the marks show when the card turns');
ev("setAnswerMode('type')");

// a verb in Presente, an adjective, a small word
const firstWith = (s, kind) => ev(`(SUBJECTS.${s}.items.find(n => ORIGINS.${kind}.has(String(n.noun))) || {}).noun`);
const verb = firstWith('presente', 'v');
ev(`showSetup(); applySubject('presente'); clearHand(); selectedNouns = new Set([${JSON.stringify(verb)}]); updateReadout();`);
d.getElementById('start-btn').click();
d.getElementById('skip-btn').click();
ok(origin()?.querySelector('.origin-seal'), `Presente: ${verb} shows its marks`);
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
