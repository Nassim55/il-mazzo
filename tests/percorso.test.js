// Il percorso (Dec 2026): stages, each passed when every card in it is known English → Italian, none ever locked. Stage
// 1 is the 100 commonest nouns; 2 the 50 commonest regular verbs, each pattern among them, every form; 3 the 25
// commonest irregulars, every form. Since Dec 13 (Nassim chose 2, Il mazzo, of the canvas "Il Mazzo — the path down the
// side") a deck of cards beside every section's page, not a page of its own: the stage open face up with its goals and
// the dark button, a passed stage or the one you're on slim, a later one face down; a goal tapped shows its words
// beside the deck; a verb stage's lesson takes the section's place. Narrower than 1360px a ring in the corner opens the
// deck as a sheet. Never in a round, and a round started here comes back to the page it was started from. The path
// keeps nothing of its own.
const { boot, ok, done } = require('./harness');

(async () => {
  const B = boot({ 'flipcards-subject': 'adjectives' });
  const { d, ev, w } = B;
  const view = () => d.querySelector('.container').dataset.view;
  const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const deck = () => d.getElementById('pc-deck');
  const inDeck = sel => d.querySelector(`#pc-deck ${sel}`);
  const top = () => inDeck('.pc-top');
  const cta = () => inDeck('.pc-top .pc-cta');
  const goal = k => inDeck(`.pc-g[data-pc-goal="${k}"]`);
  const fly = () => d.getElementById('pc-fly');
  const sheet = () => d.getElementById('pc-sheet');
  const lesson = () => d.querySelector('.pc-lesson-page');
  const knowIt = (subj, keys) => ev(`(() => {
    const k = SUBJECTS[${JSON.stringify(subj)}].statsKeys['en-it'];
    const st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
    for (const key of ${JSON.stringify(keys)}) { st[key] = { seen: 10, wrong: 0 }; srs[key] = { h: '1111111111', b: 3, rd: 3 }; }
    localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs));
  })()`);
  const redraw = () => ev('showSetup()');
  // A page closed or a round left steps back in the history: jsdom's steps arrive a task or two later
  const popped = () => new Promise(r => w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }));
  const esci = async () => { const p = popped(); d.getElementById('change-btn').click(); await p; };
  const key = k => d.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));

  // ---- What each stage asks ----
  ok(JSON.stringify(ev('PC_NOUNS')) === JSON.stringify(ev('NOUN_FREQUENCY_ORDER.slice(0, 100)')), 'stage 1: the 100 commonest nouns');
  const reg = ev('PC_REG'), groups = ev('PC_REG.map(v => pcVerbGroup(PC_VERB.get(v)))');
  ok(reg.length === 50 && new Set(reg).size === 50 && ['are', 'ere', 'ire', 'isc'].every(g => groups.includes(g)) && ev('PC_REG.every(v => VERB_FREQUENCY_ORDER.includes(v))'),
     `stage 2: 50 regular verbs, every pattern among them (-are ${groups.filter(g => g === 'are').length}, -ere ${groups.filter(g => g === 'ere').length}, -ire ${groups.filter(g => g === 'ire').length}, -isc- ${groups.filter(g => g === 'isc').length})`);
  ok(JSON.stringify(ev('PC_IRR')) === JSON.stringify(ev('IRREG_FREQUENCY_ORDER.slice(0, 25)')) && ev('PC_IRR[0]') === 'essere', 'stage 3: the 25 commonest irregulars, essere first');
  ok(JSON.stringify(ev('pcStates().map(s => s.total)')) === '[100,350,175]' && JSON.stringify(ev('pcStates().map(s => s.total)')) === JSON.stringify(ev("PC_STAGES.map(s => pcCards(s.key).length)")),
     'cards to know: 100 nouns; 50 infinitives and 300 forms; 25 and 150');
  ok(JSON.stringify(ev("pcGoals('nomi').map(g => g.cards.length)")) === '[20,20,20,20,20]'
     && JSON.stringify(ev("pcGoals('regolari').map(g => g.key)")) === '["inf","are","ere","ire","isc"]'
     && JSON.stringify(ev("pcGoals('irregolari').map(g => g.key)")) === '["inf","b0","b1","b2","b3","b4"]',
     'goals: the nouns in twenties; the infinitives, then the forms by pattern (regular) or in fives (irregular)');

  // ---- Beside every page, not a page of its own ----
  ok(!d.getElementById('path-go') && !d.getElementById('percorso-page'), 'no longer in the section menu, nor a page');
  ok(!!deck() && deck().closest('.pc-root') && d.querySelector('.container').dataset.deck === 'side' && view() === 'setup' && ev('subject') === 'adjectives',
     'the deck beside the section\'s page (Aggettivi)');
  ok(!!d.querySelector('#pc-root .pc-ring-btn') && /Tappa 1, 0%/.test(d.querySelector('#pc-root .pc-ring-btn').getAttribute('aria-label')), 'and the ring, for narrower windows: Tappa 1, 0%');

  // ---- The deck ----
  ok(/Tappa 1, I primi 100 nomi/.test(top().getAttribute('aria-label')) && /Tappa 1 · 0\/100/.test(text(top())) && !!inDeck('.pc-facedown[data-pc-stage="regolari"]') && !!inDeck('.pc-facedown[data-pc-stage="irregolari"]'),
     'stage 1 face up; stages 2 and 3 face down, ahead');
  ok(d.querySelectorAll('#pc-deck .pc-top .pc-g').length === 5 && goal('b0').classList.contains('on') && /I nomi 1–20/.test(text(goal('b0'))) && /20 left/.test(text(goal('b0'))),
     'its five goals, the first picked: I nomi 1–20, 20 left');
  ok(cta().textContent === 'Start · I nomi 1–20' && !!inDeck('.pc-altre'), 'the dark button, Start; Altre tappe at the foot');
  inDeck('.pc-altre').click();
  ok(/when they’re written/.test(text(deck())) && inDeck('.pc-altre').getAttribute('aria-expanded') === 'true', 'Altre tappe: more stages to come');

  // ---- A goal's words, beside the deck ----
  goal('b0').click();
  ok(!!fly() && fly().querySelectorAll('.pc-wchip').length === 20 && /l'anno/.test(text(fly())) && goal('b0').getAttribute('aria-expanded') === 'true' && d.activeElement === goal('b0'),
     'a goal tapped: its twenty nouns beside the deck, the focus kept on it');
  goal('b0').click();
  ok(!fly() && goal('b0').getAttribute('aria-expanded') === 'false', 'tapped again, they close');
  goal('b3').click();
  ok(/I nomi 61–80/.test(text(fly())) && goal('b3').classList.contains('on') && cta().textContent === 'Start · I nomi 61–80' && /Start · I nomi 61–80/.test(text(fly().querySelector('.pc-cta'))),
     'another goal: picked, its words, and the button follows');
  key('Escape');
  ok(!fly(), 'Escape puts the words away');
  goal('b3').click();
  d.querySelector('#game-area').click();
  ok(!fly(), 'and so does a click elsewhere on the page');

  // ---- Every section has it ----
  ev("applySubject('presente'); showSetup()");
  ok(!!deck() && goal('b3').classList.contains('on'), 'another section: the same deck, the goal picked remembered');
  ev("applySubject('adjectives'); showSetup()");

  // ---- A round of the goal, and back to the page ----
  ev("direction = 'it-en'; showSetup()");
  const handWas = ev('selectedNouns.size');
  cta().click();
  const nounRound = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'nouns' && ev('direction') === 'en-it' && nounRound.length === 20 && nounRound.every(k => ev('PC_NOUNS.slice(60, 80)').includes(k)),
     `Start: a round of the goal's twenty, English → Italian (${nounRound.slice(0, 4).join(', ')}…)`);
  ok(w.getComputedStyle(d.getElementById('pc-root')).display === 'none', 'never in a round');
  await esci();
  ok(view() === 'setup' && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi' && ev('direction') === 'it-en' && !!deck(),
     `Esci: back on Aggettivi, the direction as it was, the deck beside it (${w.location.hash})`);
  ok(ev('selectedNouns.size') === handWas, 'your hand is as it was');
  ev("direction = 'en-it'");

  knowIt('nouns', ev('PC_NOUNS.slice(0, 20)'));
  redraw();
  ok(goal('b0').classList.contains('done') && /✓/.test(text(goal('b0'))) && /Tappa 1 · 20\/100/.test(text(top())), 'the first twenty known: that goal ticked, 20 of 100');

  // ---- Stage 1 passed ----
  knowIt('nouns', ev('PC_NOUNS'));
  redraw();
  ok(!!inDeck('.pc-slim.pc-passed[data-pc-stage="nomi"]') && /Tappa 2, Il presente regolare/.test(top().getAttribute('aria-label')) && !!inDeck('.pc-facedown[data-pc-stage="irregolari"]'),
     'every noun known: stage 1 a slim card, passed; stage 2 face up');

  // ---- A verb stage: the lesson first, in the section's place ----
  ok(/5 steps/.test(text(inDeck('.pc-g-lesson'))) && cta().textContent === 'Begin with the lesson', 'stage 2 not started: La lezione first, and the button says begin with it');
  cta().click();
  ok(!!lesson() && d.querySelector('.container').dataset.page === 'percorso' && w.location.hash === '#/percorso/regolari/lezione' && /1 of 5/.test(text(lesson())) && /The infinitive/.test(text(lesson())),
     'the lesson in the section\'s place: the infinitive first');
  ok(d.title === 'Il Mazzo · La lezione' && /read/.test(text(inDeck('.pc-g-lesson'))), 'its title, and the deck marks it read');
  ok(!!deck() && inDeck('.pc-g-lesson').getAttribute('aria-current') === 'page' && /read/.test(text(inDeck('.pc-g-lesson'))) && /Back to Aggettivi/.test(text(lesson().querySelector('.pc-back'))),
     'the deck still beside it, its lesson row current; the way back names the section');
  const next = () => lesson().querySelector('.pc-lesson-nav .pc-cta');
  next().click();
  ok(/2 of 5/.test(text(lesson())) && /Who is doing it/.test(text(lesson())), 'Next: who is doing it');
  next().click();
  ok(!!lesson().querySelector('.pc-chart .endings'), 'the endings: Le regole\'s own chart');
  next().click();
  ok(lesson().querySelectorAll('.pc-conj').length === 4 && ['parlo', 'prendo', 'sento', 'capisco'].every(f => text(lesson()).includes(f)), 'four models, one per pattern, capire among them');
  next().click();
  const reveal = lesson().querySelector('[data-pc-reveal]');
  reveal.click();
  ok(reveal.classList.contains('shown') && /5 of 5/.test(text(lesson())) && next().dataset.pcPlay === 'regolari:inf', 'your turn: a tap shows the form; the last step starts the infinitives');
  let back = popped();
  lesson().querySelector('.pc-back').click();
  await back;
  ok(!lesson() && view() === 'setup' && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi' && !d.querySelector('.container').dataset.page && d.title === `Il Mazzo · ${ev('SUBJECTS.adjectives.title')}`,
     `back from the lesson to Aggettivi, its title too (${w.location.hash}, ${d.title})`);
  ok(cta().textContent === 'Start · Gli infiniti', 'the lesson read: the button starts the infinitives');

  inDeck('.pc-g-lesson').click();
  for (let i = 0; i < 4 && lesson(); i++) if (!next().dataset.pcPlay) next().click();
  back = popped();
  next().click();
  await back;   // the lesson steps back first; the round's address follows
  const infs = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'presente' && ev('verbMode') === 'infinitives' && infs.length === 10 && infs.every(k => ev('PC_REG').includes(k)) && ev('deck.every(c => !c.person)'),
     'Start with the infinitives: ten of the stage\'s verbs, in Presente, no forms');
  await esci();
  ok(view() === 'setup' && ev('subject') === 'adjectives' && !lesson() && w.location.hash === '#/aggettivi' && ev('verbMode') === 'conjugations', `Esci: Aggettivi again, Presente's mode as it was (${w.location.hash})`);

  goal('are').click();
  fly().querySelector('.pc-cta').click();
  const forms = ev('deck.map(c => c.noun + "|" + c.person)');
  ok(view() === 'game' && !fly() && ev('verbMode') === 'conjugations' && forms.length === 30 && new Set(ev('deck.map(c => c.noun)')).size === 5
     && ev("deck.every(c => PC_REG.includes(c.noun) && pcVerbGroup(PC_VERB.get(c.noun)) === 'are' && c.person)"),
     `I verbi in -are, from its words: five -are verbs, all six persons each (${forms.slice(0, 3).join(', ')}…)`);
  await new Promise(r => { w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }); w.history.back(); });
  ok(view() === 'setup' && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi', `the browser's Back from a round: Aggettivi again (${w.location.hash})`);

  // ---- Stage 2 needs every form too ----
  knowIt('verbs', ev('PC_REG'));
  redraw();
  ok(/Tappa 2, Il presente regolare/.test(top().getAttribute('aria-label')) && goal('inf').classList.contains('done') && /14%/.test(text(top().querySelector('.pc-dial-big'))), 'every infinitive known is 50 of 350: 14%, not passed yet');
  knowIt('forme', ev("pcCards('regolari').filter(([s]) => s === 'forme').map(([, k]) => k)"));
  redraw();
  ok(!!inDeck('.pc-slim.pc-passed[data-pc-stage="regolari"]') && /Tappa 3, Il presente irregolare/.test(top().getAttribute('aria-label')), 'every form known too: stage 2 passed, stage 3 face up');

  // ---- Every stage stays open ----
  inDeck('.pc-slim[data-pc-stage="nomi"]').click();
  ok(/Tappa 1/.test(top().getAttribute('aria-label')) && /Practise any twenty again/.test(text(top())) && cta().textContent === 'Practise again' && !!inDeck('.pc-slim[data-pc-stage="irregolari"]') && /here/.test(text(inDeck('.pc-slim[data-pc-stage="irregolari"]'))),
     'a passed stage opens again, to practise; the one you\'re on folds to a slim card, marked here');
  inDeck('.pc-slim[data-pc-stage="irregolari"]').click();
  ok(/Tappa 3/.test(top().getAttribute('aria-label')) && /4 steps/.test(text(inDeck('.pc-g-lesson'))) && d.querySelectorAll('#pc-deck .pc-top .pc-g[data-pc-goal]').length === 6, 'stage 3: its own lesson, the infinitives, then the verbs in fives');
  goal('b0').click();
  ok(fly().querySelectorAll('.pc-vrow').length === 5 && fly().querySelectorAll('.pc-sqs .pc-sq').length === 30 && /essere/.test(text(fly())) && /Six squares a verb/.test(text(fly())), 'a five: each verb with a square a form');
  goal('b0').click();

  // ---- Tucked away ----
  inDeck('.pc-tuck').click();
  ok(!deck() && !!d.querySelector('#pc-root .pc-spine') && d.querySelector('.container').dataset.deck === 'spine' && d.activeElement === d.querySelector('.pc-spine'), '‹ tucks the deck into a spine');
  ev("applySubject('nouns'); showSetup()");
  ok(!!d.querySelector('#pc-root .pc-spine') && !deck(), 'and it stays tucked from section to section');
  d.querySelector('#pc-root .pc-spine').click();
  ok(!!deck() && d.querySelector('.container').dataset.deck === 'side', 'the spine brings it back');

  // ---- Narrower: the ring and its sheet ----
  ok(w.location.hash === '#/sostantivi', `on Sostantivi (${w.location.hash})`);
  d.querySelector('#pc-root .pc-ring-btn').click();
  ok(!!sheet() && sheet().getAttribute('aria-modal') === 'true' && w.location.hash === '#/percorso' && !!sheet().querySelector('.pc-top') && sheet().contains(d.activeElement),
     `the ring opens the deck as a sheet, with an address of its own (${w.location.hash})`);
  sheet().querySelector('.pc-g[data-pc-goal="b1"]').click();
  ok(!!sheet().querySelector('.pc-inwords') && sheet().querySelectorAll('.pc-inwords .pc-vrow').length === 5 && !fly() && d.activeElement === sheet().querySelector('.pc-g[data-pc-goal="b1"]'),
     'in the sheet a goal opens its words under it');
  sheet().querySelector('.pc-slim[data-pc-stage="nomi"]').click();
  ok(w.location.hash === '#/percorso/nomi' && /Tappa 1/.test(text(sheet().querySelector('.pc-top-k'))), `another stage in the sheet: its address (${w.location.hash})`);
  back = popped();
  sheet().querySelector('.pc-x').click();
  await back;
  ok(!sheet() && w.location.hash === '#/sostantivi' && d.activeElement === d.querySelector('#pc-root .pc-ring-btn'), `× closes it, a step back (${w.location.hash})`);
  d.querySelector('#pc-root .pc-ring-btn').click();
  await new Promise(r => { w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }); w.history.back(); });
  ok(!sheet() && w.location.hash === '#/sostantivi', 'and so does the browser\'s Back');
  d.querySelector('#pc-root .pc-ring-btn').click();
  back = popped();
  sheet().querySelector('.pc-top .pc-cta').click();
  await back;
  ok(view() === 'game' && !sheet() && ev('subject') === 'nouns', 'a round from the sheet: the sheet goes');
  await esci();
  ok(view() === 'setup' && !sheet() && w.location.hash === '#/sostantivi', `Esci: the page again, the sheet closed (${w.location.hash})`);

  // ---- The addresses ----
  ok(ev("parseRoute('#/percorso').page") === 'percorso' && ev("parseRoute('#/percorso/regolari').view") === 'regolari' && ev("parseRoute('#/percorso/regolari/lezione').lesson") === true
     && !ev("parseRoute('#/percorso/nowhere').view") && !ev("parseRoute('#/percorso/nomi/lezione').lesson"),
     'its addresses read back (and Tappa 1 has no lesson)');
  const L = boot({ 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso/irregolari/lezione'));
  ok(L.d.querySelector('.container').dataset.page === 'percorso' && /Why irregular/.test(L.d.querySelector('.pc-lesson-page').textContent) && !!L.d.getElementById('pc-deck'), 'a link to a lesson opens it, the deck beside it');
  const S = boot({ 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso'));
  ok(!!S.d.getElementById('pc-sheet') && S.w.location.hash === '#/percorso' && S.d.querySelector('.container').dataset.view === 'setup', 'a link to the path opens its sheet, where the window is narrow');

  // ---- Italian marked, nothing kept of its own ----
  d.querySelector('#pc-root .pc-ring-btn').click();
  const marks = [...d.querySelectorAll('#pc-root [data-gloss]')].map(e => e.dataset.gloss);
  ok(marks.length >= 6 && marks.every(k => ev(`!!GLOSS[${JSON.stringify(k)}]`)), `every Italian mark has an entry (${[...new Set(marks)].join(', ')})`);
  ok(!Object.keys(ev('Object.fromEntries(Object.entries(localStorage))')).some(k => /percorso/i.test(k)), 'the path keeps nothing of its own');
  ok(B.errors.length === 0 && B.warns.length === 0 && L.errors.length === 0 && S.errors.length === 0, 'no errors or warnings');
  done();
})();
