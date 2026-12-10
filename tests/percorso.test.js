// Il percorso (Dec 2026, Nassim chose 1a, A tappe, of the canvas "Il Mazzo — a learning path that never locks"): a line
// of stages over the app, each passed when every card in it is known English → Italian, none ever locked. Stage 1 is the
// 100 commonest nouns; 2 the 50 commonest regular verbs, each pattern among them, every form; 3 the 25 commonest
// irregulars, every form. A verb stage opens on a short lesson; Practise starts a round of what's left, and the round
// comes back to the path. Progress is read from the sections' own records: the path keeps nothing of its own.
const { boot, ok, done } = require('./harness');

(async () => {
  const B = boot({ 'flipcards-subject': 'nouns' });
  const { d, ev, w } = B;
  const view = () => d.querySelector('.container').dataset.view;
  const panel = () => d.getElementById('percorso-panel');
  const pcView = () => d.getElementById('pc-body') && d.getElementById('pc-body').dataset.view;
  const text = el => el.textContent.replace(/\s+/g, ' ').trim();
  const knowIt = (subj, keys) => ev(`(() => {
    const k = SUBJECTS[${JSON.stringify(subj)}].statsKeys['en-it'];
    const st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
    for (const key of ${JSON.stringify(keys)}) { st[key] = { seen: 10, wrong: 0 }; srs[key] = { h: '1111111111', b: 3, rd: 3 }; }
    localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs));
  })()`);

  // ---- What each stage asks ----
  ok(JSON.stringify(ev('PC_NOUNS')) === JSON.stringify(ev('NOUN_FREQUENCY_ORDER.slice(0, 100)')), 'stage 1: the 100 commonest nouns');
  const reg = ev('PC_REG'), groups = ev('PC_REG.map(v => pcVerbGroup(PC_VERB.get(v)))');
  ok(reg.length === 50 && new Set(reg).size === 50 && ['are', 'ere', 'ire', 'isc'].every(g => groups.includes(g))
     && ev(`PC_REG.every(v => VERB_FREQUENCY_ORDER.includes(v))`) && groups.filter(g => g === 'isc').length >= 1,
     `stage 2: 50 regular verbs, every pattern among them (-are ${groups.filter(g => g === 'are').length}, -ere ${groups.filter(g => g === 'ere').length}, -ire ${groups.filter(g => g === 'ire').length}, -isc- ${groups.filter(g => g === 'isc').length})`);
  ok(ev(`PC_REG.filter(v => pcVerbGroup(PC_VERB.get(v)) === 'are').every((v, i, a) => i === 0 || VERB_FREQUENCY_ORDER.indexOf(a[i - 1]) < VERB_FREQUENCY_ORDER.indexOf(v))`),
     'each pattern\'s verbs in order of frequency');
  ok(JSON.stringify(ev('PC_IRR')) === JSON.stringify(ev('IRREG_FREQUENCY_ORDER.slice(0, 25)')) && ev('PC_IRR[0]') === 'essere', 'stage 3: the 25 commonest irregulars, essere first');
  ok(JSON.stringify(ev('pcStates().map(s => s.total)')) === '[100,350,175]', 'cards to know: 100 nouns; 50 infinitives and 300 forms; 25 and 150');
  ok(ev("pcCards('regolari').filter(([s]) => s === 'verbs').length") === 50 && ev("pcCards('irregolari').filter(([s]) => s === 'irregular').length") === 25
     && ev("pcCards('regolari').filter(([s]) => s === 'forme').every(([, k]) => SUBJECTS.forme.items.some(i => i.noun === k))"),
     'the infinitives are Verbi regolari\'s and Verbi irregolari\'s own cards, each form a card of the conjugations');

  // ---- The door, and the line ----
  ok(!!d.getElementById('path-btn') && d.getElementById('path-btn').dataset.gloss === 'il percorso' && !!d.getElementById('path-door'),
     'a door in the heading, and one leading the strip for a phone');
  d.getElementById('path-btn').click();
  ok(!!panel() && w.location.hash === '#/percorso' && panel().querySelector('[role="dialog"][aria-modal="true"]'), `the masthead's door opens the path (${w.location.hash})`);
  const stages = () => [...panel().querySelectorAll('.pc-line > li[class*="pc-stage"]')].filter(li => li.querySelector('[data-pc-stage]'));
  ok(stages().length === 3 && stages()[0].classList.contains('pc-now') && stages().slice(1).every(li => li.classList.contains('pc-later'))
     && stages().every(li => !li.querySelector('[disabled]')),
     'three stages: the first where you are, the others ahead and still open');
  ok(/0 of 3 stages passed/i.test(text(panel())) && /0 of 100 known/.test(text(stages()[0])), 'nothing passed yet');

  // ---- A noun stage: bands, and a round of what's left ----
  stages()[0].querySelector('[data-pc-stage]').click();
  ok(pcView() === 'nomi' && w.location.hash === '#/percorso/nomi' && panel().querySelectorAll('.pc-tile').length === 100 && panel().querySelectorAll('.pc-band').length === 5,
     'Tappa 1: the 100 nouns as tiles, in five bands of twenty');
  panel().querySelector('[data-pc-play="nomi"]').click();
  const nounRound = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'nouns' && ev('direction') === 'en-it' && nounRound.length === 20
     && nounRound.every(k => ev('PC_NOUNS.slice(0, 20)').includes(k)) && !panel(),
     `Practise: a round of the first band's twenty, English → Italian (${nounRound.slice(0, 4).join(', ')}…)`);
  d.getElementById('change-btn').click();
  ok(view() === 'setup' && !!panel() && pcView() === 'nomi' && w.location.hash === '#/percorso/nomi', 'Esci: back to Tappa 1');
  ok(ev('selectedNouns.size') === 0, 'your hand is as it was');

  knowIt('nouns', ev('PC_NOUNS.slice(0, 20)'));
  ev("showPercorso('nomi')");
  panel().querySelector('[data-pc-play="nomi"]').click();
  ok(ev('deck.map(c => c.noun)').every(k => ev('PC_NOUNS.slice(20, 40)').includes(k)), 'the first band known: the next round is the second');
  d.getElementById('change-btn').click();

  // ---- Stage 1 passed ----
  knowIt('nouns', ev('PC_NOUNS'));
  ev("showPercorso('home')");
  ok(stages()[0].classList.contains('pc-done') && stages()[1].classList.contains('pc-now') && /1 of 3 stages passed/i.test(text(panel())),
     'every noun known: stage 1 passed, the line moves on to stage 2');

  // ---- A verb stage: the lesson first ----
  stages()[1].querySelector('[data-pc-stage]').click();
  const lesson = () => panel().querySelector('.pc-lesson');
  ok(pcView() === 'regolari' && !!lesson() && /1 of 5/.test(text(lesson())) && /The infinitive/.test(text(lesson())), 'Tappa 2 opens on its lesson: the infinitive first');
  const next = () => lesson().querySelector('.pc-lesson-nav .pc-go');
  next().click();
  ok(/2 of 5/.test(text(lesson())) && /Who is doing it/.test(text(lesson())), 'Next: who is doing it');
  next().click();
  ok(!!lesson().querySelector('.pc-chart .endings'), 'the endings: Le regole\'s own chart');
  next().click();
  ok(lesson().querySelectorAll('.pc-conj').length === 4 && ['parlo', 'prendo', 'sento', 'capisco'].every(f => text(lesson()).includes(f)), 'four models, one per pattern, capire among them');
  next().click();
  const reveal = lesson().querySelector('[data-pc-reveal]');
  reveal.click();
  ok(reveal.classList.contains('shown') && /5 of 5/.test(text(lesson())), 'your turn: a tap shows the form');
  ok(lesson().querySelector('.pc-lesson-nav [data-pc-play="regolari:inf"]'), 'the last step starts the infinitives');
  lesson().querySelector('[data-pc-lesson="close"]').click();
  ok(!lesson() && panel().querySelector('[data-pc-lesson="open"]'), 'the lesson hides, to be read again');

  panel().querySelector('[data-pc-play="regolari:inf"]').click();
  const infs = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'presente' && infs.length === 10 && infs.every(k => ev('PC_REG').includes(k)) && ev('deck.every(c => !c.person)'),
     'the infinitives: ten of the stage\'s verbs, in Presente, no forms');
  d.getElementById('change-btn').click();
  ok(pcView() === 'regolari', 'Esci: back to Tappa 2');
  panel().querySelector('[data-pc-play="regolari:forms"]').click();
  const forms = ev('deck.map(c => c.noun + "|" + c.person)');
  ok(view() === 'game' && ev('verbMode') === 'conjugations' && forms.length === 30 && new Set(ev('deck.map(c => c.noun)')).size === 5
     && ev('deck.every(c => PC_REG.slice(0, 50).includes(c.noun) && c.person)'),
     `the forms: five verbs, all six persons each (${forms.slice(0, 3).join(', ')}…)`);
  d.getElementById('change-btn').click();

  // ---- Stage 2 needs every form too ----
  knowIt('verbs', ev('PC_REG'));
  ev("showPercorso('home')");
  ok(!stages()[1].classList.contains('pc-done') && /50 of 350 known/.test(text(stages()[1])), 'every infinitive known is 50 of 350: not passed yet');
  knowIt('forme', ev("pcCards('regolari').filter(([s]) => s === 'forme').map(([, k]) => k)"));
  ev("showPercorso('home')");
  ok(stages()[1].classList.contains('pc-done') && stages()[2].classList.contains('pc-now'), 'every form known too: stage 2 passed');

  // ---- Stage 3 ----
  stages()[2].querySelector('[data-pc-stage]').click();
  ok(pcView() === 'irregolari' && /Why irregular/.test(text(lesson())) && panel().querySelectorAll('.pc-irr-row').length === 25 && panel().querySelectorAll('.pc-chip').length === 150,
     'Tappa 3: its own lesson, then each verb with its six forms');
  panel().querySelector('[data-pc-play="irregolari:b:0"]').click();
  ok(new Set(ev('deck.map(c => c.noun)')).size === 5 && ev('deck.map(c => c.noun)').every(k => ev('PC_IRR.slice(0, 5)').includes(k)), 'a band: essere, avere, fare, potere, stare');
  d.getElementById('change-btn').click();

  // ---- The browser's Back from a round: the stage it came from ----
  panel().querySelector('[data-pc-play="irregolari:inf"]').click();
  ok(view() === 'game', 'a round from Tappa 3');
  await new Promise(r => { w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }); w.history.back(); });
  ok(view() === 'setup' && !!panel() && pcView() === 'irregolari' && w.location.hash === '#/percorso/irregolari', `Back: Tappa 3 again (${w.location.hash})`);

  // ---- Closing, the address, the phone's door ----
  d.getElementById('pc-close').click();
  ok(!panel(), 'the cross closes it');
  d.getElementById('path-door').click();
  ok(!!panel() && pcView() === 'home', 'the strip\'s door opens it too');
  panel().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(!panel(), 'Escape closes it');
  ok(ev("parseRoute('#/percorso').page") === 'percorso' && ev("parseRoute('#/percorso/regolari').view") === 'regolari' && !ev("parseRoute('#/percorso/nowhere').view"),
     'its addresses read back');
  const L = boot({ 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso/irregolari'));
  ok(!!L.d.getElementById('percorso-panel') && L.d.getElementById('pc-body').dataset.view === 'irregolari', 'a link opens the stage it names');

  // ---- Italian marked, nothing kept of its own ----
  d.getElementById('path-btn').click();
  const marks = [...panel().querySelectorAll('[data-gloss]')].map(e => e.dataset.gloss);
  ok(marks.length >= 4 && marks.every(k => ev(`!!GLOSS[${JSON.stringify(k)}]`)), `every Italian mark has an entry (${[...new Set(marks)].join(', ')})`);
  ok(!Object.keys(ev('Object.fromEntries(Object.entries(localStorage))')).some(k => /percorso/i.test(k)), 'the path keeps nothing of its own');
  ok(B.errors.length === 0 && B.warns.length === 0 && L.errors.length === 0, 'no errors or warnings');
  done();
})();
