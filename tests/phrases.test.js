const { boot, ok, done } = require('./harness');
let { w, d, ev, key, setVal, errors, warns } = boot();
ok(warns.length === 0 && errors.length === 0, `loads with no validator warnings or errors ${warns.join(' ')}`);
const labels = [...d.querySelectorAll('#subject-toggle .mode-option, #subject-toggle .family-go')].map(b => (b.querySelector('.section-name') || b.querySelector('.family-name') || b).textContent.trim());
ok(labels.length === 11 && labels[9] === 'Expressions' && labels[10] === 'Stories' && ev("familyOf('expressions').key") === 'grammatica'
   && !labels.includes('Scrittura') && !labels.includes('Dialoghi'), `section switch: the phrases are in Expressions, which closes Grammar (with Si dice così, Dec 22 2026); no Scrittura or Dialoghi (${labels.join(' | ')})`);
d.querySelector('#subject-toggle [data-subject="expressions"]').click();
ok(d.getElementById('app-title').textContent === 'Expressions' && d.title === 'Memento Vocabula · Expressions' && ev('selectedNouns.size') === 0, 'title, tab, empty selection');
d.getElementById('rules-btn').click();
ok([...d.querySelectorAll('#chart-overlay .phrases-panel .endings-title')].map(x => x.textContent).join() === 'Set expressions,In practice', 'The rules, by the title, opens both charts');
d.getElementById('chart-close').click();
ok(ev("PHRASE_ORDER.length") === 50 && ev("SUBJECTS.expressions.frequency.slice(0, 50).join()") === ev("PHRASE_ORDER.join()"), 'the 50 phrases, most common first');
const themes = Object.fromEntries([...d.querySelectorAll('#noun-map .map-row[data-group="frasi"]')].map(x => [x.dataset.topic, x.querySelectorAll('.map-cell').length]));
ok(JSON.stringify(themes) === JSON.stringify({ saluti: 10, conoscersi: 8, cortesia: 12, cavarsela: 8, reazioni: 12, tulei: 12 }), `themes, as rows of the map: ${JSON.stringify(themes)}`);
// ---- The checker, across all 50 ----
const P = ev('phraseData');
const card = k => ev(`cardsForItem(PHRASE_ITEMS.find(x => x.noun === '${k}'))[0]`);
const chk = (k, raw, itToEn) => ev(`checkPhraseAnswer(${JSON.stringify(raw)}, cardsForItem(PHRASE_ITEMS.find(x => x.noun === '${k}'))[0], ${itToEn})`).correct;
const casual = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[!?.,…]/g, '');
let bad = [];
for (const p of P) for (const a of [p.it, ...p.itAlts]) { if (!chk(p.key, a, false)) bad.push(a); if (!chk(p.key, casual(a), false)) bad.push(casual(a)); }
ok(bad.length === 0, `EN→IT: every phrase and alternative accepted, as written and typed casually${bad.length ? ' — failed: ' + bad.slice(0, 5) : ''}`);
const mustFail = [['come-stai', 'come sta'], ['come-sta', 'come stai'], ['scusa', 'mi scusi'], ['mi-scusi', 'scusa'], ['buongiorno', 'buonasera'], ['grazie', 'prego'], ['non-capisco', 'capisco'], ['figurati', 'si figuri'], ['ciao', '']];
const wronglyOk = mustFail.filter(([k, raw]) => chk(k, raw, false));
ok(wronglyOk.length === 0, `wrong or wrong-register answers are rejected (come sta ≠ come stai, scusa ≠ mi scusi…)${wronglyOk.length ? ' — accepted: ' + JSON.stringify(wronglyOk) : ''}`);
bad = [];
for (const p of P) for (const e of [...p.en.split(' / '), ...p.enAlts]) if (!chk(p.key, e, true)) bad.push(e);
ok(bad.length === 0, `IT→EN: every meaning and alternative accepted${bad.length ? ' — failed: ' + bad.slice(0, 5) : ''}`);
const contr = [['non-capisco', 'I do not understand'], ['dove-il-bagno', 'where is the bathroom'], ['come-va', 'how is it going'], ['prego', 'you are welcome'], ['vorrei', 'i would like'], ['come-stai', 'how are you']];
ok(contr.every(([k, e]) => chk(k, e, true)), 'contractions and brackets handled ("I do not understand", "how are you" for "(informal)")');
ok(!chk('buongiorno', 'goodbye', true) && !chk('magari', 'thank goodness', true), 'wrong meanings rejected');
// ---- Play ----
ev("selectedNouns = new Set(['come-stai', 'dove-il-bagno', 'in-bocca-al-lupo']); updateReadout();");
d.getElementById('start-btn').click();
ev("index = deck.findIndex(c => c.noun === 'come-stai'); render();");
ok(d.getElementById('prompt').textContent === 'How are you? (tu)' && d.getElementById('pronoun-hint').textContent === '+ phrase', 'card: "How are you? (tu)" + "+ phrase" (in both lists: one card, with the note of Si dice così, Dec 22 2026)');
d.getElementById('answer').value = 'come stai'; d.getElementById('submit').click();
let fb = d.getElementById('feedback');
ok(fb.className.includes('correct') && /Correct — Come stai\?/.test(fb.textContent) && /How you are is stare/.test(fb.querySelector('.feedback-note').textContent), 'correct: shows "Come stai?" and its note');
d.getElementById('assoc-edit').click(); d.getElementById('assoc-input').value = 'stand'; key(d.getElementById('assoc-input'), 'Enter');
ok(JSON.parse(w.localStorage.getItem('frasi-assoc-v1'))['come-stai'] === 'stand', 'association saved under the phrases key');
ev("index = deck.findIndex(c => c.noun === 'in-bocca-al-lupo'); render();");
d.getElementById('answer').value = 'buona fortuna'; d.getElementById('submit').click();
ok(/Not quite — the phrase is In bocca al lupo!/.test(d.getElementById('feedback').textContent) && /crepi/.test(d.querySelector('.feedback-note').textContent), 'wrong: shows the phrase, and the note gives the reply crepi!');
const st = JSON.parse(w.localStorage.getItem('frasi-stats-v1'));
ok(st['come-stai'].seen === 1 && st['come-stai'].wrong === 0 && st['in-bocca-al-lupo'].wrong === 1, 'progress saved under its own key');
ev("setDirection(\'it-en\')");
ev("index = deck.findIndex(c => c.noun === 'dove-il-bagno'); render();");
ok(d.getElementById('prompt').textContent === "Dov'è il bagno?", 'IT→EN shows "Dov\'è il bagno?"');
d.getElementById('answer').value = 'where is the loo'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct'), '"where is the loo" accepted');
// ---- Setup features ----
d.getElementById('change-btn').click();
ev("direction = 'en-it'; stats = loadStats(); showSetup();");
ev("selectedNouns.clear(); phraseData.forEach(p => selectedNouns.add(p.key)); deckTopics = null; updateReadout();");   // a deck size picks from your hand
ev("capValue = '5'; updateReadout();"); ev("capMode = 'frequent'; updateReadout();");
d.getElementById('start-btn').click();
ok(JSON.stringify(ev('deck.map(c => c.noun).sort()')) === JSON.stringify(['ciao', 'grazie', 'mi-scusi', 'per-favore', 'prego']), '"the 5 most common": grazie, ciao, prego, mi scusi, per favore');
ev("capValue = ''; selectedNouns = new Set(phraseData.map(p => p.key)); sessionMaxDeck = null; sessionPool = null; startGame();");
let notes = 0; for (let i = 0; i < 50; i++) { ev(`index = ${i}; render();`); d.getElementById('answer').value = 'x'; d.getElementById('submit').click(); const exp = ev(`EXPRESSION_ITEMS.find(n => n.noun === deck[${i}].noun).note`).replace(/<[^>]+>/g, ''); if (d.querySelector('.feedback-note')?.textContent === exp) notes++; }
ok(notes === 50, `all 50 notes render (${notes})`);
d.getElementById('change-btn').click();
ok(['frasi-stats-iten-v1', 'frasi-assoc-v1'].every(k => Object.keys(ev('buildBackup()').data).includes(k)), 'backups include the phrases');
const store = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store[k] = w.localStorage.getItem(k); }
const r = boot(store);
ok(r.ev('subject') === 'expressions' && r.d.getElementById('app-title').textContent === 'Expressions', 'reload reopens Expressions');
ok(errors.length === 0 && r.errors.length === 0, `no runtime errors (${errors.join('; ')})`);
done();
