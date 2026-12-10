// Il percorso (Dec 2026, Nassim chose 1a, A tappe, of the canvas "Il Mazzo — a learning path that never locks"): a page
// of its own in the section's place, first in the section menu. A line of stages, each passed when every card in it is
// known English → Italian, none ever locked: the stage you're on unfolds into its goals, a passed one folds up, a later
// one shows a ring a goal; beside it a card for the stage and Fill the gaps. Stage 1 is the 100 commonest nouns; 2 the 50
// commonest regular verbs, each pattern among them, every form; 3 the 25 commonest irregulars, every form. A verb stage
// begins with a lesson, a page of its own. A round started here comes back here. The path keeps nothing of its own.
const { boot, ok, done } = require('./harness');

(async () => {
  const B = boot({ 'flipcards-subject': 'nouns' });
  const { d, ev, w } = B;
  const view = () => d.querySelector('.container').dataset.view;
  const onPath = () => d.querySelector('.container').dataset.page === 'percorso' && !!d.getElementById('percorso-page');
  const page = () => d.getElementById('percorso-page');
  const text = el => el.textContent.replace(/\s+/g, ' ').trim();
  const stageRow = k => d.querySelector(`.pc-line li[data-stage="${k}"]`);
  const openRow = () => d.querySelector('.pc-stage.pc-open');
  const goals = () => [...d.querySelectorAll('.pc-line .pc-goal')];
  const cta = () => d.querySelector('.pc-card-main .pc-cta');
  const knowIt = (subj, keys) => ev(`(() => {
    const k = SUBJECTS[${JSON.stringify(subj)}].statsKeys['en-it'];
    const st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
    for (const key of ${JSON.stringify(keys)}) { st[key] = { seen: 10, wrong: 0 }; srs[key] = { h: '1111111111', b: 3, rd: 3 }; }
    localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs));
  })()`);
  const redraw = () => ev('showSetup()');
  // Leaving a round started here steps back to the path's address: jsdom's history steps arrive a task or two later
  const popped = () => new Promise(r => w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }));
  const esci = async () => { const p = popped(); d.getElementById('change-btn').click(); await p; };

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

  // ---- In the menu, in the section's place ----
  const go = d.getElementById('path-go');
  ok(!!go && go.closest('#subject-toggle') && go === d.querySelector('#subject-toggle button') && !go.querySelector('[data-gloss]'),
     'Il percorso is first in the section menu (no slip there, like the sections)');
  d.getElementById('section-pill').click();
  go.click();
  ok(onPath() && view() === 'setup' && w.location.hash === '#/percorso' && d.querySelector('#section-pill .pill-name').textContent === 'Il percorso' && d.title === 'Il Mazzo · Il percorso',
     `chosen: the path in the section's place, the pill reading Il percorso (${w.location.hash})`);
  ok(!d.getElementById('percorso-panel') && !d.querySelector('[role="dialog"] #percorso-page'), 'a page, not a sheet over the section');
  ok(!d.querySelector('#subject-toggle .mode-option.active') && d.getElementById('path-go').classList.contains('active'), 'in the menu: Il percorso current, no section');

  // ---- The line ----
  ok(openRow() === stageRow('nomi') && !openRow().classList.contains('pc-done') && goals().length === 5 && stageRow('regolari').classList.contains('pc-later') && stageRow('irregolari').classList.contains('pc-later'),
     'stage 1 unfolded into its five goals; stages 2 and 3 folded, ahead');
  ok(stageRow('regolari').querySelectorAll('.pc-minis .pc-ring').length === 5 && stageRow('irregolari').querySelectorAll('.pc-minis .pc-ring').length === 6, 'a later stage: a small ring a goal');
  ok(/Tappa 1 of 3/.test(text(d.querySelector('.pc-where'))) && !!d.querySelector('.pc-end'), 'where you are, and more stages to come');
  ok(goals()[0].classList.contains('on') && /I nomi 1–20/.test(text(goals()[0])) && /anno, parte, cosa, giorno/.test(text(goals()[0])), 'the first goal picked: I nomi 1–20');
  ok(/Tappa 1 of 3 · 100 cards/.test(text(d.querySelector('.pc-card-main'))) && d.querySelectorAll('.pc-card-main .pc-cg').length === 5 && /^Start · I nomi 1–20$/.test(cta().textContent),
     'the card: the stage, its goals, and Start');
  ok(d.querySelectorAll('.pc-words .pc-tile').length === 20 && /l'anno/.test(text(d.querySelector('.pc-words'))), 'under it, the goal\'s twenty nouns');

  // ---- A round of the goal, and back ----
  cta().click();
  const nounRound = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'nouns' && ev('direction') === 'en-it' && nounRound.length === 20 && nounRound.every(k => ev('PC_NOUNS.slice(0, 20)').includes(k)),
     `Start: a round of the goal's twenty, English → Italian (${nounRound.slice(0, 4).join(', ')}…)`);
  await esci();
  ok(view() === 'setup' && onPath() && w.location.hash === '#/percorso', 'Esci: back on the path');
  ok(ev('selectedNouns.size') === 0, 'your hand is as it was');

  knowIt('nouns', ev('PC_NOUNS.slice(0, 20)'));
  redraw();
  ok(goals()[0].classList.contains('pc-goal-done') && goals()[1].classList.contains('on') && /✓/.test(text(goals()[0])), 'the first twenty known: that goal ticked, the next one picked');
  d.querySelector('.pc-pick[data-pc-goal="b3"]').click();
  ok(goals()[3].classList.contains('on') && /I nomi 61–80/.test(cta().textContent) && /I nomi 61–80/.test(text(d.querySelector('.pc-words'))), 'a goal tapped: picked, the card and its words follow');

  // ---- Stage 1 passed ----
  knowIt('nouns', ev('PC_NOUNS'));
  redraw();
  ok(stageRow('nomi').classList.contains('pc-done') && !stageRow('nomi').classList.contains('pc-open') && openRow() === stageRow('regolari') && /Tappa 2 of 3/.test(text(d.querySelector('.pc-where'))),
     'every noun known: stage 1 folds up, passed, and stage 2 unfolds');
  ok(stageRow('regolari').classList.contains('pc-t-olive') && stageRow('nomi').classList.contains('pc-b-olive'), 'the line olive down to stage 2');

  // ---- A verb stage: the lesson first ----
  ok(!!d.querySelector('.pc-lesson-row') && /Begin with the lesson/.test(cta().textContent), 'stage 2 not started: the lesson row, and the card says begin with the lesson');
  cta().click();
  const lesson = () => d.querySelector('.pc-lesson-page');
  ok(!!lesson() && w.location.hash === '#/percorso/regolari/lezione' && /1 of 5/.test(text(lesson())) && /The infinitive/.test(text(lesson())), 'the lesson, a page of its own: the infinitive first');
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
  lesson().querySelector('.pc-back').click();
  ok(onPath() && !lesson() && w.location.hash === '#/percorso', 'back from the lesson to the path');

  d.querySelector('.pc-lesson-row [data-pc-lesson="open"]').click();
  for (let i = 0; i < 4 && lesson(); i++) if (!next().dataset.pcPlay) next().click();
  next().click();
  const infs = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'presente' && ev('verbMode') === 'infinitives' && infs.length === 10 && infs.every(k => ev('PC_REG').includes(k)) && ev('deck.every(c => !c.person)'),
     'Start with the infinitives: ten of the stage\'s verbs, in Presente, no forms');
  await esci();
  ok(onPath() && !lesson() && openRow() === stageRow('regolari') && w.location.hash === '#/percorso', `Esci: back on the path, at stage 2 (${w.location.hash})`);

  d.querySelector('.pc-pick[data-pc-goal="are"]').click();
  cta().click();
  const forms = ev('deck.map(c => c.noun + "|" + c.person)');
  ok(view() === 'game' && ev('verbMode') === 'conjugations' && forms.length === 30 && new Set(ev('deck.map(c => c.noun)')).size === 5
     && ev("deck.every(c => PC_REG.includes(c.noun) && pcVerbGroup(PC_VERB.get(c.noun)) === 'are' && c.person)"),
     `I verbi in -are: five -are verbs, all six persons each (${forms.slice(0, 3).join(', ')}…)`);
  // the browser's Back from a round: the path again
  await new Promise(r => { w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }); w.history.back(); });
  ok(view() === 'setup' && onPath() && w.location.hash === '#/percorso', `Back: the path again (${w.location.hash})`);

  // ---- Stage 2 needs every form too ----
  knowIt('verbs', ev('PC_REG'));
  redraw();
  ok(!stageRow('regolari').classList.contains('pc-done') && goals()[0].classList.contains('pc-goal-done') && /14%/.test(text(stageRow('regolari'))), 'every infinitive known is 50 of 350: not passed yet');
  knowIt('forme', ev("pcCards('regolari').filter(([s]) => s === 'forme').map(([, k]) => k)"));
  redraw();
  ok(stageRow('regolari').classList.contains('pc-done') && openRow() === stageRow('irregolari'), 'every form known too: stage 2 passed, stage 3 unfolds');

  // ---- Every stage stays open ----
  d.querySelector('.pc-pick[data-pc-stage="nomi"]').click();
  ok(openRow() === stageRow('nomi') && stageRow('nomi').classList.contains('pc-done') && goals().length === 5 && w.location.hash === '#/percorso/nomi', 'a passed stage opens again, to practise');
  d.querySelector('.pc-pick[data-pc-stage="irregolari"]').click();
  ok(/Why irregular|I verbi irregolari/.test(text(d.querySelector('.pc-lesson-row'))) && goals().length === 6 && d.querySelectorAll('.pc-words .pc-tile').length === 25, 'stage 3: its own lesson, the infinitives, then the verbs in fives');
  d.querySelector('.pc-pick[data-pc-goal="b0"]').click();
  ok(d.querySelectorAll('.pc-words .pc-chip').length === 30 && /essere/.test(text(d.querySelector('.pc-words'))), 'a five: each verb with its six forms');

  // ---- Leaving, and the addresses ----
  d.getElementById('section-pill').click();
  const back = popped();
  d.querySelector('#subject-toggle [data-subject="nouns"]').click();
  await back;
  ok(!onPath() && !d.getElementById('percorso-page') && view() === 'setup' && ev('subject') === 'nouns' && w.location.hash === '#/sostantivi' && d.querySelector('#section-pill .pill-name').textContent === 'Sostantivi',
     `a section chosen from the menu: its page again (${w.location.hash})`);
  ok(ev("parseRoute('#/percorso').page") === 'percorso' && ev("parseRoute('#/percorso/regolari').view") === 'regolari' && ev("parseRoute('#/percorso/regolari/lezione').lesson") === true
     && !ev("parseRoute('#/percorso/nowhere').view") && !ev("parseRoute('#/percorso/nomi/lezione').lesson"),
     'its addresses read back (and Tappa 1 has no lesson)');
  const L = boot({ 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso/irregolari/lezione'));
  ok(L.d.querySelector('.container').dataset.page === 'percorso' && !!L.d.querySelector('.pc-lesson-page') && /Why irregular/.test(L.d.querySelector('.pc-lesson-page').textContent), 'a link opens the page it names');

  // ---- Italian marked, nothing kept of its own ----
  d.getElementById('section-pill').click();
  d.getElementById('path-go').click();
  const marks = [...page().querySelectorAll('[data-gloss]')].map(e => e.dataset.gloss);
  ok(marks.length >= 6 && marks.every(k => ev(`!!GLOSS[${JSON.stringify(k)}]`)), `every Italian mark has an entry (${[...new Set(marks)].join(', ')})`);
  ok(!Object.keys(ev('Object.fromEntries(Object.entries(localStorage))')).some(k => /percorso/i.test(k)), 'the path keeps nothing of its own');
  ok(B.errors.length === 0 && B.warns.length === 0 && L.errors.length === 0, 'no errors or warnings');
  done();
})();
