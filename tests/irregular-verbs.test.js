const { boot, ok, done } = require('./harness');
const seeded = { venire: { attempts: 20, wrongs: 12 }, porre: { attempts: 9, wrongs: 6 }, essere: { attempts: 30, wrongs: 0 } };
let { w, d, ev, key, setVal, errors, warns } = boot({ 'verbi-irregolari-stats': JSON.stringify(seeded) });
ok(warns.length === 0 && errors.length === 0, 'loads with no validator warnings or errors');
const labels = [...d.querySelectorAll('#subject-toggle .mode-option, #subject-toggle .family-go')].map(b => (b.querySelector('.section-name') || b.querySelector('.family-name') || b).textContent.trim());
ok(JSON.stringify(labels) === JSON.stringify(['Sostantivi', 'Aggettivi', 'Presente', 'Participi', 'Avverbi e congiunzioni', 'Numeri', 'Possessivi', 'Questo e quello', 'Pronomi', 'Preposizioni', 'Al contrario', 'Si dice così', 'Frasi', 'Racconti']   /* the header's menus, family by family: Parole, Grammatica, Racconti (Dec 2026) */), `subject switch: ${labels.join(' | ')}`);
ok(!d.querySelector('#subject-toggle [data-subject="irregular"]') && !d.querySelector('#subject-toggle [data-subject="verbs"]'), 'no separate regular or irregular page in the menu');
// Presente: the irregular verbs share a page with the regular ones (Dec 2026)
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ok(ev('subject') === 'presente' && d.getElementById('app-title').textContent === 'Presente' && d.title === 'Il Mazzo · Presente', 'Presente: title and tab');
d.getElementById('rules-btn').click();
ok(!!d.querySelector('#chart-overlay .irregular-panel') && d.querySelector('#chart-overlay .irregular-panel .endings-title').textContent === 'Gli irregolari' && [...d.querySelectorAll('#chart-overlay .endings-title')].some(h => h.textContent === 'Le desinenze'), 'Le regole opens the irregular reference panel beside Le desinenze');
d.getElementById('chart-close').click();
ev('fillGrid()');   // the folded grid's tiles are made when it opens
ok(!!d.getElementById('mode-toggle') && !!d.getElementById('direction-toggle') && d.querySelectorAll('.verb-chip').length === 250 && ev('IRREG_ITEMS.every(n => document.querySelector(`.verb-chip[data-noun="${n.noun}"]`))'), 'mode & direction toggles, 250 verb chips with all 50 irregular ones');
ok(ev('selectedNouns.size') === 0, 'Presente starts with an empty selection');
const chips = [...d.querySelectorAll('.theme-chip')].map(c => c.textContent.replace(/\s+/g, ' ').trim());
const irrChips = [...d.querySelectorAll('.theme-chip')].filter(c => /^irr/.test(c.dataset.theme)), irrText = irrChips.map(c => c.textContent.replace(/\s+/g, ' ').trim());
ok([...d.querySelectorAll('.theme-chip')].map(c => c.dataset.theme).join() === 'freq1,freq2,freq3,freq4,irr1,irr2' && irrText[0].startsWith('1–25') && irrText[1].startsWith('26–50'), `the irregular verbs grouped by frequency, 25 at a time (${irrText.join(' | ')})`);
ev("IRREG_THEMES.find(t => t.key === 'go').nouns.forEach(k => selectedNouns.add(k)); updateReadout();");   // the -go verbs, picked from the data
ok(d.querySelector('.deck-readout').textContent.replace(/\s+/g, ' ').includes('24 verbs · 144 cards'), '-go theme: 24 verbs · 144 cards');
ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
ev("selectedNouns = new Set(weakestNouns(Math.min(10, nounData.length))); deckTopics = null; updateReadout();");
const wk = ev('[...selectedNouns]');
ok(wk.slice(0, 2).join() === 'venire,porre' && wk.length === 10, `Weakest 10 (smoothed): ${wk.slice(0, 2).join(', ')}…`);
// Play
ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
ev("selectedNouns = new Set(['essere', 'potere', 'venire']); updateReadout();");
d.getElementById('start-btn').click();
ok(ev('deck.length') === 18, '3 verbs → 18 cards');
ev("index = deck.findIndex(c => c.noun === 'essere' && c.person === 'io'); render();");
ok(d.getElementById('prompt').textContent === 'I am' && d.getElementById('verb-meta').textContent === 'to be' && d.getElementById('pronoun-hint').textContent === 'io', 'card: "I am", meaning "to be", person io');
d.getElementById('answer').value = 'io sono'; d.getElementById('submit').click();
let fb = d.getElementById('feedback');
ok(fb.className.includes('correct') && fb.querySelector('.pron').textContent === 'sò·no' && /two ancient roots/.test(fb.querySelector('.feedback-note').textContent), '"io sono" correct, sò·no, essere note');
d.getElementById('assoc-edit').click(); d.getElementById('assoc-input').value = 'essence'; key(d.getElementById('assoc-input'), 'Enter');
ok(JSON.parse(w.localStorage.getItem('verbi-irregolari-assoc-v1')).essere === 'essence' && !JSON.parse(w.localStorage.getItem('verbi-regolari-assoc-v1') || '{}').essere, 'association saved to the irregular verbs\' store only');
ev("index = deck.findIndex(c => c.noun === 'potere' && c.person === 'lui'); render();");
d.getElementById('answer').value = 'lui puo'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct') && d.querySelector('.feedback .pron').textContent === 'può', '"lui puo" (no accent) accepted for può');
ev("index = deck.findIndex(c => c.noun === 'venire' && c.person === 'noi'); render();");
d.getElementById('answer').value = 'voi veniamo'; d.getElementById('submit').click();
ok(/Wrong pronoun — should be noi veniamo/.test(d.getElementById('feedback').textContent), 'wrong pronoun detected');
const before = JSON.parse(w.localStorage.getItem('verbi-irregolari-stats')).venire;
ev("index = deck.findIndex(c => c.noun === 'venire' && c.person === 'tu'); render();"); d.getElementById('submit').click();
ok(JSON.stringify(JSON.parse(w.localStorage.getItem('verbi-irregolari-stats')).venire) === JSON.stringify(before), 'an empty answer leaves progress untouched — it is asked for again');
ok(JSON.parse(w.localStorage.getItem('presente-forme-stats-v1'))['essere|io'].seen === 1 && JSON.parse(w.localStorage.getItem('verbi-irregolari-stats')).essere.attempts === 30 && Object.keys(JSON.parse(w.localStorage.getItem('verbi-regolari-stats') || '{}')).length === 0,
   'a conjugation counts for its form, sono (Dec 2026) — the verb\'s own record left as it was; the regular store holds nothing');
// Focus, Deck size, direction
d.getElementById('game-focus-btn').click();
ok(d.getElementById('focus-total').textContent === '3', 'Focus lists the 3 verbs');
d.getElementById('focus-top-input').value = '1'; key(d.getElementById('focus-top-input'), 'Enter'); d.getElementById('focus-apply').click();
ok(ev('deck.length') === 6 && ev('deck.every(c => c.noun === "essere")'), 'Focus top 1 → the 6 essere cards');
setVal('game-trim-rest', String(18 - ev('sessionMaxDeck.length')), 'change');   // the Focus cards + the rest = 18
ok(ev('deck.length') === 18 && new Set(ev('deck.map(c => c.key)')).size === 18, 'Deck size grows back to 18 distinct cards');
d.querySelector('.direction-toggle [data-dir="it-en"]').click();
ev("index = deck.findIndex(c => c.noun === 'essere' && c.person === 'lui'); render();");
ok(d.getElementById('prompt').textContent === 'è' && d.getElementById('verb-meta').style.display === 'none', 'IT→EN shows "è", meaning hidden');
d.getElementById('answer').value = 'she is'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct'), '"she is" accepted for è');
ev("index = deck.findIndex(c => c.noun === 'potere' && c.person === 'io'); render();");
d.getElementById('answer').value = 'I am able to'; d.getElementById('submit').click();
ok(!!d.getElementById('override-btn'), 'near-miss English offers "I was right"');
ev('index = deck.length; render();');
ok(!!d.querySelector('.card.complete') && d.getElementById('back-to-setup').getAttribute('aria-label') === 'Change verbs', 'completion screen; its × says "Change verbs"');
// Most common, infinitives, nothing selected
d.getElementById('back-to-setup').click();
d.querySelector('#direction-toggle [data-direction="en-it"]').click();
ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
d.querySelector('#mode-toggle [data-mode="infinitives"]').click();
ev("capValue = '5'; updateReadout();"); ev("capMode = 'frequent'; updateReadout();");
ok(d.getElementById('start-btn').disabled, 'nothing in the hand + a deck size: Start waits');
ev("nounData.forEach(n => selectedNouns.add(n.noun)); deckTopics = null; updateReadout();");   // a deck size picks from your hand
ok(/250 verbs/.test(d.querySelector('.deck-readout').textContent) && /5 most common/.test(d.getElementById('start-btn').textContent), 'All + 5 most common → 5 of all 250');
d.getElementById('start-btn').click();
ok(JSON.stringify(ev('deck.map(c => c.noun).sort()')) === JSON.stringify(['avere', 'essere', 'fare', 'potere', 'stare']), 'plays the 5 most common: essere, avere, fare, potere, stare');
ev("index = deck.findIndex(c => c.noun === 'essere'); render();");
d.getElementById('answer').value = 'essere'; d.getElementById('submit').click();
ok(d.querySelector('.feedback .pron')?.textContent === 'ès·se·re', 'infinitive pronunciation ès·se·re');
ok(JSON.stringify(JSON.parse(w.localStorage.getItem('verbi-irregolari-stats')).essere) === JSON.stringify({ attempts: 31, wrongs: 0 }), 'the infinitive counts for the verb: the irregular key, original format');
// Every irregular note renders
ev("capValue = ''; verbMode = 'infinitives'; selectedNouns = new Set(irregularVerbData.map(v => v.it)); sessionMaxDeck = null; sessionPool = null; startGame();");
let notes = 0; for (let i = 0; i < ev('deck.length'); i++) { ev(`index = ${i}; render();`); d.getElementById('answer').value = 'x'; d.getElementById('submit').click(); if ((d.querySelector('.feedback-note')?.textContent || '').length > 20) notes++; }
ok(notes === 50, `all 50 irregular notes render (${notes})`);
// A trip to another section and back: Presente's selection survived
d.getElementById('change-btn').click();
ev("selectedNouns = new Set(['parlare', 'essere']); deckTopics = null; updateReadout();");
d.querySelector('#subject-toggle [data-subject="nouns"]').click();
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ok(ev('subject') === 'presente' && ev('selectedNouns.size') === 2 && ev("selectedNouns.has('parlare') && selectedNouns.has('essere')"), 'Presente kept its own selection');
ok(Object.keys(ev('buildBackup()').data).includes('verbi-irregolari-stats'), 'backups include the irregular verbs');
const store = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store[k] = w.localStorage.getItem(k); }
const r = boot(store);
ok(r.ev('subject') === 'presente' && r.d.getElementById('app-title').textContent === 'Presente', 'reload reopens Presente');
ok(errors.length === 0 && r.errors.length === 0, `no runtime errors (${errors.join('; ')})`);
done();
