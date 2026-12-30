// The phone's Home (Dec 24 2026, Nassim chose 1A, 2A, 3A, 4A and 5A of the canvas "Il Mazzo — the phone, redesigned"):
// Today, Cards, your hand, Stories and Progress along the foot; a section's squares the full width; a topic, the hand, the
// sections and Settings as sheets from the foot; and finding a word. A computer has none of it. (Real taps, scrolling and
// the sheets' drag were tried in Safari's engine; here it's what the pages say and do.)
const { boot, ok, done } = require('./harness');

const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const srs = {}, stats = {};
const know = (k, age) => { stats[k] = { seen: 10, wrong: 0 }; srs[k] = { b: 5, d: today + 9, l: today - age, rl: today - age, rd: 4, h: '1111111111' }; };
const TEMPO = ['giorno', 'anno', 'tempo', 'mese', 'settimana', 'ora', 'minuto', 'notte'];
TEMPO.forEach((k, i) => know(k, i < 5 ? 40 - i : 1));   // five faded, the first the longest; three fresh
stats.casa = { seen: 8, wrong: 4 }; srs.casa = { b: 1, d: today + 1, l: today - 1, rl: today - 3, rd: 2, h: '10101100' };   // learning
const SAVED = { 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(stats), 'sostantivi-stats-v1:srs': JSON.stringify(srs) };
const phone = (more = () => {}, hash) => w => {   // a phone: narrow, and touched
  w.matchMedia = q => ({ matches: /pointer: coarse/.test(q), addEventListener() {}, removeEventListener() {} });
  w.scrollTo = (x, y) => { w.__y = typeof x === 'object' ? x.top : y; };
  delete w.MAZZO_CARRY_ON;
  if (hash) w.history.replaceState(null, '', hash);
  more(w);
};
let B;
const $ = q => B.d.querySelector(q), $$ = q => [...B.d.querySelectorAll(q)];
const text = q => ($(q) ? $(q).textContent.replace(/\s+/g, ' ').trim() : null);
const tap = q => { const el = typeof q === 'string' ? $(q) : q; if (!el) throw new Error(`nothing to tap: ${q}`); el.click(); };
const hash = () => B.w.location.hash;
const tab = k => tap(`#ph-tabs [data-ph-tab="${k}"]`);
const sheet = () => { const s = $('#ph-over .ph-sheet, #ph-over .ph-find'); return s ? s.dataset.sheet || 'find' : null; };
const answer = () => { B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.ev('handleSubmit()'); B.ev('handleSubmit()'); };
const popped = () => new Promise(r => B.w.addEventListener('popstate', () => B.w.setTimeout(r, 0), { once: true }));
const settle = async fn => { const p = popped(); fn(); await p; };   // something that steps back through the history
const back = () => settle(() => B.w.history.back());
const quiet = l => ok(B.errors.length === 0 && B.warns.length === 0, `no errors or warnings (${l})${B.errors.concat(B.warns).join(' ').slice(0, 200)}`);

(async () => {
  // ---- A computer: none of it ----
  B = boot(SAVED, w => w.history.replaceState(null, '', '#/oggi'));
  ok(!$('#ph') && !$('#ph-tabs') && !B.d.getElementById('container').dataset.home && $$('.map-row').length > 30, 'a computer keeps its own page: no tabs, the map as ever');
  ok(hash() === '#/sostantivi' && B.ev("parseRoute('#/mano')") === null, 'and a phone’s addresses name nothing there');

  // ---- Today ----
  B = boot(SAVED, phone());
  ok(hash() === '#/oggi' && $('#container').dataset.tab === 'today' && text('.ph-h') === 'Today', 'a phone opens on Today (#/oggi)');
  ok($$('.map-row').length === 0, 'and never draws the computer’s map behind it');
  ok($$('#ph-tabs .ph-tab').map(b => b.textContent.trim()).join('|') === 'Today|Cards|Hand|Stories|Progress' && $('#ph-tabs [aria-current="page"]').dataset.phTab === 'today', 'four places along the foot, your hand between them');
  ok(text('#ph .pale h2') === 'Your 5 palest words' && $$('#ph .pale .pale-sq i').length === 5, `the words you know that are fading (${text('#ph .pale h2')})`);
  ok(text('#ph .pale .pale-more') === 'Your most missed word' && !/Ripasso|due/.test(text('#ph-page')), 'under them, the ones you keep missing — and no Ripasso del giorno (it went on Dec 30 2026)');
  ok($$('#ph .tile-h').map(e => e.textContent).join() === 'Learn,Read' && /^Learn\d+ of 50Il percorso\d+ nouns to go$/.test(text('[data-ph="percorso"]')) && /Not read yet$/.test(text('[data-ph="story"]')), `under them, where next: ${$$('#ph .tile').map(e => e.textContent).join(' | ')}`);
  ok(text('#ph .prog-title') === 'Your progress' && /^8known1learning\+\dthis week$/.test(text('#ph .prog-nums')) && !$('#ph [data-prog-play]'), `and how every section’s going, together (${text('#ph .prog-nums')})`);
  tap('[data-ph="palest"]');
  ok(B.ev('container.dataset.view') === 'game' && B.ev('deck.length') === 5 && B.ev("deck.every(c => c.subject === 'nouns')") && text('#app-title') === 'Your palest words' && B.ev('selectedNouns.size') === 0, 'Bring them back: a round of just those, your hand as it was');
  while (B.ev('container.dataset.view') === 'game') answer();
  ok(!/RIPASSO/.test(text('.badge')) && !/today's review/.test(text('.card.complete')), `its end is a round's (${text('.badge')})`);
  await settle(() => tap('#back-to-setup'));
  ok(hash() === '#/oggi' && text('#ph .pale h2') === 'Nothing is fading' && /Next to go: \S+.* and \d more|Next to go/.test(text('#ph .pale .pale-say')), `back on Today: nothing fading, and what's next to (${text('#ph .pale .pale-say')})`);
  tap('[data-ph="missed"]');
  ok(B.ev('container.dataset.view') === 'game' && B.ev("deck.map(c => c.key).join()") === 'nouns:casa' && text('#app-title') === 'Your most missed', 'Your most missed: a round of just those');
  answer();
  await settle(() => tap('#back-to-setup'));
  ok(!$('#ph .pale .pale-more'), 'right first go, on another day: it’s no longer among them');
  quiet('Today');

  // ---- Cards ----
  B = boot(SAVED, phone());
  tab('cards');
  ok(hash() === '#/sostantivi' && text('.ph-title') === 'Nouns' && $$('.ph-topic').length === B.ev('NOUN_THEMES.length'), 'Cards: the section’s topics');
  const pcts = $$('.ph-topic-pct').map(e => parseInt(e.textContent, 10));
  ok(pcts.every((p, i) => !i || pcts[i - 1] >= p) && $('.ph-topic').dataset.topic === 'tempo', 'the most known first, as on the computer’s map');
  const marks = $('.ph-topic[data-topic="tempo"] .ph-sq').innerHTML, n = B.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length");
  ok((marks.match(/h6v6h-6z/g) || []).length + (marks.match(/h5a2 2/g) || []).length === n, `a square a word (${n})`);
  ok($$('.ph-chips .ph-chip').map(c => c.textContent).join('|') === `All${B.ev('NOUN_THEMES.length')}|Fading${B.ev('phFigures().nouns.fading.length') ? $$('.ph-chip')[1].querySelector('span').textContent : 0}|In hand0|New${$$('.ph-chip')[3].querySelector('span').textContent}` && $$('.ph-chip')[2].disabled, 'All, Fading, In hand (none yet) and New');
  const above = $('.ph-topic');
  tap('[data-ph-add="cibo"]');
  ok($('[data-ph-add="cibo"]').getAttribute('aria-pressed') === 'true' && text('.ph-hand-n') === String(B.ev("NOUN_THEMES.find(t => t.key === 'cibo').nouns.length")) && $('.ph-topic') === above, '＋ puts a topic in your hand: a tick, the count at the foot, and no other row drawn again');
  tap('[data-ph-add="cibo"]');
  ok($('[data-ph-add="cibo"]').getAttribute('aria-pressed') === 'false' && text('.ph-hand') === 'Hand', 'and again takes it out');
  tap('[data-ph-filter="fading"]');
  ok($$('.ph-topic').every(r => r.querySelector('[data-ph-ripassa]')) && text('.ph-topic[data-topic="tempo"] .ph-add') === '5', 'Fading: only topics with fading words, their ＋ a ↻ with how many');
  tap('[data-ph-ripassa="tempo"]');
  ok(B.ev('container.dataset.view') === 'game' && B.ev('deck.length') === 5, 'which plays just those');
  await settle(() => tap('#change-btn'));
  tap('[data-ph-filter="all"]');
  const across = () => $('.ph-topic[data-topic="tempo"] .ph-sq').getAttribute('viewBox').split(' ')[2];
  B.w.innerWidth = 390; B.w.dispatchEvent(new B.w.Event('resize'));
  const upright = across();
  B.w.innerWidth = 797; B.w.dispatchEvent(new B.w.Event('resize'));
  ok(upright === '358' && Number(across()) > 700, `thirty squares to a line at 390px, and more with the phone on its side (${upright}, ${across()})`);
  B.w.innerWidth = 390; B.w.dispatchEvent(new B.w.Event('resize'));
  ok(hash() === '#/sostantivi' && $('.ph-key') && /What the squares mean/.test(text('.ph-key')) && text('#ph .prog-title') === 'Nouns progress' && $('#ph button.prog-num[data-prog-play="known"]'), 'out again; the key and the section’s progress are at the foot of the list');

  // ---- A topic, over the map ----
  tap('[data-ph-topic="tempo"]');
  ok(sheet() === 'topic' && hash() === '#/sostantivi/tempo' && text('#ph-sheet-title') === 'Tempo' && new RegExp(`8 of ${n} known`).test(text('.ph-topic-sub')), `a tap opens it as a sheet, with an address (${text('.ph-topic-sub')})`);
  ok(text('[data-ph-words="fading"]') === 'Fading5' && text('[data-ph-words="known"]') === 'Known8' && $('[data-ph-words="fading"]').getAttribute('aria-pressed') === 'true', 'its words by how they stand; with none to work on, it opens on the fading');
  ok(text('[data-ph-practise]') === 'Bring back the 5 fading', `one button, for the words you're looking at (${text('[data-ph-practise]')})`);
  tap('[data-ph-words="new"]');
  ok(text('[data-ph-practise]') === `Practise the ${n - 8} not yet known` && $$('.ph-word').length === n - 8, `New: ${text('[data-ph-practise]')}`);
  tap('[data-ph-words="known"]');
  tap('[data-ph-word="giorno"]');
  ok(/Right 10 of 10 · last right 40 days ago/.test(text('.ph-word.open')) && $('.ph-word.open [data-ph-say]'), `a word opens its record (${text('.ph-word.open')})`);
  tap('[data-ph-one="giorno"]');
  ok(text('.ph-hand-n') === '1' && text('[data-ph-one="giorno"]') === 'Take out of your hand' && $('.ph-word.open'), 'and can go in your hand by itself');
  await settle(() => tap('.ph-sheet [data-ph="close"]'));
  ok(sheet() === null && hash() === '#/sostantivi', '× closes it');
  tap('[data-ph-topic="tempo"]');
  await back();
  ok(sheet() === null && $('#container').dataset.tab === 'cards' && hash() === '#/sostantivi', 'and so does Back');
  tap('[data-ph-topic="tempo"]');
  tap('[data-ph-practise]');
  ok(B.ev('container.dataset.view') === 'game' && hash() === '#/sostantivi/tempo/giro', 'its button starts the round');
  await settle(() => tap('#change-btn'));
  ok(sheet() === 'topic' && hash() === '#/sostantivi/tempo', 'and Esci comes back to the topic');
  await settle(() => tap('.ph-sheet [data-ph="close"]'));
  tap('[data-ph-topic="tempo"]');
  await settle(() => B.key(B.d.body, 'Escape'));
  ok(sheet() === null && B.d.activeElement === $('[data-ph-topic="tempo"]'), 'Escape closes a sheet, the focus back on what opened it');
  quiet('Cards');

  // ---- Your hand ----
  tap('[data-ph-add="cibo"]'); tap('[data-ph-add="casa"]');
  tap('#ph-tabs .ph-hand');
  ok(sheet() === 'mano' && hash() === '#/mano' && $$('.ph-held .ph-row-name').map(e => e.textContent).join() === 'Cibo,Casa,Parole scelte', `your hand, opened: each topic, then the words picked one by one (${$$('.ph-held').map(e => e.textContent).join(' | ')})`);
  tap('[data-ph-out="__loose"]');
  ok($$('.ph-held').length === 2 && sheet() === 'mano', '× takes one out, the sheet staying');
  tap('.ph-sheet-foot [data-ph="hand-go"]');
  const size = B.ev('deck.length');
  answer(); answer();
  await settle(() => tap('#change-btn'));
  ok(sheet() === null && hash() === '#/sostantivi', 'Start plays it, and coming out there is no sheet to close');
  tab('today');
  ok(text('[data-ph="last-go"]') === `Last handNouns, 3 of ${size}`, `Today says where you left it (${text('[data-ph="last-go"]')})`);
  tap('[data-ph="palest"]');
  answer();
  await settle(() => tap('#change-btn'));
  ok(text('[data-ph="last-go"]') === 'Last handPalest words, 2 of 5', 'after another round, left part-way, that’s the last hand');
  tap('#ph-tabs .ph-hand');
  ok(text('.ph-sheet-foot') === `RestartCarry on · 3 of ${size}`, `and your own still waits at its card: ${text('.ph-sheet-foot')}`);
  ok(/"mazzo-hand-round-v1"/.test(JSON.stringify(B.ev('buildBackup()').data)) && B.ev("cleanKind('mazzo-hand-round-v1')") === 'deck' && !B.ev("[...syncedKeys().keys()].includes('mazzo-hand-round-v1')"), 'the round set aside is in backups, checked as a deck is, and stays on this device');
  tap('.ph-sheet-foot [data-ph="hand-go"]');
  ok(B.ev('index') === 2 && B.ev('deck.length') === size, 'Carry on: at that card');
  answer();
  await settle(() => tap('#change-btn'));
  const kept = () => { const v = B.w.localStorage.getItem('mazzo-hand-round-v1'); return v ? JSON.parse(v).deck : null; };
  ok(kept().index === 3 && B.ev('handRound(handTotals()).index') === 3, 'left again: kept as it stands now');
  // another device's round takes L'ultimo mazzo's place at a sync, and its hand isn't this one's
  B.ev(`{ const d = JSON.parse(localStorage.getItem(LAST_DECK_KEY)); d.deck.id = 'elsewhere'; d.deck.at = Date.now() + 5; d.deck.pool = d.deck.pool.slice(0, 40); localStorage.setItem(LAST_DECK_KEY, JSON.stringify(d)); renderPhone(); }`);
  ok(B.ev('handRound(handTotals()).index') === 3, 'a round played on another device doesn’t take its place');
  B.ev('resumeLastDeck(false)'); answer();
  await settle(() => tap('#change-btn'));
  ok(kept().index === 3 && kept().id !== 'elsewhere', 'nor does going on with that one here');
  // never at the cost of your progress
  B.ev("startHand()");
  B.ev("localStorage.setItem('someone-else', 'x'.repeat(STORE_MAX))"); B.ev('saveLastDeck()');
  ok(!kept() && B.ev('lastDeck().index') === 3, 'with the browser’s storage nearly full it isn’t kept, so your answers still have room');
  B.ev("localStorage.removeItem('someone-else')"); B.ev('saveLastDeck()');
  ok(kept().index === 3, 'with room again, it is');
  await settle(() => tap('#change-btn'));
  tap('#ph-tabs .ph-hand');
  tap('[data-ph="hand-restart"]');
  ok(B.ev('index') === 0 && B.ev('score') === 0 && B.ev('deck.length') === size && !kept(), 'Restart: from the first card, the round before let go');
  await settle(() => tap('#change-btn'));
  tap('#ph-tabs .ph-hand');
  B.key(B.d.body, 'Escape');
  B.ev('startHand()'); answer();
  B.d.getElementById('save-deck-btn').click();
  await settle(() => tap('#change-btn'));
  ok(!kept() && !B.ev('handRound(handTotals())') && B.ev('savedDeck().index') === 1, 'saved as Il mazzo salvato: that deck’s row carries on with it, and Start is a new round');
  B.ev('forgetSavedDeck()');
  tap('#ph-tabs .ph-hand');
  tap('[data-ph="hand-clear"]');
  ok(/Nothing in it yet/.test(text('.ph-sheet-body')) && text('.ph-sheet-foot') === 'Choose a topic', 'Clear: empty, and the way to fill it');
  tap('.ph-sheet-foot .ph-go');
  ok(sheet() === null && $('#container').dataset.tab === 'cards', 'which is Cards');
  tap('#ph-tabs .ph-hand');
  await settle(() => tap('.ph-sheet-foot .ph-go'));
  ok(sheet() === null && $('#container').dataset.tab === 'cards', 'even from Cards itself');
  quiet('your hand');

  // ---- The direction, locked till 80% ----
  B = boot(SAVED, phone(w => { delete w.MAZZO_IT_EN_OPEN; }, '#/sostantivi'));
  tap('[data-ph-add="tempo"]');
  tap('#ph-tabs .ph-hand');
  ok($('[data-ph-dir="it-en"]').getAttribute('aria-disabled') === 'true' && /Italian → English opens when Tempo reaches 80%/.test(text('.ph-lock')), `locked, and it says till when (${text('.ph-lock')})`);
  tap('[data-ph-dir="it-en"]');
  ok(B.ev('direction') === 'en-it' && $('[data-ph-dir="it-en"]').classList.contains('nudge'), 'a tap only nudges it');
  B.w.MAZZO_IT_EN_OPEN = true;
  B.ev('updateReadout()');
  tap('[data-ph-dir="it-en"]');
  ok(B.ev('direction') === 'it-en' && $('[data-ph-dir="it-en"]').getAttribute('aria-pressed') === 'true' && !$('.ph-lock'), 'open: it turns');

  // ---- The sections ----
  B = boot(SAVED, phone(undefined, '#/sostantivi'));
  tap('.ph-title');
  ok(sheet() === 'sezioni' && hash() === '#/sezioni' && $$('.ph-sec').length === 10 && $$('.ph-sec-head').map(e => e.textContent).join() === 'Words,Grammar', 'the title opens all ten sections at once');
  ok(/^Nouns5\d+%$/.test(text('[data-ph-section="nouns"]')) && $('[data-ph-section="nouns"]').getAttribute('aria-current') === 'true', `each with what's fading and how much is known (${text('[data-ph-section="nouns"]')})`);
  B.w.__y = 900;
  tap('[data-ph-section="presente"]');
  ok(B.ev('subject') === 'presente' && hash() === '#/presente' && sheet() === null && B.w.__y === 0 && text('.ph-title') === 'Present tense', 'one chosen: its page, from the top');
  ok($$('.ph-switch button').map(b => b.textContent).join('|') === 'Infinitives only|Conjugations' || $$('.ph-switch button').length === 2, 'with its own switch');
  tap('[data-ph-mode="infinitives"]');
  ok(B.ev('verbMode') === 'infinitives' && !$('.ph-persons'), 'infinitives: no persons to choose');
  tap('[data-ph-mode="conjugations"]');
  ok(B.ev('verbMode') === 'conjugations' && $$('.ph-persons [data-ph-person]').length === 6, 'conjugations: its six persons');
  tap('[data-ph-person="voi"]');
  ok(!B.ev("activePersons().includes('voi')") && $('[data-ph-person="voi"]').getAttribute('aria-pressed') === 'false', 'one put aside');
  tap('[data-ph-set="sing"]');
  ok(B.ev("activePersons().join()") === 'io,tu,lui', 'singular: the three at once');
  tap('[data-ph-person="io"]'); tap('[data-ph-person="tu"]'); tap('[data-ph-person="lui"]');
  ok(B.ev("activePersons().join()") === 'lui' && /Keep at least one/.test(text('.ph-hint')), `the last one stays, and it says why (${text('.ph-hint')})`);
  await back();
  ok(B.ev('subject') === 'nouns' && hash() === '#/sostantivi', 'Back: the section before');
  for (const s of B.ev("FAMILIES[0].sections.concat(FAMILIES[1].sections)")) { B.ev(`applySubject('${s}'); showSetup()`); if (!($$('.ph-topic').length === B.ev('THEMES.length') && B.errors.length === 0)) ok(false, `${s}: every topic a row`); }
  ok($$('.ph-group').length > 1, 'every section draws, its groups with headings');
  quiet('the sections');

  // ---- Finding a word ----
  B = boot(SAVED, phone());
  tap('[data-ph="cerca"]');
  const type = w => { B.ev('phFound = ""'); for (const ch of w) B.ev(`kbType(${JSON.stringify(ch)})`); }, hits = () => $$('.ph-hit .ph-row-name').map(e => e.textContent);
  ok(sheet() === 'find' && hash() === '#/cerca' && $('#container').dataset.find === '1', 'the glass opens Find a word, on Il Mazzo’s keys');
  type('grond');
  ok(hits().join() === 'la grondaia' && /the gutter/.test(text('.ph-hit')) && /Ristrutturazione/.test(text('.ph-hit')), `by the start of its Italian, article or not (${text('.ph-hit')})`);
  type('la casa'); ok(hits()[0] === 'la casa', 'with its article too: the word itself first');
  type('citta'); ok(hits().includes('la città'), 'without its accent');
  type('gutter'); ok(hits().includes('la grondaia'), 'by its English');
  type('tempo'); ok($$('.ph-hit').some(b => /^TempoTimeNouns$/.test(b.textContent)), 'and a topic, by its name');
  type('zzqq'); ok(hits().length === 0 && /Nothing in Il Mazzo/.test(text('.ph-find-list')), 'or says there is none');
  type('<img src=x>'); ok(!$('.ph-find img') && /<img src=x>/.test(text('.ph-find-text')), 'what you type is only text');
  B.ev("kbType('del')");
  ok(text('.ph-find-text').startsWith('<img src=x') && !text('.ph-find-text').startsWith('<img src=x>'), '⌫ takes a letter back');
  type('grond');
  B.ev("kbPress('go')");
  ok(sheet() === 'topic' && B.ev('mapOpen') === 'ristrutturazione' && $('.ph-word.open').dataset !== undefined && /la grondaia/.test(text('.ph-word.open')) && !$('#container').dataset.find, 'the → key (or a tap) opens its topic at the word');
  await back();
  ok(hash() === '#/oggi' && sheet() === null, 'Back: where you were, not the search again');
  quiet('search');

  // ---- Progress, Stories, Settings ----
  tab('me');
  ok(hash() === '#/italiano' && text('.ph-h') === 'Il mio italiano' && text('.ph-big b') === B.ev('itFmt(italianoStats().say)') && $$('.ph-fig').length === 3, 'Progress: Il mio italiano, the words you can say first');
  tap('[data-ph-italiano="gram"]');
  ok($('#italiano-panel') && hash() === '#/italiano/gram', 'a figure opens its own view');
  await back();
  ok(!$('#italiano-panel') && hash() === '#/italiano' && $('#container').dataset.tab === 'me', 'and Back closes it');
  tab('stories');
  ok(B.ev('subject') === 'racconti' && /^#\/racconti\//.test(hash()) && $('.rc-home') && text('.ph-h') === 'Stories', 'Stories: the stories’ page');
  tab('cards');
  ok(B.ev('subject') === 'nouns' && hash() === '#/sostantivi', 'Cards again: the section you were on');
  tab('today');
  B.ev("raccontiSave(RACCONTI_READ_KEY, { lista: { p: 6, done: false, at: Date.now() } }); renderPhone()");
  ok(/La lista di RosaParagraph \d+ of 50/.test(text('[data-ph="story"]')), `a story half read is on Today (${text('[data-ph="story"]')})`);
  tap('[data-ph="story"]');
  ok(B.ev('container.dataset.view') === 'racconto' && hash() === '#/racconti/lista/leggi', 'and opens at its page');
  await settle(() => tap('#rc-back'));
  ok(hash() === '#/oggi' && $('#container').dataset.tab === 'today', 'its ‹ comes back to Today');
  tap('[data-ph="impostazioni"]');
  ok(sheet() === 'impostazioni' && /Back up my progress/.test(text('.ph-sheet')) && !/Sign out/.test(text('.ph-sheet')), 'Settings: what there is to set');
  await settle(() => tap('.ph-scrim'));
  ok(sheet() === null && hash() === '#/oggi', 'a tap beside a sheet closes it');

  // ---- Progress arriving from another device waits for a sheet to close ----
  tab('cards');
  tap('[data-ph-topic="casa"]');
  const drawn = $('.ph-sheet');
  B.ev('redrawSetup()');
  ok($('.ph-sheet') === drawn && B.ev('mapOpen') === 'casa', 'a redraw that isn’t yours leaves an open sheet alone');
  await settle(() => tap('.ph-sheet [data-ph="close"]'));
  quiet('the rest');

  // ---- The Italian it uses is explained, as everywhere (a press and hold) ----
  const unexplained = [];
  const look = () => $$('#ph [data-gloss], #ph-tabs [data-gloss], #ph-over [data-gloss]').forEach(el => { if (!B.ev(`!!GLOSS[${JSON.stringify(el.dataset.gloss)}]`)) unexplained.push(el.dataset.gloss); });
  for (const [t, s] of [['today', null], ['me', null], ['cards', null], ['cards', 'mano'], ['today', 'sezioni'], ['today', 'impostazioni']]) { B.ev(`phTab = '${t}'; phSheet = ${s ? `'${s}'` : 'null'}; renderPhone()`); look(); }
  B.ev("phSheet = null; applySubject('presente'); verbMode = 'conjugations'; showSetup()"); look();
  ok(unexplained.length === 0, `every Italian label on these pages has its slip (${[...new Set(unexplained)].join(', ') || 'none missing'})`);

  // ---- Links ----
  B = boot(SAVED, phone(undefined, '#/sostantivi/casa'));
  ok(sheet() === 'topic' && $('#container').dataset.tab === 'cards' && hash() === '#/sostantivi/casa', 'a link to a topic: its sheet, over its section');
  B = boot(SAVED, phone(undefined, '#/mano'));
  ok(sheet() === 'mano' && hash() === '#/mano', 'to your hand');
  await back();
  ok(sheet() === null && hash() === '#/oggi', 'with the page under it as the step back');
  B = boot(SAVED, phone(undefined, '#/italiano/week'));
  ok($('#italiano-panel') && $('#container').dataset.tab === 'me', 'to a view of Il mio italiano: over Progress');
  B = boot(SAVED, phone(undefined, '#/percorso'));
  ok($('#pc-sheet') && $('#container').dataset.tab === 'today', 'to the path: over Today');
  quiet('links');

  // ---- A first day ----
  B = boot({}, phone());
  ok(text('#ph .pale h2') === 'Your first words' && !$('#ph .prog-card') && $$('#ph .tile').length === 2 && !$('.pale-more'), `nothing practised yet: where to begin (${text('#ph .pale')})`);
  tap('#ph .pale .pale-go');
  ok($('#pc-sheet') && hash() === '#/percorso', 'Begin: the path');
  quiet('a first day');
  done();
})();
