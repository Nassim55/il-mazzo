// Il percorso (Dec 2026): stages, each passed when every card in it is known English → Italian; since Dec 13 a stage
// opens only when the one before it is passed (the next shown behind glass, the ones after small), every goal in it open. Since
// Dec 13: stage 1 is 200 nouns, every thing in La cucina and the commonest others, in fifties; 2 La cucina itself, every
// thing in it named; 3 50 regular verbs (30 -are, 10 -ere, 5 -ire, 5 -isc-), every form; 4 the 25 commonest irregulars,
// every form; since Dec 24 5 La strada, a street with fifteen of those verbs being done, each named in the infinitive. The page never moves for the deck: beside it where the margin has room, over it where not. Since Dec 13 (Nassim chose 2, Il mazzo, of the canvas "Il Mazzo — the path down the
// side") a deck of cards beside every section's page, not a page of its own: the stage open face up with its goals and
// the dark button, a passed stage or the one you're on slim; a goal tapped shows its words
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
  const nouns = ev('PC_NOUNS'), things = ev("SCENES.find(s => s.id === 'cucina').things.map(t => t.noun)"), F = ev('NOUN_FREQUENCY_ORDER');
  const others = nouns.filter(k => !things.includes(k));
  ok(nouns.length === 200 && new Set(nouns).size === 200 && things.every(k => nouns.includes(k)) && others.length === 200 - things.length
     && JSON.stringify(others) === JSON.stringify(F.filter(k => !things.includes(k)).slice(0, others.length)) && nouns.every((k, i) => !i || F.indexOf(nouns[i - 1]) < F.indexOf(k)),
     `stage 1: 200 nouns, every thing in La cucina (${things.length}) and the ${others.length} commonest others, in order of use`);
  ok(ev('PC_STAGES[1].key') === 'cucina' && JSON.stringify(ev("pcCards('cucina').map(([s, k]) => s + ':' + k).sort()")) === JSON.stringify(things.map(k => 'scene:cucina:' + k).sort()),
     'stage 2: La cucina, every thing in it');
  const reg = ev('PC_REG'), groups = ev('PC_REG.map(v => pcVerbGroup(PC_VERB.get(v)))'), ranked = ev('VERB_FREQUENCY_ORDER.filter(k => VERB_ITEMS.some(n => n.noun === k))');
  const want = { are: 30, ere: 10, ire: 5, isc: 5 }, groupOf = k => ev(`pcVerbGroup(PC_VERB.get(${JSON.stringify(k)}))`);
  ok(reg.length === 50 && new Set(reg).size === 50 && Object.entries(want).every(([g, n]) => groups.filter(x => x === g).length === n)
     && Object.entries(want).every(([g, n]) => JSON.stringify(reg.filter((v, i) => groups[i] === g)) === JSON.stringify(ranked.filter(k => groupOf(k) === g).slice(0, n))),
     'stage 3: 50 regular verbs, the commonest of each pattern: 30 -are, 10 -ere, 5 -ire, 5 -isc-');
  ok(JSON.stringify(ev('PC_IRR')) === JSON.stringify(ev('IRREG_FREQUENCY_ORDER.slice(0, 25)')) && ev('PC_IRR[0]') === 'essere', 'stage 4: the 25 commonest irregulars, essere first');
  ok(JSON.stringify(ev('pcStates().map(s => s.total)')) === `[200,${things.length},350,175,15]` && JSON.stringify(ev('pcStates().map(s => s.total)')) === JSON.stringify(ev("PC_STAGES.map(s => pcCards(s.key).length)")),
     `cards to know: 200 nouns; the picture's ${things.length}; 50 infinitives and 300 forms; 25 and 150; the street's 15`);
  ok(ev('PC_STAGES[4].key') === 'strada' && ev('PC_STAGES[4].name') === 'La strada' && ev("pcCards('strada').every(([s, k]) => s === 'scene:strada' && (PC_REG.includes(k) || PC_IRR.includes(k)))")
     && JSON.stringify(ev("pcGoals('strada').map(g => g.key)")) === '["all"]', 'stage 5: La strada, a picture whole, every verb in it one of stage 3 or 4');
  ok(JSON.stringify(ev("pcGoals('nomi').map(g => g.cards.length)")) === '[50,50,50,50]' && JSON.stringify(ev("pcGoals('cucina').map(g => g.key)")) === '["all"]'
     && JSON.stringify(ev("pcGoals('regolari').map(g => g.key)")) === '["inf","are","ere","ire","isc"]'
     && JSON.stringify(ev("pcGoals('irregolari').map(g => g.key)")) === '["inf","b0","b1","b2","b3","b4"]',
     'goals: the nouns in fifties; the picture whole; the infinitives, then the forms by pattern (regular) or in fives (irregular)');

  // ---- Beside every page, not a page of its own ----
  ok(!d.getElementById('path-go') && !d.getElementById('percorso-page'), 'no longer in the section menu, nor a page');
  ok(!!deck() && deck().closest('.pc-root') && d.querySelector('.container').dataset.deck === 'side' && view() === 'setup' && ev('subject') === 'adjectives',
     'the deck beside the section\'s page (Adjectives)');
  ok(!!d.querySelector('#pc-root .pc-ring-btn') && /Stage 1, 0%/.test(d.querySelector('#pc-root .pc-ring-btn').getAttribute('aria-label')), 'and the ring, for narrower windows: Stage 1, 0%');

  // ---- The deck ----
  ok(/Stage 1, The first 200 nouns/.test(top().getAttribute('aria-label')) && /Stage 1 · 0\/200/.test(text(top())) && !inDeck('[data-pc-stage]'),
     'stage 1 face up, the only stage open');

  // ---- The stages after it, locked behind glass ----
  const glass = () => [...d.querySelectorAll('#pc-deck .pc-glass')];
  ok(glass().length === 4 && glass()[0].classList.contains('pc-glass-next') && glass().slice(1, 3).every(g => g.classList.contains('pc-glass-sm')) && !glass()[3].classList.contains('pc-glass-sm'),
     'stages 2 to 5 locked: the next laid open, the two verb stages after it small');
  const nextUp = glass()[0];
  ok(/Stage 2, La cucina: locked until Stage 1 is passed/.test(nextUp.getAttribute('aria-label')) && !!nextUp.querySelector('.pc-glass-under[aria-hidden="true"]')
     && text(nextUp.querySelector(':scope > .pc-card-head')) === 'Stage 2La cucina' && !nextUp.querySelector('.pc-glass-under .pc-top-k, .pc-glass-under .pc-dial-big')
     && !/Pass Stage|to go/.test(text(nextUp)) && /Name all 133 things/.test(text(nextUp.querySelector('.pc-glass-under'))),
     'Stage 2 under the glass, its head (Stage 2, its name) sharp over it, once, and no line about passing');
  ok(/The regular present/.test(text(glass()[1])) && /The lesson/.test(text(glass()[1].querySelector('.pc-glass-goals'))) && /The irregular present/.test(text(glass()[2])) && !/After Stage/.test(text(deck())),
     'Tappe 3 and 4 small, their goals blurred, with no After Stage line');
  ok(glass()[3].querySelector('.pc-glass-under img').getAttribute('src') === 'scenes/strada.jpg' && /Name all 15 verbs in the picture/.test(text(glass()[3])) && !!glass()[3].querySelector('.pc-glass-t') && !glass()[3].querySelector('.pc-glass-goals'),
     'La strada shows its picture under the glass however far off it is, as La cucina does (Dec 24)');
  ok(glass().every(g => !g.querySelector('button, [data-pc-play], [data-pc-lesson], [data-pc-goal]')), 'nothing behind the glass can be played or opened');
  ok(glass().slice(1).every((g, i) => text(g.querySelector(':scope > .pc-card-head')) === `Stage ${i + 3}${['The regular present', 'The irregular present', 'La strada'][i]}`),
     'the small ones numbered the same way, Stage n over the name');
  ok(glass().every(g => !g.querySelector('svg, .pc-lock-big, .pc-lock-sm, .pc-glass-veil'))
     && glass().every(g => !!g.closest('.pc-stop-locked').querySelector(':scope > .pc-node svg.pc-lock')),
     'no lock in a locked card: its lock is its station on the line (B, Dec 14)');
  ok(!!inDeck('.pc-deck-head .pc-deck-k .pc-path-ico') && /The path/.test(text(inDeck('.pc-deck-k'))), 'The path with a path beside it');

  // ---- The path as a line (Dec 14, D2): a station a card, olive down to yours ----
  const cssLine = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.css'), 'utf8');
  const stops = () => [...d.querySelectorAll('#pc-deck .pc-stop')];
  const line = () => stops().map(x => `${(x.className.match(/pc-stop-(\w+)/) || [])[1]}${x.classList.contains('pc-in') ? '<' : ''}${x.classList.contains('pc-out') ? '>' : ''}`).join(' ');
  ok(stops().length === 6 && stops().every(x => x.querySelector(':scope > .pc-node[aria-hidden="true"]')) && line() === 'here locked locked locked locked altre'
     && stops()[0].querySelector(':scope > .pc-top') && stops()[1].querySelector(':scope > .pc-glass-next') && stops()[5].querySelector(':scope > .pc-altre'),
     `every card a station on the line, More stages last; on Stage 1 nothing is olive yet (${line()})`);
  ok(/\.pc-node \{[^}]*top: 50%[^}]*translate\(-50%, -50%\)/.test(cssLine) && /\.pc-stop\.pc-in::before, \.pc-stop\.pc-out::after \{ background: var\(--olive\)/.test(cssLine)
     && /\.pc-deck-head \+ \.pc-stop::before, \.pc-stop-altre::after \{ display: none/.test(cssLine),
     'each station level with its card\'s middle; olive where walked; the line starts at the first station and ends at More stages');

  // ---- A locked card's why: the lock's pop-out, not the browser's tooltip (Dec 14) ----
  const pointer = (el, type, extra = {}) => {   // jsdom has no PointerEvent: a plain event with its fields
    const e = new w.Event(type, { bubbles: true, cancelable: true });
    for (const [k, v] of Object.entries({ pointerType: 'mouse', pointerId: 1, relatedTarget: null, ...extra })) Object.defineProperty(e, k, { value: v });
    el.dispatchEvent(e);
  };
  const lockPop = () => d.getElementById('lock-pop'), popShown = () => !!lockPop() && !lockPop().hidden;
  ok(glass().every(g => !g.hasAttribute('title') && !g.querySelector('[title], [data-gloss]')), 'no browser tooltip on a locked card, nor a gloss slip of its own');
  pointer(glass()[0].querySelector('.pc-glass-t'), 'pointerover');
  ok(popShown() && lockPop().classList.contains('pc-lock-pop') && /^La cucina ?the kitchen/.test(text(lockPop())) && /Opens when Stage 1 is passed/.test(text(lockPop().querySelector('.lp-head')))
     && lockPop().querySelectorAll('.lp-row').length === 1 && /The first 200 nouns ?0% · 200 to go/.test(text(lockPop().querySelector('.lp-row'))),
     `a mouse over Stage 2: its name and English, when it opens, and what's left of Stage 1: “${text(lockPop())}”`);
  const lock2 = glass()[0].closest('.pc-stop').querySelector(':scope > .pc-node');
  pointer(glass()[0].querySelector('.pc-glass-t'), 'pointerout', { relatedTarget: lock2 });
  ok(popShown(), 'moving from the card to its lock on the line keeps it');
  pointer(lock2, 'pointerout', { relatedTarget: deck() });
  ok(!popShown(), 'leaving the card puts it away');
  pointer(lock2, 'pointerover');
  ok(popShown() && /Opens when Stage 1 is passed/.test(text(lockPop())), 'a mouse over the lock on the line shows it too');
  pointer(lock2, 'pointerout', { relatedTarget: deck() });
  glass()[1].click();
  ok(popShown() && /The regular present ?il presente regolare/.test(text(lockPop())) && /Opens when Stage 2 is passed/.test(text(lockPop()))
     && [...lockPop().querySelectorAll('.lp-name')].map(text).join(',') === 'The first 200 nouns,La cucina',
     'a tap on Stage 3: every stage before it still to pass');
  key('Escape');
  ok(!popShown(), 'Escape puts it away');
  glass()[2].click();
  ok(popShown(), 'tapped again, it shows');
  inDeck('.pc-altre').click();
  ok(!popShown(), 'a click elsewhere puts it away');
  inDeck('.pc-altre').click();
  ev("percorsoPlay('regolari:inf'); openPathLesson('irregolari')");
  ok(view() === 'setup' && !lesson() && /Stage 1/.test(top().getAttribute('aria-label')), 'nor started from elsewhere: no round, no lesson');
  const css0 = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.css'), 'utf8');
  ok(/\.pc-glass-under \{[^}]*blur\(1\.5px\)/.test(css0) && /\.pc-glass-goals \{[^}]*blur\(1\.5px\)/.test(css0), 'lightly blurred, the same blur for both');
  ok(!/repeating-linear-gradient/.test((css0.match(/\.pc-altre \{[^}]*\}/) || [''])[0]) && /\.pc-altre \{[^}]*dashed/.test(css0), 'More stages a plain dashed card, no hatching');
  ok(d.querySelectorAll('#pc-deck .pc-top .pc-g').length === 4 && goal('b0').classList.contains('on') && /Nouns 1–50/.test(text(goal('b0'))) && /50 left/.test(text(goal('b0'))),
     'its four goals, the first picked: Nouns 1–50, 50 left');
  ok(cta().textContent === 'Start · Nouns 1–50' && !!inDeck('.pc-altre'), 'the dark button, Start; More stages at the foot');
  inDeck('.pc-altre').click();
  ok(/when they’re written/.test(text(deck())) && inDeck('.pc-altre').getAttribute('aria-expanded') === 'true', 'More stages: more stages to come');

  // ---- A goal's words, beside the deck ----
  goal('b0').click();
  ok(!!fly() && fly().querySelectorAll('.pc-wchip').length === 50 && /l'anno/.test(text(fly())) && goal('b0').getAttribute('aria-expanded') === 'true' && d.activeElement === goal('b0'),
     'a goal tapped: its fifty nouns beside the deck, the focus kept on it');
  goal('b0').click();
  ok(!fly() && goal('b0').getAttribute('aria-expanded') === 'false', 'tapped again, they close');
  goal('b3').click();
  ok(/Nouns 151–200/.test(text(fly())) && goal('b3').classList.contains('on') && cta().textContent === 'Start · Nouns 151–200' && /Start · Nouns 151–200/.test(text(fly().querySelector('.pc-cta'))),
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
  let back;
  cta().click();
  const nounRound = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'nouns' && ev('direction') === 'en-it' && nounRound.length === 25 && nounRound.every(k => ev('PC_NOUNS.slice(150, 175)').includes(k)),
     `Start: a round of 25 of the goal's fifty, the commonest first, English → Italian (${nounRound.slice(0, 4).join(', ')}…)`);
  ok(w.getComputedStyle(d.getElementById('pc-root')).display === 'none', 'never in a round');
  await esci();
  ok(view() === 'setup' && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi' && ev('direction') === 'it-en' && !!deck(),
     `Exit: back on Adjectives, the direction as it was, the deck beside it (${w.location.hash})`);
  ok(ev('selectedNouns.size') === handWas, 'your hand is as it was');
  ev("direction = 'en-it'");

  knowIt('nouns', ev('PC_NOUNS.slice(0, 50)'));
  redraw();
  ok(goal('b0').classList.contains('done') && /✓/.test(text(goal('b0'))) && /Stage 1 · 50\/200/.test(text(top())), 'the first fifty known: that goal ticked, 50 of 200');

  // ---- Stage 1 passed ----
  knowIt('nouns', ev('PC_NOUNS'));
  redraw();
  ok(text(inDeck('.pc-slim.pc-passed[data-pc-stage="nomi"]')) === 'Stage 1 · passedThe first 200 nouns' && !inDeck('.pc-slim .pc-dial, .pc-slim-r'),
     `a passed stage folds to Stage 1 · passed over its name, the ✓ only on its station (${text(inDeck('.pc-slim'))})`);
  ok(!!inDeck('.pc-slim.pc-passed[data-pc-stage="nomi"]') && /Stage 2, La cucina/.test(top().getAttribute('aria-label')) && /Stage 3, The regular present: locked/.test(inDeck('.pc-glass-next').getAttribute('aria-label'))
     && /The irregular present/.test(text(inDeck('.pc-glass-sm'))) && glass().length === 3,
     'every noun known: stage 1 a slim card, passed; stage 2, the picture, open; stage 3 next behind the glass');
  ok(line() === 'passed> here< locked locked locked altre', `the line olive from Stage 1's ✓ down to La cucina's station, no further (${line()})`);
  ok(inDeck('.pc-glass-next').querySelectorAll('.pc-glass-row').length === 5 && /The lesson/.test(text(inDeck('.pc-glass-next .pc-glass-row'))), 'a verb stage under the glass: its lesson and goals');

  // ---- Tappa 2: the picture ----
  ok(!!inDeck('.pc-top .pc-scene[data-pc-play="cucina:scene"]') && !inDeck('.pc-top .pc-g') && /Name all 133 things in the picture/.test(text(top())) && /Stage 2 · 0\/133/.test(text(top())) && cta().textContent === 'Open the picture',
     'a still of the picture in place of goals, and the button opens it');
  cta().click();
  ok(view() === 'scena' && ev('scenePlay.s.id') === 'cucina' && w.location.hash === '#/scene/cucina' && w.getComputedStyle(d.getElementById('pc-root')).display === 'none'
     && d.getElementById('sc-exit').getAttribute('title') === 'Back to Adjectives', `the picture, over the page, the deck hidden; Exit names the page (${w.location.hash})`);
  ev(`(() => { const all = JSON.parse(localStorage.getItem('mazzo-scene-v1') || '{}'); all.cucina = { r: 0, n: { casa: [1, Date.now()], tavolo: [2, Date.now()] } }; localStorage.setItem('mazzo-scene-v1', JSON.stringify(all)); })()`);
  back = popped();
  d.getElementById('sc-exit').click();
  await back;
  ok(view() === 'setup' && !ev('sceneOn') && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi' && /Stage 2 · 2\/133/.test(text(top())) && cta().textContent === 'Name the rest · 131 left' && d.title === `Memento Vocabula · ${ev('SUBJECTS.adjectives.title')}`,
     `Exit: back on Adjectives, not Scenes; two named, after a miss too (${w.location.hash})`);
  ev(`(() => { const all = JSON.parse(localStorage.getItem('mazzo-scene-v1')); for (const t of SCENES[0].things) all.cucina.n[t.noun] = [1, Date.now()]; localStorage.setItem('mazzo-scene-v1', JSON.stringify(all)); })()`);
  redraw();
  ok(!!inDeck('.pc-slim.pc-passed[data-pc-stage="cucina"]') && /Stage 3, The regular present/.test(top().getAttribute('aria-label')) && /Stage 4, The irregular present: locked until Stage 3/.test(inDeck('.pc-glass-next').getAttribute('aria-label')) && glass().length === 2,
     'every thing named: the picture passed; stage 3 open, every goal in it; stage 4 behind the glass');
  ok(line() === 'passed> passed<> here< locked locked altre', `and on to Stage 3's (${line()})`);

  // ---- A verb stage: the lesson first, in the section's place ----
  ok(/5 steps/.test(text(inDeck('.pc-g-lesson'))) && cta().textContent === 'Begin with the lesson', 'stage 3 not started: The lesson first, and the button says begin with it');
  cta().click();
  ok(!!lesson() && d.querySelector('.container').dataset.page === 'percorso' && w.location.hash === '#/percorso/regolari/lezione' && /1 of 5/.test(text(lesson())) && /The infinitive/.test(text(lesson())),
     'the lesson in the section\'s place: the infinitive first');
  ok(d.title === 'Memento Vocabula · The lesson' && /read/.test(text(inDeck('.pc-g-lesson'))), 'its title, and the deck marks it read');
  ok(!!deck() && inDeck('.pc-g-lesson').getAttribute('aria-current') === 'page' && /read/.test(text(inDeck('.pc-g-lesson'))) && /Back to Adjectives/.test(text(lesson().querySelector('.pc-back'))),
     'the deck still beside it, its lesson row current; the way back names the section');
  const next = () => lesson().querySelector('.pc-lesson-nav .pc-cta');
  next().click();
  ok(/2 of 5/.test(text(lesson())) && /Who is doing it/.test(text(lesson())), 'Next: who is doing it');
  next().click();
  ok(!!lesson().querySelector('.pc-chart .endings'), 'the endings: The rules\'s own chart');
  next().click();
  ok(lesson().querySelectorAll('.pc-conj').length === 4 && ['parlo', 'prendo', 'sento', 'capisco'].every(f => text(lesson()).includes(f)), 'four models, one per pattern, capire among them');
  next().click();
  const reveal = lesson().querySelector('[data-pc-reveal]');
  reveal.click();
  ok(reveal.classList.contains('shown') && /5 of 5/.test(text(lesson())) && next().dataset.pcPlay === 'regolari:inf', 'your turn: a tap shows the form; the last step starts the infinitives');
  back = popped();
  lesson().querySelector('.pc-back').click();
  await back;
  ok(!lesson() && view() === 'setup' && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi' && !d.querySelector('.container').dataset.page && d.title === `Memento Vocabula · ${ev('SUBJECTS.adjectives.title')}`,
     `back from the lesson to Adjectives, its title too (${w.location.hash}, ${d.title})`);
  ok(cta().textContent === 'Start · The infinitives', 'the lesson read: the button starts the infinitives');

  inDeck('.pc-g-lesson').click();
  for (let i = 0; i < 4 && lesson(); i++) if (!next().dataset.pcPlay) next().click();
  back = popped();
  next().click();
  await back;   // the lesson steps back first; the round's address follows
  const infs = ev('deck.map(c => c.noun)');
  ok(view() === 'game' && ev('subject') === 'presente' && ev('verbMode') === 'infinitives' && infs.length === 10 && infs.every(k => ev('PC_REG').includes(k)) && ev('deck.every(c => !c.person)'),
     'Start with the infinitives: ten of the stage\'s verbs, in Present tense, no forms');
  await esci();
  ok(view() === 'setup' && ev('subject') === 'adjectives' && !lesson() && w.location.hash === '#/aggettivi' && ev('verbMode') === 'conjugations', `Exit: Adjectives again, Present tense's mode as it was (${w.location.hash})`);

  goal('are').click();
  fly().querySelector('.pc-cta').click();
  const forms = ev('deck.map(c => c.noun + "|" + c.person)');
  ok(view() === 'game' && !fly() && ev('verbMode') === 'conjugations' && forms.length === 30 && new Set(ev('deck.map(c => c.noun)')).size === 5
     && ev("deck.every(c => PC_REG.includes(c.noun) && pcVerbGroup(PC_VERB.get(c.noun)) === 'are' && c.person)"),
     `Verbs in -are, from its words: five -are verbs, all six persons each (${forms.slice(0, 3).join(', ')}…)`);
  await new Promise(r => { w.addEventListener('popstate', () => w.setTimeout(r, 0), { once: true }); w.history.back(); });
  ok(view() === 'setup' && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi', `the browser's Back from a round: Adjectives again (${w.location.hash})`);

  // ---- Stage 3 needs every form too ----
  knowIt('verbs', ev('PC_REG'));
  redraw();
  ok(/Stage 3, The regular present/.test(top().getAttribute('aria-label')) && goal('inf').classList.contains('done') && /14%/.test(text(top().querySelector('.pc-dial-big'))), 'every infinitive known is 50 of 350: 14%, not passed yet');
  knowIt('forme', ev("pcCards('regolari').filter(([s]) => s === 'forme').map(([, k]) => k)"));
  redraw();
  ok(!!inDeck('.pc-slim.pc-passed[data-pc-stage="regolari"]') && /Stage 4, The irregular present/.test(top().getAttribute('aria-label')) && glass().length === 1
     && /Stage 5, La strada: locked until Stage 4/.test(inDeck('.pc-glass-next').getAttribute('aria-label')) && /Name all 15 verbs in the picture/.test(text(inDeck('.pc-glass-next'))) && inDeck('.pc-glass-next img').getAttribute('src') === 'scenes/strada.jpg',
     'every form known too: stage 3 passed, stage 4 open, only stage 5 behind the glass, the street under it');

  // ---- A passed stage opens again ----
  inDeck('.pc-slim[data-pc-stage="nomi"]').click();
  ok(/Stage 1/.test(top().getAttribute('aria-label')) && /Practise any fifty again/.test(text(top())) && cta().textContent === 'Practise again' && !!inDeck('.pc-slim[data-pc-stage="irregolari"]') && /^Stage 4 · \d+\/175 · here/.test(text(inDeck('.pc-slim[data-pc-stage="irregolari"]'))),
     'a passed stage opens again, to practise; the one you\'re on folds to a slim card, marked here');
  inDeck('.pc-slim[data-pc-stage="irregolari"]').click();
  ok(/Stage 4/.test(top().getAttribute('aria-label')) && /4 steps/.test(text(inDeck('.pc-g-lesson'))) && d.querySelectorAll('#pc-deck .pc-top .pc-g[data-pc-goal]').length === 6, 'stage 4: its own lesson, the infinitives, then the verbs in fives');
  goal('b0').click();
  ok(fly().querySelectorAll('.pc-vrow').length === 5 && fly().querySelectorAll('.pc-sqs .pc-sq').length === 30 && /essere/.test(text(fly())) && /Six squares a verb/.test(text(fly())), 'a five: each verb with a square a form');
  goal('b0').click();

  // ---- Stage 5: the street ----
  {
    const kept = Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)]));
    const S = boot(kept), sd = S.d, on = sel => sd.querySelector(`#pc-deck ${sel}`);
    S.ev(`(() => {
      for (const [sec, key] of pcCards('irregolari')) {
        const k = SUBJECTS[sec].statsKeys['en-it'], st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
        st[key] = { seen: 10, wrong: 0, attempts: 10, wrongs: 0 }; srs[key] = { h: '1111111111', b: 3, rd: 3 };
        localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs));
      }
      showSetup();
    })()`);
    ok(/Stage 5, La strada/.test(on('.pc-top').getAttribute('aria-label')) && !on('.pc-glass') && /Stage 5 · 0\/15/.test(text(on('.pc-top'))) && /Name all 15 verbs in the picture. Each is a verb of Stage 3 or 4/.test(text(on('.pc-top')))
       && on('.pc-top .pc-cta').textContent === 'Open the picture', `stage 4 passed: stage 5 open, the street to name (${text(on('.pc-top')).slice(0, 60)})`);
    on('.pc-top .pc-cta').click();
    ok(S.w.location.hash === '#/scene/strada' && S.ev("scenePlay.s.id") === 'strada', 'Open the picture: La strada');
    S.ev("scenePick('dare'); document.getElementById('sc-answer').value = 'dare'; sceneSubmit()");
    sd.getElementById('sc-exit').click();
    ok(sd.querySelector('.container').dataset.view === 'setup' && /1\/15/.test(text(on('.pc-top'))) && on('.pc-top .pc-cta').textContent === 'Name the rest · 14 left', '× comes back to the page it was opened from: 1 of 15, 14 left');
    S.ev("for (const t of SCENES[1].things) sceneSave('strada', x => { x.n[t.verb] = [1, Date.now()]; }); showSetup()");
    ok(/passed/.test(on('[data-pc-stage="strada"], .pc-top').className) && /every verb in the picture named/.test(text(sd.getElementById('pc-deck'))) && S.errors.length === 0, 'all fifteen: passed');
  }

  // ---- Tucked away ----
  inDeck('.pc-tuck').click();
  ok(!deck() && !!d.querySelector('#pc-root .pc-spine') && d.querySelector('.container').dataset.deck === 'spine' && d.activeElement === d.querySelector('.pc-spine'), '‹ tucks the deck into a spine');
  ev("applySubject('nouns'); showSetup()");
  ok(!!d.querySelector('#pc-root .pc-spine') && !deck(), 'and it stays tucked from section to section');
  d.querySelector('#pc-root .pc-spine').click();
  ok(!!deck() && d.querySelector('.container').dataset.deck === 'side', 'the spine brings it back');

  // ---- No room beside the page (1360 to 1744px): a spine, and the deck opens over the page ----
  w.matchMedia = q => ({ media: q, matches: q === '(min-width: 1360px)', addEventListener() {}, removeEventListener() {} });
  redraw();
  ok(!deck() && !!d.querySelector('#pc-root .pc-spine') && d.querySelector('.container').dataset.deck === 'spine', 'without room beside the page: a spine');
  d.querySelector('#pc-root .pc-spine').click();
  ok(!!deck() && deck().classList.contains('pc-over') && d.querySelector('.container').dataset.deck === 'over' && deck().contains(d.activeElement), 'the spine opens the deck over the page');
  goal('b0').click();
  ok(!!fly() && !!deck(), 'its goals open their words as ever');
  d.querySelector('#game-area').click();
  ok(!fly() && !deck() && !!d.querySelector('#pc-root .pc-spine'), 'a click on the page puts it all away');
  d.querySelector('#pc-root .pc-spine').click();
  key('Escape');
  ok(!deck() && d.activeElement === d.querySelector('#pc-root .pc-spine'), 'and so does Escape');
  delete w.matchMedia;
  redraw();
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.css'), 'utf8');
  ok(!/data-deck[^{]*\{[^}]*margin/.test(css) && !/data-deck[^{,]*#(table|map-panel)/.test(css), 'the page never moves for the deck: it stays centred');
  const deckW = +css.match(/\.pc-deck \{[^}]*width: (\d+)px/)[1], roomW = +ev('PC_ROOM').match(/\d+/)[0];
  ok(deckW === 264 && roomW >= 1180 + 2 * deckW && +css.match(/\.pc-fly \{[^}]*left: (\d+)px/)[1] === deckW + 12,
     `the deck 264px wide, beside the page only where both fit (from ${roomW}px), the words just past it`);

  // ---- Narrower: the ring and its sheet ----
  ok(w.location.hash === '#/sostantivi', `on Nouns (${w.location.hash})`);
  d.querySelector('#pc-root .pc-ring-btn').click();
  ok(!!sheet() && sheet().getAttribute('aria-modal') === 'true' && w.location.hash === '#/percorso' && !!sheet().querySelector('.pc-top') && sheet().contains(d.activeElement),
     `the ring opens the deck as a sheet, with an address of its own (${w.location.hash})`);
  sheet().querySelector('.pc-g[data-pc-goal="b1"]').click();
  ok(!!sheet().querySelector('.pc-inwords') && sheet().querySelectorAll('.pc-inwords .pc-vrow').length === 5 && !fly() && d.activeElement === sheet().querySelector('.pc-g[data-pc-goal="b1"]'),
     'in the sheet a goal opens its words under it');
  sheet().querySelector('.pc-slim[data-pc-stage="nomi"]').click();
  ok(w.location.hash === '#/percorso/nomi' && /Stage 1/.test(text(sheet().querySelector('.pc-top-k'))), `another stage in the sheet: its address (${w.location.hash})`);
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
  ok(view() === 'setup' && !sheet() && w.location.hash === '#/sostantivi', `Exit: the page again, the sheet closed (${w.location.hash})`);

  // ---- The addresses ----
  ok(ev("parseRoute('#/percorso').page") === 'percorso' && ev("parseRoute('#/percorso/regolari').view") === 'regolari' && ev("parseRoute('#/percorso/regolari/lezione').lesson") === true
     && ev("parseRoute('#/percorso/cucina').view") === 'cucina' && !ev("parseRoute('#/percorso/cucina/lezione').lesson")
     && !ev("parseRoute('#/percorso/nowhere').view") && !ev("parseRoute('#/percorso/nomi/lezione').lesson"),
     'its addresses read back (and Tappe 1 and 2 have no lesson)');
  const progress = JSON.parse(ev('JSON.stringify(Object.fromEntries(Object.entries(localStorage)))'));
  const L = boot({ ...progress, 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso/irregolari/lezione'));
  ok(L.d.querySelector('.container').dataset.page === 'percorso' && /Why irregular/.test(L.d.querySelector('.pc-lesson-page').textContent) && !!L.d.getElementById('pc-deck'), 'a link to a lesson opens it, the deck beside it');
  const K = boot({ 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso/irregolari/lezione'));
  ok(!K.d.querySelector('.pc-lesson-page') && K.w.location.hash === '#/percorso' && /Stage 1/.test(K.d.querySelector('#pc-sheet .pc-top').getAttribute('aria-label')) && !!K.d.querySelector('#pc-sheet .pc-glass-next'),
     `a link to a stage still locked: no lesson, the path open where you are (${K.w.location.hash})`);
  const S = boot({ 'flipcards-subject': 'nouns' }, h => h.history.replaceState(null, '', '#/percorso'));
  ok(!!S.d.getElementById('pc-sheet') && S.w.location.hash === '#/percorso' && S.d.querySelector('.container').dataset.view === 'setup', 'a link to the path opens its sheet, where the window is narrow');

  // ---- Italian marked, nothing kept of its own ----
  d.querySelector('#pc-root .pc-ring-btn').click();
  const marks = [...d.querySelectorAll('#pc-root [data-gloss]')].map(e => e.dataset.gloss);
  ok(marks.length >= 6 && marks.every(k => ev(`!!GLOSS[${JSON.stringify(k)}]`)), `every Italian mark has an entry (${[...new Set(marks)].join(', ')})`);
  ok(!Object.keys(ev('Object.fromEntries(Object.entries(localStorage))')).some(k => /percorso/i.test(k)), 'the path keeps nothing of its own');
  ok(B.errors.length === 0 && B.warns.length === 0 && L.errors.length === 0 && S.errors.length === 0 && K.errors.length === 0, 'no errors or warnings');
  done();
})();
