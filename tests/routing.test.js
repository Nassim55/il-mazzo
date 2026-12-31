// The address (Dec 2026, Nassim: a link to something specific, and the browser's Back button). The hash says where
// you are — #/sostantivi, #/sostantivi/in-citta (a topic open), #/racconti/lista/leggi (reading), …/regole,
// #/italiano/week, …/giro (a round) — so a link opens there and Back goes back. Opening a page over another, or going
// to another section, is a step in the history; a topic, a story, a tab or the reader's language only rewrites the
// address; closing a page goes back the step that opened it. A round can't be rebuilt from an address: its page instead.
const { boot, ok, done } = require('./harness');

const view = B => B.d.querySelector('.container').dataset.view;
const hash = B => B.w.location.hash;
const len = B => B.w.history.length;
const parent = B => (B.w.history.state || {}).mazzoParent || null;
// jsdom's history steps arrive a task or two later: wait for the popstate, not for a time
const popped = B => new Promise(r => B.w.addEventListener('popstate', () => B.w.setTimeout(r, 0), { once: true }));
const back = async B => { const p = popped(B); B.w.history.back(); await p; };
const forward = async B => { const p = popped(B); B.w.history.forward(); await p; };
const pops = (B, n) => new Promise(r => { let k = 0; B.w.addEventListener('popstate', function f() { if (++k < n) return; B.w.removeEventListener('popstate', f); B.w.setTimeout(r, 0); }); });
const after = async (B, fn) => { const p = popped(B); fn(); await p; };   // an app action that steps back itself
const at = h => w => w.history.replaceState(null, '', h);   // a boot that opens a link
const chooseSection = (B, s) => { B.d.getElementById('section-pill').click(); B.d.querySelector(`#subject-toggle [data-subject="${s}"], [data-go="${s}"]`).click(); };
const openTopic = (B, t) => B.d.querySelector(`.map-row[data-topic="${t}"] .map-head`).click();

(async () => {
  // ---- The names ----
  let B = boot({ 'flipcards-subject': 'nouns' });
  ok(hash(B) === '#/sostantivi' && len(B) === 1 && B.w.history.state === null && B.d.title === 'Memento Vocabula · Nouns',
     `a plain start: the last section's page, written into the address (${hash(B)}), no step added`);
  const sections = B.ev('FAMILIES.flatMap(f => f.sections)'), slugs = sections.map(s => B.ev(`ROUTE_SLUG[${JSON.stringify(s)}]`));
  ok(slugs.every(Boolean) && new Set(slugs).size === slugs.length && slugs.every(x => /^[a-z-]+$/.test(x)),
     `every section in the menus has its own address (${slugs.join(', ')})`);
  ok(sections.every(s => B.ev(`parseRoute(routeHash({ s: ${JSON.stringify(s)} })).s`) === s), 'each address reads back as its section');
  const clash = B.ev(`Object.values(SUBJECTS).flatMap(c => (c.themes || []).map(t => t.key)).concat(RACCONTI.map(s => s.id)).filter(k => ROUTE_PAGES.includes(k) || k === 'italiano')`);
  ok(clash.length === 0, 'no topic or story is called like a page (giro, regole, leggi…)');
  ok(!slugs.includes('scene') && !slugs.includes('percorso') && !slugs.includes('italiano'), 'no section is called like a page of its own (scene, percorso, italiano)');
  ok(B.ev("parseRoute('#/nouns').s") === 'nouns' && B.ev("parseRoute('#/verbs').s") === 'presente' && B.ev("parseRoute('#/Sostantivi').s") === 'nouns'
     && B.ev("parseRoute('#/nowhere')") === null && B.ev("parseRoute('#/sostantivi/no-such-topic').item") === null && B.ev("parseRoute('#/numeri/in-citta').item") === null,
     'section keys work too, retired ones lead to Present tense; an unknown section or a topic the section lacks names nothing');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings');

  // ---- Sections and topics ----
  openTopic(B, 'in-citta');
  ok(hash(B) === '#/sostantivi/in-citta' && len(B) === 1, `a topic opened: the address says so (${hash(B)}), no step added`);
  chooseSection(B, 'presente');
  ok(hash(B) === '#/presente' && len(B) === 2 && B.ev('subject') === 'presente', 'another section from the menu: a step (#/presente)');
  await back(B);
  ok(B.ev('subject') === 'nouns' && B.ev('mapOpen') === 'in-citta' && B.d.querySelector('#map-panel .endings-title') && hash(B) === '#/sostantivi/in-citta',
     'Back: Nouns again, its topic still open');
  await forward(B);
  ok(B.ev('subject') === 'presente' && hash(B) === '#/presente', 'Forward: Present tense');
  await back(B);
  openTopic(B, 'in-citta');
  ok(hash(B) === '#/sostantivi' && B.ev('mapOpen') === null && len(B) === 2, 'the topic folded away: #/sostantivi, still no step');

  // ---- A round ----
  B.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
  B.d.getElementById('start-btn').click();
  ok(view(B) === 'game' && hash(B) === '#/sostantivi/giro' && parent(B) === '#/sostantivi', 'Start: a round, one step on (#/sostantivi/giro)');
  await back(B);
  ok(view(B) === 'setup' && hash(B) === '#/sostantivi' && B.ev('subject') === 'nouns', 'Back in a round: out of it, to the page it started from');
  const fwdAndBack = pops(B, 2);
  B.w.history.forward();
  await fwdAndBack;
  ok(view(B) === 'setup' && hash(B) === '#/sostantivi' && B.w.history.state === null,
     `Forward to a round already left: it can't be rebuilt, so the address steps straight back to the page (${hash(B)})`);
  B.d.getElementById('start-btn').click();
  const before = len(B);
  await after(B, () => B.d.getElementById('change-btn').click());
  ok(view(B) === 'setup' && hash(B) === '#/sostantivi' && len(B) === before && B.w.history.state === null,
     'Exit: back the step the round took (no new step, so Back never returns to it)');
  B.d.getElementById('start-btn').click();
  B.ev('showComplete()');
  ok(view(B) === 'complete' && hash(B) === '#/sostantivi/giro' && parent(B) === '#/sostantivi', "a round's end: still the round's address");
  B.ev('startGame()');
  ok(view(B) === 'game' && hash(B) === '#/sostantivi/giro' && len(B) === before, 'Play again: the same step');
  await back(B);
  ok(view(B) === 'setup' && hash(B) === '#/sostantivi', 'Back from a played-again round: the page');

  // ---- A mixed round, across two sections ----
  B.ev("selectedNouns.add('casa'); updateReadout(); applySubject('adjectives'); showSetup(); topicsIn([THEMES[0].key]); updateReadout();");
  ok(hash(B) === '#/aggettivi', 'Adjectives');
  B.ev('startHand()');
  ok(B.ev('reviewMode') && view(B) === 'game' && hash(B) === '#/aggettivi/giro', 'a mixed round: the address of the section it returns to');
  B.ev("setCardContext('nouns')");
  B.ev('syncRoute()');
  ok(hash(B) === '#/aggettivi/giro', "…whichever section the card on screen comes from");
  await back(B);
  ok(view(B) === 'setup' && B.ev('subject') === 'adjectives' && !B.ev('reviewMode') && hash(B) === '#/aggettivi', 'Back: Adjectives again');
  B.ev('clearHand(); updateReadout();');

  // ---- Le regole ----
  B.ev("applySubject('nouns'); showSetup();");
  const n0 = len(B);
  B.d.getElementById('rules-btn').click();
  ok(!B.d.getElementById('chart-overlay').hidden && hash(B) === '#/sostantivi/regole' && len(B) === n0 + 1, 'The rules: a step (#/sostantivi/regole)');
  await after(B, () => B.d.getElementById('chart-close').click());
  ok(B.d.getElementById('chart-overlay').hidden && hash(B) === '#/sostantivi' && len(B) === n0 + 1, '× closes it: back the step it took');
  B.d.getElementById('rules-btn').click();
  await back(B);
  ok(B.d.getElementById('chart-overlay').hidden && hash(B) === '#/sostantivi' && B.d.activeElement === B.d.getElementById('rules-btn'), 'Back closes it too, the focus on its button');

  // ---- Il mio italiano ----
  B.ev("openItaliano('week')");
  ok(B.d.getElementById('italiano-panel') && hash(B) === '#/italiano/week' && parent(B) === '#/sostantivi', 'My Italian: a step (#/italiano/week)');
  B.d.querySelector('#italiano-panel [data-it-view="gram"]').click();
  ok(hash(B) === '#/italiano/gram' && parent(B) === '#/sostantivi', 'another tab: the address follows, no step');
  await back(B);
  ok(!B.d.getElementById('italiano-panel') && hash(B) === '#/sostantivi', 'Back closes it');
  B.ev("openItaliano('cover')");
  await after(B, () => B.d.getElementById('it-close').click());
  ok(!B.d.getElementById('italiano-panel') && hash(B) === '#/sostantivi' && B.w.history.state === null, '× too, back the step it took');

  // ---- Le scene (Dec 12 2026): a page in a section's place (#/scene), a picture over it (#/scene/cucina) ----
  chooseSection(B, 'nouns');
  const sceneTyped = popped(B);
  B.w.location.hash = '#/scene';   // its page has no place in the menu since Dec 19 2026: only its address (the path opens the picture itself)
  await sceneTyped;
  ok(hash(B) === '#/scene' && B.d.title === 'Memento Vocabula · Scenes', 'Scenes: #/scene');
  B.d.querySelector('[data-scene-open="cucina"]').click();
  ok(view(B) === 'scena' && hash(B) === '#/scene/cucina' && parent(B) === '#/scene', 'a picture: a step over it (#/scene/cucina)');
  await back(B);
  ok(view(B) === 'setup' && hash(B) === '#/scene' && B.ev('sceneOn') && !B.ev('scenePlay'), 'Back: Scenes again');
  await forward(B);
  ok(view(B) === 'scena' && hash(B) === '#/scene/cucina', 'Forward: the picture again');
  await after(B, () => B.d.getElementById('sc-exit').click());
  ok(view(B) === 'setup' && hash(B) === '#/scene', 'Exit: back the step it took');
  chooseSection(B, 'nouns');
  ok(!B.ev('sceneOn') && hash(B) === '#/sostantivi', 'a section from the menu leaves it');

  // ---- Racconti ----
  chooseSection(B, 'racconti');
  const first = B.ev('RACCONTI[0].id'), second = B.ev('RACCONTI[1].id');
  ok(view(B) === 'setup' && /^#\/racconti\/[a-z-]+$/.test(hash(B)), `Stories: the story open beside the list (${hash(B)})`);
  const r0 = len(B);
  B.d.querySelector(`[data-rc-row="${second}"]`).click();
  ok(hash(B) === `#/racconti/${second}` && len(B) === r0, 'another story chosen: the address, no step');
  B.d.querySelector(`#map-panel [data-open="${second}"]`).click();
  ok(view(B) === 'racconto' && hash(B) === `#/racconti/${second}/leggi` && len(B) === r0 + 1, 'Leggi: the reader, a step (…/leggi)');
  B.d.querySelector('.rc-mode [data-mode="en"]').click();
  ok(B.ev('raccontoState.mode') === 'en' && hash(B) === `#/racconti/${second}/scrivi` && len(B) === r0 + 1, 'English, to write it back: …/scrivi, no step');
  await back(B);
  ok(view(B) === 'setup' && B.ev('subject') === 'racconti' && hash(B) === `#/racconti/${second}`, 'Back: the stories, that one still open');
  await forward(B);
  ok(view(B) === 'racconto' && B.ev('raccontoState.s.id') === second && B.ev('raccontoState.mode') === 'en', 'Forward: writing it again');
  B.d.querySelector('.rc-mode [data-mode="it"]').click();
  await after(B, () => B.d.getElementById('rc-back').click());
  ok(view(B) === 'setup' && hash(B) === `#/racconti/${second}` && len(B) === r0 + 1, '‹ Indice: back the step the reader took');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings along the way');

  // ---- A hash typed into the address bar ----
  const typed = popped(B);
  B.w.location.hash = '#/possessivi';
  await typed;
  ok(B.ev('subject') === 'determiners' && view(B) === 'setup' && hash(B) === '#/mio-questo-alcuni', 'a hash typed in (an old one, from before the sections were joined): the section it is in now');
  const typed2 = popped(B);
  B.w.location.hash = '#/somewhere-else';
  await typed2;
  ok(B.ev('subject') === 'determiners' && hash(B) === '#/mio-questo-alcuni', 'one that names nothing: you stay, and the address says where');

  // ---- Links ----
  const topic = B.ev("SUBJECTS.prepositions.themes[2].key");
  let L = boot({ 'flipcards-subject': 'nouns' }, at(`#/preposizioni/${topic}`));
  ok(L.ev('subject') === 'prepositions' && L.ev('mapOpen') === topic && L.d.querySelector('#map-panel .endings-title') && hash(L) === `#/preposizioni/${topic}` && len(L) === 1,
     'a link to a topic: its section, the topic open');
  ok(L.w.localStorage.getItem('flipcards-subject') === 'prepositions', '…remembered as the last section, as choosing it from the menu is');
  L = boot({ 'flipcards-subject': 'nouns' }, at(`#/racconti/${first}/leggi`));
  ok(view(L) === 'racconto' && L.ev('raccontoState.s.id') === first && L.ev('raccontoState.mode') === 'it' && hash(L) === `#/racconti/${first}/leggi`, 'a link to a story: the reader');
  ok(len(L) === 2 && parent(L) === `#/racconti/${first}`, '…with the stories as the step before it');
  await back(L);
  ok(view(L) === 'setup' && L.ev('subject') === 'racconti' && hash(L) === `#/racconti/${first}`, 'so Back stays in the app: the stories, that one open');
  L = boot({ 'flipcards-subject': 'adjectives', 'mazzo-racconti-read-v1': JSON.stringify({ [first]: { p: 3, at: 1 } }) }, at(`#/racconti/${first}/leggi`));
  ok(L.ev('raccontoState.p') === 3, 'reading opens where Continua would (¶ 3)');
  L = boot({ 'flipcards-subject': 'nouns' }, at(`#/racconti/${first}/scrivi`));
  ok(view(L) === 'racconto' && L.ev('raccontoState.mode') === 'en' && !L.d.querySelector('#rcw-strip, .is-now'), 'a link to write it back: the English, nothing chosen');
  L = boot({ 'flipcards-subject': 'nouns' }, at('#/sostantivi/casa/regole'));
  ok(!L.d.getElementById('chart-overlay').hidden && L.ev('mapOpen') === 'casa' && hash(L) === '#/sostantivi/casa/regole' && len(L) === 2, 'a link to The rules: open, over its topic');
  L = boot({ 'flipcards-subject': 'racconti' }, at('#/racconti/regole'));
  ok(!L.d.querySelector('#chart-overlay:not([hidden])') && hash(L) === `#/racconti/${L.ev('raccontiOpen')}` && len(L) === 1, 'The rules where a section has none: just its page');
  L = boot({ 'flipcards-subject': 'pronomi' }, at('#/italiano/gram'));
  ok(L.d.getElementById('italiano-panel') && L.d.getElementById('it-view').dataset.view === 'gram' && L.ev('subject') === 'pronouns' && parent(L) === '#/pronomi',
     'a link to My Italian: that view, over the last section');
  L = boot({ 'flipcards-subject': 'nouns' }, at('#/numeri/giro'));
  ok(view(L) === 'setup' && L.ev('subject') === 'numeri' && hash(L) === '#/numeri' && len(L) === 1, 'a link to a round: its page (a round is not kept in an address)');
  L = boot({ 'flipcards-subject': 'avverbi' }, at('#/nowhere/at-all'));
  ok(L.ev('subject') === 'avverbi' && hash(L) === '#/avverbi', 'a link that names nothing: the last section, the address put right');
  L = boot({ 'flipcards-subject': 'nouns' }, at('#/verbs'));
  ok(L.ev('subject') === 'presente' && hash(L) === '#/presente', 'an old section: its successor');
  for (const [from, sec, to, topic] of [['#/questo-e-quello/quello', 'determiners', '#/mio-questo-alcuni/quello', 'quello'], ['#/al-contrario', 'pronouns', '#/pronomi', null], ['#/pronomi/ci', 'pronouns', '#/pronomi/ci', 'ci'],
                                     ['#/si-dice-cosi/ho-fame', 'expressions', '#/espressioni/ho-fame', 'ho-fame'], ['#/frasi/saluti', 'expressions', '#/espressioni/saluti', 'saluti']]) {
    L = boot({ 'flipcards-subject': 'nouns' }, at(from));
    ok(L.ev('subject') === sec && hash(L) === to && L.ev('mapOpen') === topic, `a link from before the grammar sections were joined: ${from} → ${to}`);
  }
  L = boot({ 'flipcards-subject': 'nouns' }, w => w.history.replaceState({ mazzoParent: '#/aggettivi' }, '', '#/aggettivi/regole'));
  ok(!L.d.getElementById('chart-overlay').hidden && parent(L) === '#/aggettivi' && len(L) === 1, 'a reload on The rules: its step back is still there, none added');
  ok(L.errors.length === 0 && L.warns.length === 0, 'no errors or warnings');

  // ---- Something open over a round or a story: Back closes it, and you stay (Dec 24 2026: it left the round) ----
  const O = boot({ 'flipcards-subject': 'nouns' }), shown = id => { const el = O.d.getElementById(id); return !!el && !el.hidden; };
  O.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
  O.d.getElementById('start-btn').click();
  O.d.getElementById('answer').value = O.ev('deck[0].italian');
  O.d.getElementById('submit').click(); O.d.getElementById('submit').click();
  const steps = len(O);
  O.d.getElementById('chart-btn').click();
  ok(shown('chart-overlay'), 'a round, its chart open over it');
  await back(O);
  ok(!shown('chart-overlay') && view(O) === 'game' && O.ev('index') === 1 && hash(O) === '#/sostantivi/giro' && parent(O) === '#/sostantivi' && len(O) === steps,
     'Back closes the chart: still in the round, on the same card, its step back still there');
  O.ev("openFocusModal('game')");
  await back(O);
  ok(!shown('focus-modal') && view(O) === 'game' && O.ev('index') === 1, 'Choose: the same');
  await back(O);
  ok(view(O) === 'setup' && hash(O) === '#/sostantivi', 'with nothing open, Back leaves the round');
  O.ev("applySubject('racconti'); showSetup(); openRacconto('lista', 0, null, 'en'); rcwOpenSheet([...rcwOccurs(raccontoById('lista')).keys()][0])");
  ok(shown('rcw-sheet') && hash(O) === '#/racconti/lista/scrivi', 'writing a story, a pattern explained over it');
  await back(O);
  ok(!shown('rcw-sheet') && view(O) === 'racconto' && hash(O) === '#/racconti/lista/scrivi', 'Back closes the explanation, not the story');
  ok(O.errors.length === 0, 'no errors');
  const N = boot({ 'flipcards-subject': 'prepositions', 'mazzo-chart-pinned-v1': '1' });
  N.ev("clearHand(); selectedNouns = new Set(['vado-a-roma', 'parlo-del-libro']); updateReadout();");
  N.d.getElementById('start-btn').click();
  ok(N.d.getElementById('chart-overlay').classList.contains('pinned') && view(N) === 'game', 'a chart pinned beside the round');
  await back(N);
  ok(view(N) === 'setup' && hash(N) === '#/preposizioni', 'is part of the round: Back leaves it');

  // ---- A spasso (a stand-in voice) ----
  const voice = w => {
    w.SpeechSynthesisUtterance = function (text) { this.text = text; };
    Object.defineProperty(w, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true }],
      cancel() {}, speak() {}, addEventListener() {}, speaking: false, pending: false } });
  };
  const S = boot({ 'flipcards-subject': 'nouns' }, voice);
  S.ev("clearHand(); topicsIn(['tempo']); updateReadout(); startPassive();");
  ok(view(S) === 'passive' && hash(S) === '#/sostantivi/a-spasso' && parent(S) === '#/sostantivi', 'Hands-free: a step (…/a-spasso)');
  await back(S);
  ok(view(S) === 'setup' && !S.ev('passive') && hash(S) === '#/sostantivi', 'Back stops it: the page');
  S.ev('startPassive()');
  await after(S, () => S.d.getElementById('passive-end').click());
  ok(view(S) === 'setup' && hash(S) === '#/sostantivi' && S.w.history.state === null, 'Exit: back the step it took');

  done();
})();
