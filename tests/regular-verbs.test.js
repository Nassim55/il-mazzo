const { boot, ok, done } = require('./harness');
// Seed the verb game's saved history in its ORIGINAL format
const seeded = { capire: { attempts: 20, wrongs: 15 }, finire: { attempts: 10, wrongs: 8 }, pulire: { attempts: 6, wrongs: 1 }, parlare: { attempts: 30, wrongs: 0 } };
let { w, d, ev, key, setVal, errors } = boot({ 'verbi-regolari-stats': JSON.stringify(seeded) });
const setAside = s => ev(`window.__aside = window.__aside || {}; window.__aside['${s}'] = [...subjectState['${s}'].selected]; subjectState['${s}'].selected.clear(); subjectState['${s}'].topics = []; updateReadout();`);   // the hand is shared: another section's words wait aside
const putBack = s => ev(`(window.__aside['${s}'] || []).forEach(k => subjectState['${s}'].selected.add(k)); subjectState['${s}'].topics = null;`);

d.querySelector('.theme-chip[data-theme="casa"]').click();        // a noun selection to check it survives the switch
ev("capValue = '7'; updateReadout();");
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ok(ev('handSections().join()') === 'nouns', 'the Casa selection comes along in the hand');
setAside('nouns');
ok(ev('subject') === 'presente' && d.getElementById('app-title').textContent === 'Presente' && d.title === 'Il Mazzo · Presente', 'switch → Presente title and page title (the regular verbs live there)');
d.getElementById('rules-btn').click();
ok(!!d.querySelector('#chart-overlay aside.endings .eg') && [...d.querySelectorAll('#chart-overlay .endings-title')].some(t => t.textContent === 'Le desinenze'), 'Le desinenze, from Le regole by the title');
d.getElementById('chart-close').click();
ok(ev('selectedNouns.size') === 0 && ev('capValue') === '', 'verbs start with their own empty selection and subset box');
ok(/[134]\/250 practised/.test(d.getElementById('setup-meta').textContent), `old verb history shows in the stats strip ("${d.getElementById('setup-meta').textContent.replace(/\s+/g, ' ').trim()}")`);
// Weakest 10 uses the verb game's smoothed formula: capire 15/22, finire 8/12, pulire 1/8
ev("selectedNouns = new Set(weakestNouns(Math.min(10, nounData.length))); deckTopics = null; updateReadout();");
const sel = ev('[...selectedNouns]');
ok(sel.length === 10 && sel.slice(0, 3).join() === 'capire,finire,pulire', `Weakest 10 starts capire, finire, pulire (${sel.slice(0, 3).join(', ')})`);
// Themes and card counts
ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
ev("VERB_THEMES.find(t => t.key === 'isc').nouns.forEach(k => selectedNouns.add(k)); updateReadout();");   // the -isc- verbs, picked from the data
ok(d.querySelector('.deck-readout').textContent.replace(/\s+/g, ' ').includes('12 verbs · 72 cards'), '-isc- theme: 12 verbs · 72 cards');
d.querySelector('#mode-toggle [data-mode="infinitives"]').click();
ok(d.getElementById('card-count').textContent === '12', 'Infinitives only → 12 cards');
d.querySelector('#mode-toggle [data-mode="conjugations"]').click();
// Play conjugations
d.getElementById('start-btn').click();
ok(ev('deck.length') === 72 && new Set(ev('deck.map(c => c.key)')).size === 72, 'game has 72 distinct cards');
ev("index = deck.findIndex(c => c.noun === 'capire' && c.person === 'io'); render();");
ok(d.getElementById('prompt').textContent === 'I understand' && d.getElementById('verb-meta').textContent === 'to understand' && d.getElementById('pronoun-hint').textContent === 'io', 'card shows prompt, verb meaning and person');
ok(d.getElementById('answer').placeholder === 'type the italian conjugation…', 'placeholder asks for the conjugation');
d.getElementById('answer').value = 'io capisco'; d.getElementById('submit').click();
let fb = d.getElementById('feedback');
ok(fb.className.includes('correct') && fb.querySelector('.pron')?.textContent === 'ca·pì·sco', `"io capisco" correct, pronunciation ${fb.querySelector('.pron')?.textContent}`);
ok(/capere/i.test(fb.querySelector('.feedback-note')?.textContent || '') && !!d.getElementById('assoc-edit'), 'history note and association control on a verb');
d.getElementById('assoc-edit').click(); d.getElementById('assoc-input').value = 'capture → grasp'; key(d.getElementById('assoc-input'), 'Enter');
ok(JSON.parse(w.localStorage.getItem('verbi-regolari-assoc-v1') || '{}').capire === 'capture → grasp' && !(JSON.parse(w.localStorage.getItem('sostantivi-assoc-v1') || '{}').capire), 'verb association saved separately from noun ones');
let saved = JSON.parse(w.localStorage.getItem('verbi-regolari-stats'));
ok(JSON.parse(w.localStorage.getItem('presente-forme-stats-v1'))['capire|io'].seen === 1 && saved.capire.attempts === 20 && saved.capire.wrongs === 15 && !('seen' in saved.capire),
   `a conjugation counts for its form, capisco (Dec 2026) — the verb's own record, in the original format, left as it was (${JSON.stringify(saved.capire)})`);
ev("index = deck.findIndex(c => c.noun === 'finire' && c.person === 'io'); render();");
d.getElementById('answer').value = 'tu finisco'; d.getElementById('submit').click();
ok(/Wrong pronoun — should be io finisco/.test(d.getElementById('feedback').textContent), 'wrong pronoun detected');
const before = JSON.parse(w.localStorage.getItem('verbi-regolari-stats')).pulire;
ev("index = deck.findIndex(c => c.noun === 'pulire' && c.person === 'noi'); render();");
d.getElementById('submit').click();
ok(JSON.stringify(JSON.parse(w.localStorage.getItem('verbi-regolari-stats')).pulire) === JSON.stringify(before) && d.getElementById('feedback').classList.contains('hidden') && d.getElementById('answer').placeholder === 'type your answer first…', 'an empty answer leaves verb progress untouched — it is asked for again');
// Focus and Deck size work per verb
d.getElementById('game-focus-btn').click();
ok(d.getElementById('focus-total').textContent === '12', 'Focus lists the 12 verbs');
d.getElementById('focus-top-input').value = '3'; key(d.getElementById('focus-top-input'), 'Enter'); d.getElementById('focus-apply').click();
ok(ev('deck.length') === 18 && new Set(ev('deck.map(c => c.noun)')).size === 3, 'Focus top 3 → 18 cards from 3 verbs');
setVal('game-trim-rest', String(48 - ev('sessionMaxDeck.length')), 'change');   // the Focus cards + the rest = 48
ok(ev('deck.length') === 48 && new Set(ev('deck.map(c => c.key)')).size === 48, 'Deck size grows back to 48 with no duplicate cards');
// IT → EN in game
d.querySelector('.direction-toggle [data-dir="it-en"]').click();
ev("index = deck.findIndex(c => c.noun === 'capire' && c.person === 'lui'); render();");
ok(d.getElementById('prompt').textContent === 'capisce' && d.getElementById('verb-meta').style.display === 'none' && d.getElementById('pronoun-hint').style.display === 'none', 'IT→EN: Italian prompt, meaning and person hidden');
d.getElementById('answer').value = 'she understands'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct'), 'lenient English: "she understands" accepted for he/she');
ev("index = deck.findIndex(c => c.noun === 'capire' && c.person === 'voi'); render();");
d.getElementById('answer').value = 'you guys understand'; d.getElementById('submit').click();
ok(!!d.getElementById('override-btn'), 'near-miss English offers "I was right"');
d.getElementById('override-btn').click();
ok(d.getElementById('feedback').className.includes('correct') && !!d.querySelector('.feedback .pron'), 'override keeps the pronunciation');
ok(JSON.parse(w.localStorage.getItem('presente-forme-stats-iten-v1') || '{}')['capire|voi'] && JSON.parse(w.localStorage.getItem('presente-forme-stats-v1'))['capire|voi'] === undefined, 'IT→EN progress kept separately (the forms\' own IT→EN store)');
// Completion screen wording
ev('index = deck.length; render();');
ok(d.getElementById('back-to-setup').getAttribute('aria-label') === 'Change verbs' && d.getElementById('back-to-setup').title === 'Change verbs', 'completion screen: its × says "Change verbs"');
// Infinitive mode + most common, nothing selected
d.getElementById('back-to-setup').click();
d.querySelector('#direction-toggle [data-direction="en-it"]').click();
ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
d.querySelector('#mode-toggle [data-mode="infinitives"]').click();
ev("capValue = '15'; updateReadout();"); ev("capMode = 'frequent'; updateReadout();");   // 15: pensare, the first regular verb past vedere, is 13th of the 250
ok(d.getElementById('start-btn').disabled, 'nothing in the hand + a deck size: Start waits');
ev("nounData.forEach(n => selectedNouns.add(n.noun)); deckTopics = null; updateReadout();");   // a deck size picks from your hand
ok(d.getElementById('start-btn').textContent.includes('15 most common cards') && /250 verbs/.test(d.querySelector('.deck-readout').textContent), 'All + 15 most common → 15 of all 250 verbs, regular and irregular');
d.getElementById('start-btn').click();
const top15 = ev('FREQUENCY_ORDER.slice(0, 15)'), deck15 = ev('deck.map(c => c.noun)');
ok(deck15.length === 15 && top15.every(v => deck15.includes(v)) && deck15.includes('pensare'), `plays the 15 most common verbs (${top15.slice(0, 4).join(', ')}…), pensare among them`);
ev("index = deck.findIndex(c => c.noun === 'pensare'); render();");
ok(d.getElementById('prompt').textContent === 'to think' && d.getElementById('answer').placeholder === 'type the italian infinitive…', 'infinitive card');
d.getElementById('answer').value = 'pensare'; d.getElementById('submit').click();
ok(d.querySelector('.feedback .pron')?.textContent === 'pen·sà·re' && /weigh/.test(d.querySelector('.feedback-note')?.textContent || ''), 'infinitive pronunciation and the pensare note');
saved = JSON.parse(w.localStorage.getItem('verbi-regolari-stats'));
ok(JSON.stringify(saved.pensare) === JSON.stringify({ attempts: 1, wrongs: 0 }), `the infinitive counts for the verb, saved in the original format (${JSON.stringify(saved.pensare)})`);
// Back to nouns: everything as it was
d.getElementById('change-btn').click();
putBack('nouns');
d.querySelector('#subject-toggle [data-subject="nouns"]').click();
ok(ev('subject') === 'nouns' && ev('selectedNouns.size') === ev("NOUN_THEMES.find(t => t.key === 'casa').nouns.length") && ev('capValue') === '7' && d.getElementById('app-title').textContent === 'Sostantivi', 'nouns: Casa selection and subset "7" kept, title restored');
ev('fillGrid()');   // the folded grid's tiles are made when it opens
ok(!d.querySelector('.container aside.endings:not(.map-panel)') && d.querySelectorAll('.verb-chip').length === 1697, 'noun setup restored (1697 chips, no endings panel on the page)');
const store = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store[k] = w.localStorage.getItem(k); }
// Reload remembers the last subject
d.querySelector('#subject-toggle [data-subject="presente"]').click();
const store2 = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store2[k] = w.localStorage.getItem(k); }
const r = boot(store2);
ok(r.ev('subject') === 'presente' && r.d.getElementById('app-title').textContent === 'Presente', 'reload reopens the last subject (Presente)');
ok(errors.length === 0 && r.errors.length === 0 && r.warns.length === 0, `no runtime errors or warnings (${errors.concat(r.errors).join('; ')})`);
done();
