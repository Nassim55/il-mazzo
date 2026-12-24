// Le scene (Dec 12 2026, Nassim chose A, Cartellini, of the canvas "Il Mazzo — Le scene, name everything in the picture"):
// a picture full of things — La cucina has 133 — to click and name in Italian, with the article. Each thing is a noun of
// the deck, and naming it is a review of its card (Sostantivi, English → Italian): right first time counts right; a miss
// or Skip counts wrong, and the word is typed before the card closes. A named thing keeps a tag: gold pin first time,
// terracotta after a miss. The picture's other names (il muro for la parete) and its plurals are right too; a missing
// article is a hint, not a miss. Saved in mazzo-scene-v1, backed up and synced. The 28 nouns the kitchen needed are new.
const { boot, ok, done } = require('./harness');
const quiet = w => { w.confirm = () => true; w.alert = () => {}; };
const at = h => w => { quiet(w); w.history.replaceState(null, '', h); };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let B = boot({ 'flipcards-subject': 'nouns' }, quiet);
  let { d, ev, w } = B;
  ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or data warnings');

  // ---- The picture's data ----
  const sc = ev("SCENES.map(s => ({ id: s.id, title: s.title, n: s.things.length, w: s.w, h: s.h }))");
  ok(sc.length === 1 && sc[0].id === 'cucina' && sc[0].title === 'La cucina' && sc[0].n === 133 && sc[0].w === 1600 && sc[0].h === 1000, `one picture so far: La cucina, ${sc[0].n} things to name (at least 100, as asked)`);
  const things = ev("SCENES[0].things");
  ok(new Set(things.map(t => t.noun)).size === things.length, 'each thing once');
  const missing = ev("SCENES[0].things.filter(t => !NOUN_ITEMS.some(n => n.noun === t.noun)).map(t => t.noun)");
  ok(missing.length === 0, `every thing is a noun of the deck${missing.length ? ` — not: ${missing.join(', ')}` : ''}`);
  const drawn = ev("(() => { const g = new Set(); SCENES[0].art.forEach(a => { const m = /^<g data-thing=\"([^\"]+)\">/.exec(a); if (m) g.add(m[1]); }); return SCENES[0].things.filter(t => !g.has(t.noun)).map(t => t.noun); })()");
  ok(drawn.length === 0, `every thing is drawn, as a group of its own${drawn.length ? ` — not: ${drawn.join(', ')}` : ''}`);
  ok(things.every(t => t.at[0] >= 0 && t.at[0] <= 1600 && t.at[1] >= 0 && t.at[1] <= 1000 && t.tag[0] - t.tag[2] / 2 >= 0 && t.tag[0] + t.tag[2] / 2 <= 1600 && t.tag[1] >= 8 && t.tag[1] <= 992),
     'every pin and every tag inside the picture');
  const bottle = ev("SCENES[0].art.find(a => a.startsWith('<g data-thing=\"bottiglia\">'))");
  ok(/url\(#sc-gGlass\)/.test(bottle) && !/gWine|#f2ead8|#7a1f1a/.test(bottle) && !ev("/sc-gWine/.test(SCENES[0].defs)"),
     'la bottiglia is a plain bottle, empty clear glass with no label (Dec 12: dark green and labelled, it read as il vino)');
  ok(ev("SCENES[0].art.every(a => !/<script|\\son\\w+=|javascript:/i.test(a)) && !/<script|\\son\\w+=/i.test(SCENES[0].defs)"), 'the drawing is pictures only: no script, no on… handler');

  // ---- The 28 nouns the kitchen needed ----
  const NEW = ['battiscopa', 'vigna', 'tenda', 'geranio', 'zerbino', 'piastrella', 'cappa', 'peperoncino', 'mensola', 'mortaio', 'mestolo', 'frusta', 'grattugia', 'manopola',
    'scolapiatti', 'tagliere', 'coperchio', 'vapore', 'bilancia', 'mattarello', 'disegno', 'calamita', 'caraffa', 'tappo', 'fruttiera', 'piattino', 'ciotola', 'cassetta'];
  ok(ev('NOUN_ITEMS.length') === 1697 && NEW.every(k => things.some(t => t.noun === k)), `1,697 nouns: the 28 Le scene added, every one of them in the picture (${ev('NOUN_ITEMS.length')})`);
  const lacks = NEW.filter(k => !ev(`(() => { const n = NOUN_ITEMS.find(x => x.noun === ${JSON.stringify(k)}); return !!(n && n.note && /^(il |lo |la |l')/.test(n.it) && ORIGINS.n.has(n.noun)
    && NOUN_FREQUENCY_ORDER.includes(n.noun) && IT_WEIGHTS[n.noun] > 0 && NOUN_THEMES.some(t => t.nouns.includes(n.noun))); })()`));
  ok(lacks.length === 0, `each with its article, a note, an origin line, a place in the frequency order, a weight and a topic${lacks.length ? ` — not: ${lacks.join(', ')}` : ''}`);
  const prompts = ev("NOUN_ITEMS.map(n => n.en.toLowerCase())");
  ok(new Set(prompts).size === prompts.length, 'English prompts still all different');
  const en = k => ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).en`);
  ok(en('mensola') === 'the wall shelf' && en('scaffale') === 'the shelf' && en('ciotola') === 'the bowl (as in a small bowl)' && en('scodella') === 'the bowl'
     && en('mortaio') === 'the mortar (as in pestle and mortar)' && en('malta') === 'the mortar', 'kept apart: the wall shelf and the shelf, the small bowl and the bowl, the two mortars');
  ok(ev("['zerbino', 'scolapiatti'].every(k => NOUN_ITEMS.find(n => n.noun === k).it === 'lo ' + k) && NOUN_ITEMS.find(n => n.noun === 'piastrella').it === 'la piastrella'"), 'lo zerbino, lo scolapiatti');
  const order = ev('NOUN_FREQUENCY_ORDER');
  ok(order.indexOf('disegno') < order.indexOf('tenda') && order.indexOf('tenda') < order.indexOf('mestolo') && order.indexOf('mestolo') < order.indexOf('scolapiatti') && order.indexOf('scolapiatti') === order.length - 1,
     'ranked among the others: il disegno before la tenda before il mestolo; lo scolapiatti last');

  // ---- The menu: no Le scene since Dec 19 2026 — the picture opens from the path; its page only from its address ----
  const parole = () => [...d.querySelectorAll('#family-list-parole > *')].map(e => e.classList.contains('family-fold') ? 'Verbs>' : e.classList.contains('fold-list') ? '[…]' : e.querySelector('.section-name').textContent);
  d.getElementById('section-pill').click();
  ok(parole().join('|') === 'Nouns|Adjectives|Verbs>|[…]|Adverbs and conjunctions|Numbers' && !d.getElementById('scene-go') && !/Le scene/.test(d.getElementById('section-bar').textContent), `Parole: no Le scene in the menu (${parole().join(' | ')})`);
  d.getElementById('section-pill').click();
  const typed = new Promise(r => w.addEventListener('hashchange', () => w.setTimeout(r, 0), { once: true }));
  w.location.hash = '#/scene';
  await typed;
  const C = d.getElementById('container');
  ok(C.dataset.view === 'setup' && C.dataset.page === 'scene' && ev('sceneOn') && ev('subject') === 'nouns' && w.location.hash === '#/scene' && d.title === 'Il Mazzo · Le scene',
     'it opens Le scene in the section’s place, at #/scene');
  ok(d.querySelector('.pill-name').textContent === 'Scenes' && d.getElementById('bell') && d.getElementById('italiano-strip'), 'the pill says Scenes; the bell and Il mio italiano stay');
  const pick = d.querySelector('[data-scene-open="cucina"]');
  ok(pick && /La cucina/.test(pick.textContent) && /0\s*\/ 133/.test(pick.querySelector('.sc-pick-count').textContent), 'a card for La cucina: 0 / 133');
  const marks = () => [...d.querySelectorAll('[data-gloss]')].map(e => e.dataset.gloss).filter(k => k !== 'auto' && k !== 'own' && !ev(`!!GLOSS[${JSON.stringify(k)}]`));
  ok(marks().length === 0, `every Italian label on the page has its gloss${marks().length ? ` — not: ${marks().join(', ')}` : ''}`);

  // ---- Playing La cucina ----
  pick.click();
  ok(C.dataset.view === 'scena' && w.location.hash === '#/scene/cucina' && d.title === 'Il Mazzo · La cucina' && d.querySelectorAll('#sc-svg [data-thing][tabindex="0"]').length === 133,
     'the picture, full page, at #/scene/cucina: each of the 133 things a button you can reach from the keyboard');
  ok(marks().length === 0, 'every Italian label on it has its gloss');
  const card = () => d.getElementById('sc-card'), input = () => d.getElementById('sc-answer'), hint = () => d.getElementById('sc-hint').textContent;
  const tap = k => d.querySelector(`#sc-svg [data-thing="${k}"] path, #sc-svg [data-thing="${k}"] rect, #sc-svg [data-thing="${k}"] circle, #sc-svg [data-thing="${k}"] ellipse`).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = v => { input().value = v; input().dispatchEvent(new w.Event('input', { bubbles: true })); d.getElementById('sc-go').click(); };
  const stats = k => (JSON.parse(w.localStorage.getItem('sostantivi-stats-v1') || '{}')[k]) || null;
  const srs = k => (JSON.parse(w.localStorage.getItem('sostantivi-stats-v1:srs') || '{}')[k]) || null;
  const named = () => (JSON.parse(w.localStorage.getItem('mazzo-scene-v1') || '{}').cucina || { n: {} }).n;
  const count = () => [d.getElementById('sc-done').textContent, d.getElementById('sc-ok').textContent, d.getElementById('sc-miss').textContent].join('/');
  const toast = () => d.getElementById('sc-toast').hidden ? '' : d.getElementById('sc-toast').textContent;

  tap('orologio');
  ok(!card().hidden && d.getElementById('sc-card-label').textContent === 'Che cos’è?' && d.getElementById('sc-card-answer').hidden && !/clock/.test(card().textContent)
     && d.querySelector('[data-thing="orologio"]').classList.contains('is-sel'), 'click the clock: the card asks Che cos’è? — no English, the picture is the question — and the clock is marked');
  type('');
  ok(!card().classList.contains('is-retype') && !stats('orologio'), 'an empty answer is never checked');
  type('orologio');
  ok(/articolo/.test(hint()) && !card().classList.contains('is-retype') && !stats('orologio') && !named().orologio, 'no article: a hint (+ articolo), not a miss — nothing recorded');
  type('il orologio');
  ok(card().classList.contains('is-retype') && d.getElementById('sc-card-it').textContent === 'l’orologio' && /the clock · mind the article/.test(d.getElementById('sc-card-en').textContent),
     'the wrong article: a miss — the answer and its English shown, “mind the article”');
  ok(stats('orologio').seen === 1 && stats('orologio').wrong === 1 && srs('orologio').b === 1 && srs('orologio').h === '0', "a wrong review of il'orologio's card in Sostantivi: box 1, back tomorrow");
  type('la orologio');
  ok(card().classList.contains('is-retype') && !named().orologio && stats('orologio').seen === 1, 'retyped wrong: still to type, and not counted again');
  type("l'orologio");
  ok(card().hidden && named().orologio[0] === 2 && count() === '1/0/1' && /l’orologio.*the clock.*tomorrow’s Ripasso/.test(toast()) && stats('orologio').seen === 1,
     'typed right: named, after a miss — the toast says back in tomorrow’s Ripasso; the retype is not scored');
  ok(d.querySelector('.sc-tag[data-tag="orologio"].is-miss .sc-tag-text').textContent === 'l’orologio', 'a terracotta tag: l’orologio');

  tap('radio');
  type('La Radio');
  ok(card().hidden && named().radio[0] === 1 && count() === '2/1/1' && stats('radio').seen === 1 && stats('radio').wrong === 0 && srs('radio').h === '1' && /review for its card/.test(toast()),
     'right first time (capitals forgiven): a right review of its card, a gold tag');
  ok(d.querySelector('.sc-tag[data-tag="radio"]:not(.is-miss)'), 'the gold one');
  const hist = ev("loadHist('nouns', 'en-it')[today()]");
  ok(hist && hist.n >= 2, "and today's history in Sostantivi counts them");

  tap('parete');
  type('il muro');
  ok(named().parete[0] === 1 && /yes, and here it’s la parete/.test(toast()), 'the picture’s other names are right too: il muro for the wall — “yes, and here it’s la parete”');
  tap('nuvola');
  type('le nuvole');
  ok(named().nuvola[0] === 1, 'and a plural where it shows several: le nuvole');
  tap('mattarello');
  type('il matterello');
  ok(named().mattarello[0] === 1, "and the deck's own alternatives: il matterello");
  tap('ciabatta');
  type('le pantofole');
  ok(named().ciabatta[0] === 1, 'le pantofole for the slippers');

  tap('pentola');
  ok(d.getElementById('sc-skip').textContent === 'Skip', 'the way past a name you don’t know: Skip, in English as in a round');
  d.getElementById('sc-skip').click();
  ok(card().classList.contains('is-retype') && stats('pentola').wrong === 1 && d.getElementById('sc-card-it').textContent === 'la pentola', 'Skip: the answer, to type — a wrong review');
  d.getElementById('sc-close').click();
  ok(card().hidden && !named().pentola && !d.querySelector('[data-thing="pentola"].is-sel'), '× closes the card; the pot is still to name');
  tap('pentola');
  type('la pentola');
  ok(named().pentola[0] === 2 && stats('pentola').seen === 1, 'named on the next try: still after a miss (terracotta), and not scored twice');

  tap('radio');
  ok(card().hidden && /la radio.*the radio/.test(toast()), 'a thing already named: its name again, no card');
  ok(ev('lockAnswer.toString().length') > 0 && !d.querySelector('#sc-answer[disabled]'), 'the answer box is never disabled');

  // the keyboard: a thing reached with Tab, named with Enter
  const g = d.querySelector('#sc-svg [data-thing="sedia"][tabindex="0"]');
  g.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(!card().hidden && ev("scenePlay.sel") === 'sedia', 'Enter on a thing opens its card');
  input().value = 'la sedia';
  input().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(card().hidden && named().sedia[0] === 1, 'Enter in the box checks it');
  g.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(card().hidden, 'named already: no card');
  d.querySelector('#sc-svg [data-thing="tavolo"][tabindex="0"]').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  input().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(card().hidden && !named().tavolo, 'Escape closes the card');

  // the accents
  tap('caffè');
  input().value = 'il caff';
  d.querySelector('[data-sc-key="è"]').click();
  ok(input().value === 'il caffè', 'the accent keys type into the answer');
  d.getElementById('sc-go').click();
  ok(named()['caffè'][0] === 1, 'il caffè');

  // Nomi: sì / no
  d.getElementById('sc-tags').click();
  ok(d.getElementById('sc-svg').classList.contains('tags-off') && d.getElementById('sc-tags').getAttribute('aria-pressed') === 'false', 'Nomi: no hides the tags');
  d.getElementById('sc-tags').click();
  ok(!d.getElementById('sc-svg').classList.contains('tags-off'), 'Nomi: sì shows them');

  // ---- Kept: back in another session ----
  const store = {};
  for (const k of ['mazzo-scene-v1', 'sostantivi-stats-v1', 'sostantivi-stats-v1:srs', 'flipcards-subject']) store[k] = w.localStorage.getItem(k);
  ok(ev("storageKeys().includes('mazzo-scene-v1')") && ev("syncedKeys().get('mazzo-scene-v1')") === 'scene' && ev("buildBackup().data['mazzo-scene-v1']") === store['mazzo-scene-v1'],
     'saved in mazzo-scene-v1: backed up, and synced');
  let R = boot(store, at('#/scene/cucina'));
  ok(R.errors.length === 0 && R.d.getElementById('container').dataset.view === 'scena' && R.w.location.hash === '#/scene/cucina' && R.d.querySelectorAll('.sc-tag').length === 9
     && R.d.getElementById('sc-done').textContent === '9', 'a link to the picture opens it, with what you named: 9 tags');
  ok(R.ev('history.state && history.state.mazzoParent') === '#/scene', 'the page of pictures is the step back');
  R.d.getElementById('sc-exit').click();
  ok(R.d.getElementById('container').dataset.view === 'setup' && R.d.getElementById('container').dataset.page === 'scene' && /9\s*\/ 133/.test(R.d.querySelector('.sc-pick-count').textContent),
     'Esci: back to Le scene, 9 / 133 on its card');

  // ---- Ricomincia: the tags go, the reviews stay ----
  R.d.querySelector('[data-scene-open="cucina"]').click();
  R.d.getElementById('sc-restart').click();
  const after = JSON.parse(R.w.localStorage.getItem('mazzo-scene-v1')).cucina;
  ok(R.d.querySelectorAll('.sc-tag').length === 0 && R.d.getElementById('sc-done').textContent === '0' && after.r > 0 && Object.keys(after.n).length === 0,
     'Ricomincia: every tag off, the count back to 0');
  ok(JSON.parse(R.w.localStorage.getItem('sostantivi-stats-v1')).radio.seen === 1, 'and the cards keep their reviews');

  // ---- Leaving: the menu's sections and the Back button ----
  const leaving = w.location.hash;
  ev('sceneExit()');
  for (const t0 = Date.now(); w.location.hash === leaving && Date.now() - t0 < 3000;) await wait(10);   // Esci steps back in the history (to #/scene): wait for the step (a fixed 30 ms was too short on a busy machine)
  d.getElementById('section-pill').click();
  d.querySelector('#family-list-parole [data-subject="adjectives"]').click();
  ok(!ev('sceneOn') && !C.dataset.page && ev('subject') === 'adjectives' && w.location.hash === '#/aggettivi', 'a section from the menu leaves Le scene');
  ev("applyRoute(parseRoute('#/scene/cucina')); syncRoute();");
  ok(C.dataset.view === 'scena' && ev('sceneOn') && w.location.hash === '#/scene/cucina', 'an address straight to a picture opens it');
  ev("applyRoute(parseRoute('#/sostantivi')); syncRoute();");
  ok(C.dataset.view === 'setup' && !ev('sceneOn') && !C.dataset.page && ev('subject') === 'nouns' && !ev('scenePlay'), 'and one to a section leaves it');
  ok(ev("JSON.stringify(parseRoute('#/scene/nowhere'))") === JSON.stringify({ page: 'scene', view: null }) && ev("routeHash({ page: 'scene', view: 'cucina' })") === '#/scene/cucina',
     'a picture that isn’t there: the page of pictures');

  // ---- Two devices: the later fresh start stands; names since, on either, kept as first named ----
  const m = (b, l, r) => ev(`syncMergeScenes(${JSON.stringify(b)}, ${JSON.stringify(l)}, ${JSON.stringify(r)})`);
  const mg = m({}, { cucina: { r: 100, n: { radio: [1, 150], sedia: [2, 300], tavolo: [1, 120] } } }, { cucina: { r: 200, n: { radio: [2, 250], pentola: [1, 260], sedia: [1, 210] } } });
  ok(mg.cucina.r === 200 && !mg.cucina.n.tavolo && mg.cucina.n.radio[0] === 2 && mg.cucina.n.pentola[0] === 1 && mg.cucina.n.sedia[0] === 1 && mg.cucina.n.sedia[1] === 210,
     'the later Ricomincia wins; what was named before it goes (here il tavolo, and the first la radio); a thing named on both since keeps its first naming');
  ok(JSON.stringify(m(undefined, null, { cucina: { r: 0, n: { radio: [1, 5] } } })) === JSON.stringify({ cucina: { r: 0, n: { radio: [1, 5] } } }), 'one side only: kept as it is');

  // ---- A phone: Il Mazzo's own keyboard ----
  let P = boot({ 'flipcards-subject': 'nouns' }, at('#/scene/cucina'));
  P.ev('setOwnKeyboard(true)');
  const PC = P.d.getElementById('container');
  ok(PC.classList.contains('own-kb') && P.d.getElementById('sc-answer').hasAttribute('readonly'), 'a phone: the answer box takes Il Mazzo’s keys, so the phone’s own never opens');
  P.d.querySelector('#sc-svg [data-thing="sole"] circle, #sc-svg [data-thing="sole"] path').dispatchEvent(new P.w.MouseEvent('click', { bubbles: true }));
  ok(PC.dataset.scCard === '1' && !P.d.getElementById('sc-card').hidden, 'a thing tapped: the card, as a sheet over the keyboard');
  for (const ch of ['i', 'l', 'space', 's', 'o', 'l', 'e', 'x', 'del']) P.d.querySelector(`#mz-kb [data-k="${ch}"]`).click();
  ok(P.d.getElementById('sc-answer').value === 'il sole', `typed on its keys: ${P.d.getElementById('sc-answer').value}`);
  P.d.querySelector('#mz-kb [data-k="go"]').click();
  ok(P.d.getElementById('sc-card').hidden && !PC.dataset.scCard && JSON.parse(P.w.localStorage.getItem('mazzo-scene-v1')).cucina.n.sole[0] === 1, 'its → checks it: il sole, named');
  ok(P.errors.length === 0, 'no errors');

  await wait(0);
  ok(B.errors.length === 0, 'no errors along the way');
  done();
})();
