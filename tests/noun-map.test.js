// La mappa: the nouns page is the map. The picks and Start come first; then a line of
// squares per topic in the grid's colours (strongest first, the untried plain at the end,
// those in the deck outlined), and beside it a panel: tap a topic and its nouns open
// there, each one tap away from the deck. The % is how much of the topic you know (knowState:
// the track record), the known first along the line; topics ranked by it. The grid folds away below.
const { boot, ok, done } = require('./harness');

const stats = { casa: { seen: 6, wrong: 0 }, cane: { seen: 5, wrong: 4 }, gatto: { seen: 2, wrong: 1 }, libro: { seen: 8, wrong: 1 }, acqua: { seen: 3, wrong: 3 } };
// Known, by the track record: casa (6 of 6) and libro (7 of 8) are; cane, gatto and acqua aren't
let B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(stats) });
const map = () => B.d.getElementById('noun-map');
const panel = () => B.d.getElementById('map-panel');
const row = k => map().querySelector(`.map-row[data-topic="${k}"]`);
const redraw = () => B.ev("document.getElementById('noun-map').innerHTML = nounMapInner()");   // what the next frame does
ok(B.errors.length === 0 && map() && map().querySelectorAll('.map-row').length === 40, 'the nouns page shows The map: a line for each of its 40 topics');

// ---- The page: the picks and Start first, then the map; no theme chips; the grid folded ----
const parts = [...B.d.querySelectorAll('.setup-main > *')].map(e => e.id || e.className.split(' ')[0]);
ok(B.d.getElementById('hand').compareDocumentPosition(B.d.getElementById('noun-map')) & 4 && parts.indexOf('noun-map') < parts.indexOf('grid-fold')
   && B.d.querySelector('#hand #start-btn') && B.d.querySelector('#hand #start-btn + #spasso-btn') && B.d.querySelector('.setup-foot #setup-meta') && B.d.querySelector('.setup-foot #audio-row') && !B.d.querySelector('#setup-more'),
    `the hand — Start, with Hands-free beside it — comes above the map; your progress and the voice at the foot (${parts.filter(x => x !== 'theme-row').join(' → ')})`);
ok(B.d.getElementById('theme-row').hidden && B.d.getElementById('verb-grid').closest('details.grid-fold') && !B.d.getElementById('grid-fold').open
   && /Every noun, one by one \(1697\)/.test(B.d.querySelector('.grid-fold summary').textContent), 'the theme chips give way to the map; the 1697 nouns fold away underneath');
// Its tiles are made when the fold opens, not on every redraw of the page (Dec 2026: two-thirds of its elements)
{ const was = B.ev('[...selectedNouns]'), wasTopics = B.ev('deckTopics'), fold = B.d.getElementById('grid-fold');
  B.ev("selectedNouns = new Set(['casa', 'cane']); updateReadout();");
  const empty = !B.d.querySelector('#verb-grid .verb-chip');
  fold.open = true; fold.dispatchEvent(new B.w.Event('toggle'));
  ok(empty && B.d.querySelectorAll('#verb-grid .verb-chip').length === 1697 && [...B.d.querySelectorAll('#verb-grid .verb-chip:not(.unselected)')].map(c => c.dataset.noun).sort().join() === 'cane,casa',
     'folded, the grid has no tiles; opened, all 1697, lit for the words in your deck');
  fold.open = false;
  B.ev(`selectedNouns = new Set(${JSON.stringify(was)}); deckTopics = ${JSON.stringify(wasTopics)}; updateReadout();`); }
ok(B.d.querySelector('.container').dataset.map === '1' && ['presente', 'participi', 'adjectives', 'determiners', 'pronouns', 'expressions'].every(s => boot({ 'flipcards-subject': s }).d.querySelector('.container').dataset.map === '1') && ['racconti'].every(s => boot({ 'flipcards-subject': s }).d.querySelector('.container').dataset.map === '0'), 'a wide page for the map — every section but the stories');

// ---- A topic's line ----
ok(B.ev('NOUN_THEMES').every(t => row(t.key).querySelectorAll('.map-strip .map-cell').length === t.nouns.length), 'a square for every noun in every topic');
const headKey = () => B.d.getElementById('head-key');   // the key sits in the section's heading, over the squares (Dec 2026, D2)
ok(!map().querySelector('.map-eyebrow') && !map().querySelector('.shade-key') && /The map · English → Italian/.test(map().querySelector('.map-dir').textContent) && map().querySelector('.map-dir').classList.contains('vh')
   && !headKey().hidden && headKey().querySelector('.head-more .shade-key .shade-key-bar') && /in your deck/.test(headKey().querySelector('.shade-key').textContent) && headKey().querySelector('details.map-how'),
   'no "The map ·" line or key above the rows (the direction stays for screen readers); the grid\'s colour key is behind the heading\'s ⓘ');
const topicOf = k => B.ev(`NOUN_THEMES.find(t => t.nouns.includes(${JSON.stringify(k)})).key`);
const animali = row(topicOf('cane'));
const titles = [...animali.querySelectorAll('.map-strip .map-cell')].map(c => c.getAttribute('title'));
const firstNew = titles.findIndex(x => /not tried yet/.test(x));
ok(titles.slice(0, firstNew).every(x => /right \d+ of \d+/.test(x)) && titles.slice(firstNew).every(x => /not tried yet/.test(x)), 'tried squares first, coloured; the untried plain at the end');
const casaTitles = [...row(topicOf('casa')).querySelectorAll('.map-cell')].map(c => c.getAttribute('title'));
ok(titles.some(x => /right 1 of 2 · 4 more right answers to count/.test(x)) && casaTitles.some(x => /^.+ — .+: right 6 of 6 · known$/.test(x)), 'each square\'s tooltip says whether it\'s known — or what it still needs');
const order = titles.slice(0, firstNew).map(x => x.split(' — ')[0]);
const rateOf = it => { const k = B.ev(`NOUN_ITEMS.find(n => n.it === ${JSON.stringify(it)}).noun`); return stats[k].wrong / stats[k].seen; };
const knownIts = ['casa', 'libro'].map(k => B.ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).it`));
const rest = order.filter(it => !knownIts.includes(it));
ok(order.slice(0, order.length - rest.length).every(it => knownIts.includes(it)) && rest.every((it, i) => i === 0 || rateOf(rest[i - 1]) <= rateOf(it)), `the known first along the line, then the rest green to red (${order.join(', ')})`);
ok([...row(topicOf('casa')).querySelectorAll('.map-cell.known')].length === B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('casa'))}).nouns.filter(k => ['casa', 'libro'].includes(k)).length`) && !row(topicOf('cane')).querySelector('.map-cell.known') === !B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('cane'))}).nouns.some(k => ['casa', 'libro'].includes(k))`), 'the known squares are dotted — what the % counts');
// ---- The percentage: how much of the topic you know ----
const pctOf = key => B.ev(`(() => { const t = NOUN_THEMES.find(t => t.key === ${JSON.stringify(key)}); return Math.round(t.nouns.filter(k => ['casa', 'libro'].includes(k)).length / t.nouns.length * 100); })()`);
const shown = key => row(key).querySelector('.map-score').textContent;
ok(shown(topicOf('casa')) === `${pctOf(topicOf('casa'))}%` && shown(topicOf('casa')) !== '0%' && shown(topicOf('cane')) === `${pctOf(topicOf('cane'))}%`,
   `the % is the share of the topic's nouns you know: casa's topic ${shown(topicOf('casa'))}, cane's ${shown(topicOf('cane'))} (gatto, right 1 of 2, doesn't count yet)`);
ok(row('forme').querySelector('.map-score').textContent === '0%' && row('forme').querySelector('.map-score').classList.contains('untried'), 'a topic not started: 0%, faded');
const scores = [...map().querySelectorAll('.map-rows .map-row')].map(r => parseInt(r.querySelector('.map-score').textContent, 10));
const keysNow = [...map().querySelectorAll('.map-rows .map-row')].map(r => r.dataset.topic);
ok(scores.every((x, i) => i === 0 || scores[i - 1] >= x) && keysNow[0] === [topicOf('casa'), topicOf('libro')].sort((a, b) => pctOf(b) - pctOf(a))[0] && !map().querySelector('[data-map-sort]') && !map().querySelector('#map-hide'),
   'topics by how much you know, the highest at the top — always, with no sort or hide links');
{ const how = [...headKey().querySelectorAll('.map-how .how-table tr')].map(r => `${r.querySelector('th').textContent}: ${r.querySelector('td').textContent}`);
  ok(['Right answers: 5 or more', 'Days: right on 3 different days', 'Last 10 answers: no more than 3 wrong', 'Last 20 answers: no more than 1 in 3 wrong (6 of 20)', 'In a row: never 3 wrong, unless 3 right since'].every(x => how.includes(x))
     && /^Known \(the dotted square\) needs all five/.test(headKey().querySelector('.map-how .how-lead').textContent) && how.some(x => x.startsWith('%: how much of the topic is known')),
     `How it's scored: what known needs, row by row, and what the % means (${how.join(' · ')})`); }

// ---- The panel ----
ok(panel().querySelector('.prog-title').textContent === 'Nouns progress' && panel().querySelectorAll('.prog-num').length === 3 && [...panel().parentNode.children].map(e => e.id).join() === 'pale,map-tiles,map-panel',
   'before a topic is opened, the column: your palest words, the tiles, and how your nouns are going');
row(topicOf('cane')).querySelector('.map-head').click();
ok(panel().querySelector('.endings-title').textContent === B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('cane'))}).label`)
   && row(topicOf('cane')).classList.contains('open') && /To work on/.test(panel().textContent), 'tap one (here, or its line on the map): its nouns open in the panel beside the map');
B.ev(`mapOpen = ${JSON.stringify(topicOf('casa'))}`); redraw();
ok(/Known/.test(panel().textContent) && [...panel().querySelectorAll('.endings-note')].find(g => /Known/.test(g.textContent)).textContent.includes(B.ev("NOUN_ITEMS.find(n => n.noun === 'casa').it"))
   && new RegExp(`${B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('casa'))}).nouns.filter(k => ['casa', 'libro'].includes(k)).length`)} of \\d+ known`).test(panel().querySelector('.map-sum').textContent),
   'in the panel: To work on, Known, Not tried yet — and how many of the topic you know');
B.ev(`mapOpen = ${JSON.stringify(topicOf('cane'))}`); redraw();
const firstChip = panel().querySelector('.map-tiles .map-tile');
ok(firstChip.textContent.includes(B.ev("NOUN_ITEMS.find(n => n.noun === 'cane').it")) && /Right 1 of 5/.test(firstChip.title) && firstChip.querySelector('.verb-chip-italian') && firstChip.classList.contains('shaded')
   && firstChip.classList.contains('unselected'), 'weakest first, as the grid\'s tiles: shaded by your record, dashed while not in the deck');

// ---- The panel's actions are buttons (the panel is fixed and scrolls inside itself: hand-dock) ----
const acts = panel().querySelector('.map-actions');
ok(acts.querySelector('button.submit.map-addall[data-map-pick="all"]') && /＋ Add all \d+/.test(acts.textContent)
     && acts.querySelector('button.submit.secondary.map-practise[data-map-pick="unknown"]') && /▶ Practise the \d+ not yet known/.test(acts.textContent),
     'the actions are the game\'s buttons: dark to add the whole topic, outlined to practise the ones not yet known');

// ---- One noun at a time ----
firstChip.click();
ok(B.ev('selectedNouns.has("cane")') && B.d.getElementById('selected-count').textContent === '1' && !panel().querySelector('[data-map-noun="cane"]').classList.contains('unselected')
   && /● 1 in your deck/.test(row(topicOf('cane')).textContent) && row(topicOf('cane')).querySelector('.map-cell.in'), 'tap a noun: it\'s in the deck — solid, with the gold mark; its square outlined; the topic says how many');
panel().querySelector('[data-map-noun="cane"]').click();
ok(!B.ev('selectedNouns.has("cane")') && !/in your deck/.test(row(topicOf('cane')).querySelector('.map-name').textContent), 'tap again: out');

// ---- Whole topics, added up ----
const topicSize = k => B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(k)}).nouns.length`);
panel().querySelector('[data-map-pick="all"]').click();
const animaliN = topicSize(topicOf('cane'));
ok(B.ev('selectedNouns.size') === animaliN && /✓ In your deck — take out/.test(panel().textContent) && row(topicOf('cane')).querySelector('.map-add.in'), `Add all: the whole topic (${animaliN}) is in — its line says ✓ In deck`);
{ // the row's button is a dock card in small (Dec 2026, C2 of the canvas "Il Mazzo — the map's buttons"): ＋ or ✓ and the topic's count drawn by CSS, the words kept for screen readers
  const inBtn = row(topicOf('cane')).querySelector('.map-add.in'), outBtn = row(topicOf('casa')).querySelector('.map-add:not(.in)');
  const card = b => b.querySelector('.map-card');
  ok(card(inBtn) && card(inBtn).getAttribute('aria-hidden') === 'true' && card(inBtn).dataset.n === String(animaliN) && inBtn.querySelector('.vh').textContent === '✓ In deck' && inBtn.textContent === '✓ In deck',
     `in the deck: a card with the topic's ${animaliN} on it, and the words ✓ In deck for screen readers`);
  ok(card(outBtn) && card(outBtn).dataset.n === String(topicSize(topicOf('casa'))) && outBtn.textContent === '＋ Add' && /in your deck/.test(outBtn.title),
     'not in it: the dashed card with its count, the words ＋ Add, the tooltip saying what a tap does');
  const css = [...B.d.querySelectorAll('style')].map(s => s.textContent).join('\n');
  ok(/\.map-card::before \{ content: '＋'; content: '＋' \/ '';/.test(css) && /\.map-add\.in \.map-card::before \{ content: '✓'; content: '✓' \/ ''; \}/.test(css) && /\.map-card::after \{ content: attr\(data-n\); content: attr\(data-n\) \/ '';/.test(css),
     'the card\'s ＋ / ✓ and count come from CSS, hidden from screen readers (with a plain fallback where alt text isn\'t understood)'); }
row(topicOf('casa')).querySelector('.map-head').click();
ok(!panel().querySelector('[data-map-pick="new"]') && !/not tried<\/button>|Add the \d+ not tried/.test(panel().innerHTML), 'no button to add the untried ones (Nov 2026: it made way for the words you know)');
panel().querySelector('[data-map-pick="all"]').click();
panel().querySelector('[data-map-pick="none"]').click();
ok(!B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('casa'))}).nouns.some(k => selectedNouns.has(k))`) && B.ev('selectedNouns.has("cane")') === !B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('casa'))}).nouns.includes("cane")`),
   'Take all out: just that topic leaves the deck');

// ---- The picks above, and the map follows ----
B.ev("nounData.forEach(n => selectedNouns.add(n.noun)); deckTopics = null; updateReadout();");
redraw();
ok(B.ev('NOUN_THEMES').every(t => new RegExp(`● ${t.nouns.length} in your deck`).test(row(t.key).textContent)), 'Select all, above: every topic shows all its nouns in the deck');
B.ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
redraw();
ok(!map().querySelector('.map-indeck') && !map().querySelector('.map-cell.in:not(.new)') && B.ev('selectedNouns.size') === 0, 'Clear all: none');

// ---- Practise the ones not yet known: picked, and off ----
row(topicOf('cane')).querySelector('.map-head').click();
row(topicOf('cane')).querySelector('.map-head').click();
ok(!map().querySelector('.map-row.open') && panel().querySelector('.prog-title') && !map().querySelector('#map-tiles').hidden, 'tap an open topic\'s line again to close it');
row(topicOf('cane')).querySelector('.map-head').click();
const notKnown = B.ev(`mapNotKnown(mapTopic(NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('cane'))}), new Map(NOUN_ITEMS.map(n => [n.noun, n])))).map(c => c.key)`);
const openSize = B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('cane'))}).nouns.length`);
const deckBefore = B.ev('[...selectedNouns].sort().join()');
panel().querySelector('[data-map-pick="unknown"]').click();
ok(B.d.querySelector('.container').dataset.view === 'game' && notKnown.length > 0 && notKnown.length <= openSize && B.ev('deck.length') > 0 && (B.ev('capValue') ? true : B.ev('deck.length') === notKnown.length)
   && B.ev(`deck.every(c => ${JSON.stringify(notKnown)}.includes(c.noun))`),
   `Practise the ones not yet known: a round of exactly those starts — tried or not (${notKnown.length} of ${openSize})`);
ok(B.ev('[...selectedNouns].sort().join()') === deckBefore, '…and your deck is as it was, for afterwards');

// ---- Practise the ones you know (Nov 2026): to keep them fresh ----
B.ev('showSetup()');
const casaKnown = B.ev(`NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('casa'))}).nouns.slice(0, 3)`);
B.ev(`(() => { const k = SUBJECTS.nouns.statsKeys[direction], st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
  for (const w of ${JSON.stringify(casaKnown)}) { st[w] = { seen: 10, wrong: 0 }; srs[w] = { h: '1111111111', b: 3, rd: 3 }; }
  localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs)); })()`);
redraw();
row(topicOf('casa')).querySelector('.map-head').click();
const knownBtn = panel().querySelector('button.submit.secondary.map-practise[data-map-pick="known"]');
const knownNow = B.ev(`mapTopic(NOUN_THEMES.find(t => t.key === ${JSON.stringify(topicOf('casa'))}), new Map(NOUN_ITEMS.map(n => [n.noun, n]))).cells.filter(c => c.known).map(c => c.key)`);
ok(!!knownBtn && knownBtn.textContent === `▶ Practise the ${knownNow.length} you know` && knownNow.length >= 3, `the topic's panel offers the words you know: ${knownBtn && knownBtn.textContent}`);
const deckBefore2 = B.ev('[...selectedNouns].sort().join()');
knownBtn.click();
ok(B.d.querySelector('.container').dataset.view === 'game' && (B.ev('capValue') ? B.ev('deck.length') > 0 : B.ev('deck.length') === knownNow.length) && B.ev(`deck.every(c => ${JSON.stringify(knownNow)}.includes(c.noun))`),
   `Practise the ones you know: a round of exactly those starts (${knownNow.length})`);
ok(B.ev('[...selectedNouns].sort().join()') === deckBefore2, '…and your deck is as it was, for afterwards');

// ---- Hide, direction ----
B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(stats) });
B.ev("direction = 'it-en'; stats = loadStats(); showSetup();");
ok(B.ev('direction') === 'it-en' && !!B.d.querySelector('#noun-map .map-cell:not(.new)') && /English → Italian/.test(B.d.querySelector('#noun-map .map-dir').textContent),
   'IT → EN chosen: it stays chosen, and the map still shows the English → Italian record (the % is that way only)');
ok(B.errors.length === 0, 'no errors along the way');
// ---- Each row: the known first, then the rest — each green to red (Nov 2026) ----
const [redKnown, greenNot] = B.ev('NOUN_THEMES[0].nouns.slice(0, 2)');
B.ev(`(() => { const st = readStats('nouns', 'en-it'); st[${JSON.stringify(redKnown)}] = { seen: 10, wrong: 4 }; st[${JSON.stringify(greenNot)}] = { seen: 10, wrong: 1 };
  localStorage.setItem(SUBJECTS.nouns.statsKeys['en-it'], JSON.stringify(st)); stats = loadStats();
  const s = loadSrs('nouns', 'en-it'); s[${JSON.stringify(redKnown)}] = { b: 4, d: today() + 8, l: today(), h: '1111111111', rd: 3 }; s[${JSON.stringify(greenNot)}] = { b: 1, d: today() + 1, l: today(), h: '1111111000', rd: 3 };
  saveSrs('nouns', 'en-it', s); })()`);
const row0 = B.ev(`(() => { const x = mapTopic(NOUN_THEMES[0], new Map(NOUN_ITEMS.map(n => [n.noun, n])), loadSrs('nouns', 'en-it'), readStats('nouns', 'en-it')); return x.cells.map(c => ({ key: c.key, known: c.known })); })()`);
const iRed = row0.findIndex(c => c.key === redKnown), iGreen = row0.findIndex(c => c.key === greenNot);
ok(row0[iRed].known && !row0[iGreen].known && iRed < iGreen, 'a known word, even with a red history, comes before a greener one not yet known');
ok(B.ev(`(() => { const byKey = new Map(NOUN_ITEMS.map(n => [n.noun, n])); return NOUN_THEMES.every(t => { const x = mapTopic(t, byKey); const r = x.tried.map(c => c.rate || 0);
  const k = x.tried.filter(c => c.known).length, run = a => a.every((v, i) => i === 0 || a[i - 1] <= v), days = c => (c.fade ? c.age : 0);
  const kn = x.tried.slice(0, k), knownRun = kn.every((c, i) => i === 0 || days(kn[i - 1]) < days(c) || (days(kn[i - 1]) === days(c) && (kn[i - 1].rate || 0) <= (c.rate || 0)));
  return kn.every(c => c.known) && knownRun && run(r.slice(k)) && x.cells.slice(x.tried.length).every(c => !c.seen && !c.known); }); })()`),
   "every topic: the known squares first (fresh, then fading by days — Dec 2026), then the rest green to red — and the ones not tried yet last");
{ // Dec 2026 (Nassim): green to red, and no paler shading for few tries — two words wrong half the time look the same
  const ks = B.ev('NOUN_THEMES[1].nouns.slice(0, 6)');
  const recs = [[2, 1], [10, 5], [2, 0], [4, 0], [8, 3], [4, 2]];   // [seen, wrong]: pale red, dark red, pale olive, dark olive, half-way brown (not known: 5 of 8), mid red
  B.ev(`(() => { const st = readStats('nouns', 'en-it'), s = loadSrs('nouns', 'en-it'); ${JSON.stringify(ks)}.forEach((k, i) => { st[k] = { seen: ${JSON.stringify(recs)}[i][0], wrong: ${JSON.stringify(recs)}[i][1] }; delete s[k]; });
    localStorage.setItem(SUBJECTS.nouns.statsKeys['en-it'], JSON.stringify(st)); saveSrs('nouns', 'en-it', s); stats = loadStats(); })()`);
  const order = B.ev(`mapTopic(NOUN_THEMES[1], new Map(NOUN_ITEMS.map(n => [n.noun, n])), loadSrs('nouns', 'en-it'), readStats('nouns', 'en-it')).tried.filter(c => !c.known).map(c => c.key)`)
    .filter(k => ks.includes(k)).map(k => ks.indexOf(k));
  ok(order.join() === '3,2,4,1,5,0', `learning squares green to red, the most tried first among equals (${order})`);
  const cs = B.ev(`mapTopic(NOUN_THEMES[1], new Map(NOUN_ITEMS.map(n => [n.noun, n])), loadSrs('nouns', 'en-it'), readStats('nouns', 'en-it')).cells.filter(c => ${JSON.stringify(ks)}.includes(c.key)).map(c => [c.key, mapCellStyle(c)])`);
  const styleOf = i => cs.find(c => c[0] === ks[i])[1];
  ok(styleOf(0) === styleOf(1) && styleOf(1) === styleOf(5) && styleOf(2) === styleOf(3) && styleOf(0) !== styleOf(2),
     'wrong 1 of 2 and 5 of 10 are the same terracotta; right 2 of 2 and 4 of 4 the same olive — no paler squares for few tries'); }
// ---- In panetteria (Nov 21, 2026): at the bakery ----
{
  const P = boot({ 'flipcards-subject': 'nouns' });
  const top = P.ev("(() => { const t = SUBJECTS.nouns.themes.find(t => t.key === 'panetteria'); return t ? { label: t.label, en: t.en, n: t.nouns.length, nouns: t.nouns } : null; })()");
  ok(top && top.label === 'In panetteria' && top.en === 'At the bakery' && top.n === 34 && !!P.d.querySelector('#noun-map .map-row[data-topic="panetteria"]'),
     'In panetteria: a row of its own on the map — 34 nouns, from la pagnotta to il vassoio');
  const fresh = ['pagnotta', 'grissino', 'focaccia', 'cornetto', 'sfogliatella', 'mollica', 'vassoio', 'bignè'];
  ok(fresh.every(k => P.ev(`(() => { const n = SUBJECTS.nouns.items.find(n => n.noun === ${JSON.stringify(k)}); return !!n && !!n.note && Number.isFinite(rankOf(n.noun)); })()`)),
     'the new ones are full nouns: an article, a note on where the word comes from, and a place by frequency');
  ok(['pane', 'torta', 'biscotto', 'farina'].every(k => top.nouns.includes(k)) && !top.nouns.includes('scontrino') && !P.ev("SUBJECTS.nouns.themes.find(t => t.key === 'cibo').nouns.includes('pane')"),
     'il pane and la torta, in the app before it, are here and no longer in Cibo (Dec 31 2026: one topic a noun); lo scontrino is back in Negozio');
  ok(P.errors.length === 0 && P.warns.length === 0, 'no errors or warnings');
}
// ---- Giardino e orto, to 50 (Nov 21, 2026): mostly words of its own ----
{
  const G = boot({ 'flipcards-subject': 'nouns' });
  const g = G.ev("(() => { const th = SUBJECTS.nouns.themes, t = th.find(t => t.key === 'giardino-orto'); return { n: t.nouns.length, only: t.nouns.filter(n => !th.some(x => x.key !== t.key && x.nouns.includes(n))).length, has: ['vanga', 'carriola', 'serra', 'terriccio', 'rosmarino', 'lombrico', 'coccinella'].every(k => t.nouns.includes(k)) }; })()");
  ok(g.n === 45 && g.only === 45 && g.has, `Giardino e orto: 45 nouns (il geranio joined with Scenes, Dec 2026), all ${g.only} of them found in no other topic — la vanga, la carriola, la serra, il terriccio, il rosmarino, il lombrico…`);
  ok(G.errors.length === 0 && G.warns.length === 0, 'no errors or warnings');
}
done();
