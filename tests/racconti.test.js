// Racconti (Nov 2026): a family of its own, with an Indice of stories. In the reader, a tap on a word you don't know
// marks it at once — saved there and then, no button, no wait — shows its meaning and makes it a card (its dictionary
// form, the story's sentence as its example). Nov 25: a tap only shows the meaning; Segna, in the word's box, marks it.
// A tap anywhere else closes the box. Marks fade as the card is learnt, and are gone once it's known. A
// marked deck word keeps the deck's key, so practising it anywhere counts (ripasso-anywhere tests that).
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'racconti' });
const { d, ev } = B;
const stored = () => JSON.parse(B.w.localStorage.getItem('mazzo-racconti-words-v1') || '{}');

// ---- The section, its family, and the old story gone ----
ok(B.errors.length === 0 && B.warns.length === 0, `loads with no errors and no data warnings ${B.warns.join(' ')}`);
ok(ev("FAMILIES.map(f => f.name).join('|')") === 'Words|Grammar|Stories' && ev("FAMILIES.find(f => f.key === 'racconti').sections.join()") === 'racconti'
   && !ev("'story' in SUBJECTS") && !ev("[...syncedKeys().keys()].some(k => /racconto-stats|mazzo-story/.test(k))"),
   'Racconti is a family of its own; the old Racconto (La casa di pietra) is gone, and nothing of it syncs');
ok(ev("RACCONTI.every(s => s.paragraphs.every(p => p === '---' || storySegments(s, p).every(sg => !sg.unknown)))"), 'every word of every story reads as something — a deck word, a small word, a name, or the story\'s own');

// ---- The contents (Dec 2026): La mappa's rows, the open story in the panel beside them ----
const panel = () => d.getElementById('map-panel');
ok(!!d.querySelector('.rc-home') && d.querySelectorAll('.rc-row').length === ev('RACCONTI.length') && /Il treno per Boarezzo/.test(d.querySelector('.rc-row .map-it').textContent)
   && /A1 · 1,1\d\d words · about 10 minutes/.test(panel().querySelector('.endings-sub').textContent) && /Leggi/.test(panel().querySelector('.map-actions [data-open]').textContent)
   && /None yet/.test(panel().querySelector('.rc-words').textContent) && /no words marked yet/.test(d.querySelector('.rc-row').textContent) && !d.querySelector('[data-rc-toggle]'),
   `the contents: a row per story, the open one beside them (${panel().querySelector('.endings-sub').textContent}) — no words yet, so nothing to add to your hand`);
ok(d.querySelectorAll('.rc-panel').length === 1 && !d.querySelector('.story-hero'), 'the open story is drawn once, and the old heading and intro are gone');

// ---- Reading, and marking ----
panel().querySelector('[data-open]').click();
const words = () => [...d.querySelectorAll('.rc-w')];
const word = f => words().find(w => w.dataset.f === f);
const pop = () => d.getElementById('rc-pop');
const tap = f => { if (!pop().hidden) d.body.click(); word(f).click(); };   // like a reader: tap away to close a box, then tap the word
const mark = f => { tap(f); pop().querySelector('[data-pop="mark"]').click(); };   // …and press Segna
ok(d.querySelector('.container').dataset.view === 'racconto' && d.querySelectorAll('.rc-para').length > 50 && words().length > 1000 && !!d.querySelector('.rc-break') && !!d.querySelector('.rc-first'),
   `the reader: ${d.querySelectorAll('.rc-para').length} paragraphs, ${words().length} words to tap, a drop cap and the section break`);
word('binario').click();
ok(!pop().hidden && /il binario/.test(pop().textContent) && /Not in your words yet/.test(pop().textContent) && !!pop().querySelector('[data-pop="mark"]')
   && !stored().binario && !word('binario').classList.contains('is-marked'), 'a tap on binario shows what it means, with Segna — but marks nothing');
pop().querySelector('[data-pop="mark"]').click();
const rec = stored().binario;
ok(rec && rec.on === 1 && rec.ref === 'nouns:binario' && rec.story === 'fontanella' && word('binario').classList.contains('is-marked'),
   'Segna: binario is marked, and already saved — nothing more to press, nothing to wait for');
const item = ev("RACCONTI_ITEMS.find(n => n.noun === 'binario')");
ok(item && item.it === 'il binario' && /platform/.test(item.en) && item.example[0] === 'Pago e vado al binario quattro.',
   `its card: ${item && item.it} — ${item && item.en}, with the story's sentence: “${item && item.example[0]}”`);
ok(/il binario/.test(pop().textContent) && /Marked/.test(pop().textContent) && !pop().hidden && !!pop().querySelector('[data-pop="unmark"]'), 'its box says so, and offers Togli instead');

// ---- Nov 25: a tap anywhere closes the box ----
d.querySelector('.rc-title').click();
ok(pop().hidden, 'a tap anywhere on the page closes the box — no need for its ×');
word('binario').click();
word('treno').click();
ok(pop().hidden && !stored().treno && !word('treno').classList.contains('is-marked'), 'with the box open, a tap on another word only closes it — it doesn\'t open that word\'s box, and marks nothing');
word('binario').click();
ev('raccontoSpeakPara = i => { window.__para = i; };');
d.querySelector('.rc-para[data-p="3"] .rc-listen').click();
ok(pop().hidden && ev('window.__para') === 3, 'a button still does its job (here a paragraph read aloud) — and the box closes too');
word('binario').click();
d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(pop().hidden, 'Esc closes it from anywhere');
mark('treno');
ok(words().filter(w => w.dataset.f.toLowerCase() === 'treno').every(w => w.classList.contains('is-marked')) && words().filter(w => w.dataset.f.toLowerCase() === 'treno').length >= 5,
   'marking treno marks it everywhere it appears in the story');
mark('prendo');
const verb = ev("RACCONTI_ITEMS.find(n => n.noun === 'prendere')");
ok(verb && verb.it === 'prendere' && verb.exampleWord === 'prendo' && /io prendo/.test(d.getElementById('rc-pop').textContent), `a verb: prendo → its card is prendere, the example bolding prendo; the meaning shows “io prendo”`);
tap('Rosa');
ok(!stored().rosa && !stored()['name-rosa'] && /A name/.test(pop().textContent) && !pop().querySelector('[data-pop="mark"]'), 'a name (Rosa) shows what it is — with no Segna: it never goes into your deck');
ok(d.getElementById('rc-count').textContent === '3' && !d.getElementById('rc-practise').hidden, 'Ripassa · 3 in the bar');

// ---- Taking a mark off ----
tap('treno');
d.querySelector('#rc-pop [data-pop="unmark"]').click();
ok(stored().treno.on === 0 && !ev("RACCONTI_ITEMS.some(n => n.noun === 'treno')") && !word('treno').classList.contains('is-marked') && d.getElementById('rc-count').textContent === '2',
   'Togli: the mark comes off at once — kept as switched off, so an older mark on another device can\'t bring it back');
const merged = ev(`syncMergeLatest(null, { treno: { on: 0, at: 200 } }, { treno: { on: 1, at: 100 }, cane: { on: 1, at: 150 } })`);
ok(merged.treno.on === 0 && merged.cane.on === 1, 'syncing: each word keeps its newer mark or unmark, from either device');

// ---- Fading as you learn ----
const learnt = (key, h, rd) => ev(`(() => { const k = SUBJECTS.racconti.statsKeys['it-en'], st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
  st[${JSON.stringify(key)}] = { seen: ${h.length}, wrong: ${(h.match(/0/g) || []).length} }; srs[${JSON.stringify(key)}] = { h: ${JSON.stringify(h)}, b: 3, rd: ${rd} };
  localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs)); })()`);
const alpha = f => parseFloat(word(f).style.getPropertyValue('--a') || '0');
const fresh = alpha('prendo');
learnt('binario', '11011', 1);
learnt('prendere', '1111111111', 3);
ev('raccontoRepaint()');
ok(word('binario').classList.contains('is-marked') && alpha('binario') < fresh && alpha('binario') > 0, `half learnt: binario's mark fades (${fresh} → ${alpha('binario')})`);
ok(word('prendo').classList.contains('is-learnt') && !word('prendo').classList.contains('is-marked') && !word('prendo').style.getPropertyValue('--a'),
   'known: prendo\'s mark is gone');
ok(d.getElementById('rc-count').textContent === '1', 'and Ripassa counts only what you\'re still learning');

// ---- Ripassa ----
ev("selectedNouns = new Set(['binario']);");
const keep = ev('[...selectedNouns].sort().join()');
d.getElementById('rc-practise').click();
ok(d.querySelector('.container').dataset.view === 'game' && ev('deck.map(c => c.noun).join()') === 'binario' && ev('subject') === 'racconti',
   'Ripassa: a round of exactly the words still being learnt');
ok(ev('[...selectedNouns].sort().join()') === keep, 'and the section\'s own choice of words is left as it was');
ok(d.querySelector('#feedback') !== null && ev('deck[index].example[0]') === 'Pago e vado al binario quattro.' && ev('deck[index].exampleWord') === 'binario', 'its card carries the sentence you met it in');

// ---- The contents, afterwards: the words in the story's row and panel ----
ev('showSetup()');
const tiles = () => [...panel().querySelectorAll('.rc-tile')];
ok(d.querySelectorAll('.rc-row .map-cell').length === 2 && /2 words/.test(d.querySelector('.rc-row .map-en').textContent)
   && tiles().map(t => t.querySelector('.verb-chip-italian').textContent).sort().join() === 'il binario,prendere' && /Ripassa · 1/.test(panel().querySelector('[data-practise]').textContent),
   `a square per marked word in the row; the panel's tiles: ${tiles().map(t => t.textContent).join(', ')} — Ripassa counts only the one still being learnt`);

// ---- ＋ Add: the story's words in your hand ----
const toggle = () => d.querySelector('[data-rc-toggle="fontanella"]');
ok(toggle() && /Add/.test(toggle().textContent) && d.querySelector('#hand-fan [data-hand-add]').textContent === '＋Add a story' && d.querySelector('#hand-fan [data-hand-add]').title === 'Tap ＋ Add on a story above', 'the hand says where to add from');
toggle().click();
ok(ev('[...selectedNouns].sort().join()') === 'binario,prendere' && /In deck/.test(toggle().textContent) && /2 in your deck/.test(d.querySelector('.rc-row').textContent)
   && !!d.querySelector('#hand-fan .hand-card[data-section="racconti"][data-topic="fontanella"]') && ev('handSections().join()') === 'racconti',
   '＋ Add: both words go in your hand, as a card for the story — the hand plays them like any section\'s');
toggle().click();
ok(ev('selectedNouns.size') === 0 && /Add/.test(toggle().textContent) && !d.querySelector('#hand-fan .hand-card[data-section="racconti"]'), 'and ✓ In deck takes them out again');

// ---- A tile opens the story at that word ----
tiles().find(t => /binario/.test(t.textContent)).click();
ok(d.querySelector('.container').dataset.view === 'racconto' && words().some(w => w.dataset.f === 'binario' && w.classList.contains('is-flash')), 'a tile opens the story, the word picked out where you met it');

// ---- The second story (Dec 2026): La lista di Rosa ----
ev('showSetup()');
ok(/La lista di Rosa/.test(d.querySelectorAll('.rc-row .map-it')[1].textContent), 'the second in the contents, after Il treno per Boarezzo');
d.querySelector('[data-rc-row="lista"]').click();
ok(/La lista di Rosa/.test(panel().querySelector('.endings-title').textContent) && /A1 · 9\d\d words · about 9 minutes/.test(panel().querySelector('.endings-sub').textContent),
   `its row opens it beside the list (${panel().querySelector('.endings-sub').textContent})`);
panel().querySelector('[data-open]').click();
ok(d.querySelector('.container').dataset.view === 'racconto' && /La lista di Rosa/.test(d.querySelector('.rc-title').textContent) && !!d.querySelector('.rc-break'), 'Leggi opens it in the reader, with its section break');
tap('brodo');
ok(/il brodo/.test(pop().textContent) && /broth/.test(pop().textContent), 'its own new word: brodo, the broth');
d.body.click();
tap('porto');
ok(/portare/.test(pop().textContent) && !/the port/.test(pop().textContent), 'lo porto a casa is portare, not il porto — the story pins it');
d.body.click();
tap('li');
ok(/them/.test(pop().textContent), 'li (Il burro e il brodo li compro) reads as them');

// ---- The levels (Dec 2026, Nassim: three more stories, the five in an A1 section, an A2 one to follow) ----
ev('showSetup()');
const heads = () => [...d.querySelectorAll('.rc-home .map-rows .rc-level')];
const titles = () => [...d.querySelectorAll('.rc-row .map-it')].map(x => x.textContent);
ok(heads().length === 1 && heads()[0].textContent === 'A1beginner · 5 stories' && heads()[0].getAttribute('role') === 'heading' && d.querySelector('.rc-home .map-rows').firstElementChild === heads()[0]
   && titles().join('|') === 'Il treno per Boarezzo|La lista di Rosa|Pronto, pizzeria?|L’ombrello giallo|L’ospite della camera sette',
   `one section, A1, over the five stories (${titles().join(', ')}) — no empty A2`);
ok([...d.querySelectorAll('.rc-row .map-en')].every(x => /^\d+ min/.test(x.textContent)), 'the heading says the level, so the rows don\'t repeat it');
ok(ev("RACCONTI.map(s => s.n).join()") === 'I,II,III,IV,V' && ev('new Set(RACCONTI.map(s => s.id)).size') === 5, 'numbered in order, each with its own id');
ev("RACCONTI[4].level = 'A2'; renderRaccontiHome();");
ok(heads().map(h => h.textContent).join('|') === 'A1beginner · 4 stories|A2elementary · 1 story' && heads()[1].nextElementSibling.dataset.story === 'camera-sette' && titles().length === 5,
   'a story marked A2 gets its own section under A1\'s, with nothing else to change');
ev("RACCONTI[4].level = 'A1'; renderRaccontiHome();");

// ---- The three new stories: each opens, and its words read as the story means them ----
const reads = (id, checks) => {
  ev('showSetup()');
  d.querySelector(`[data-rc-row="${id}"]`).click();
  const sub = panel().querySelector('.endings-sub').textContent;
  panel().querySelector('[data-open]').click();
  const seen = checks.map(([f, p, ref]) => { const w = [...d.querySelectorAll(`.rc-para[data-p="${p}"] .rc-w`)].find(x => x.dataset.f.toLowerCase() === f); return [f, w && w.dataset.ref, ref]; });
  const wrong = seen.filter(([, got, want]) => got !== want);
  ok(/^A1 · 9\d\d words · about 9 minutes/.test(sub) && d.querySelector('.container').dataset.view === 'racconto' && !!d.querySelector('.rc-break') && !wrong.length,
     `${id} (${sub}): ${wrong.length ? `WRONG ${JSON.stringify(wrong)}` : seen.map(([f, got]) => `${f} → ${got}`).join(', ')}`);
};
// pronto on the phone is hello; il quarto piano is a floor, un quarto a quarter of an hour; signora Neri isn't black
reads('pronto-pizzeria', [['pronto', 3, 'story:pronto-telefono'], ['piano', 0, 'nouns:piano'], ['quarto', 0, 'adjectives:quarto'], ['un quarto', 31, 'story:un-quarto'], ['da solo', 1, 'story:da-solo'],
  ['solo', 16, 'avverbi:solo-avv'], ['neri', 39, 'name:neri'], ['più', 27, 'story:non-piu'], ['porta', 33, 'verbs:portare'], ['porta', 51, 'nouns:porta'], ['sei', 48, 'irregular:essere']]);
// Bassi and Conti are surnames; neri here is black; fanno cambio is one thing
reads('ombrello-giallo', [['bassi', 6, 'name:bassi'], ['conti', 20, 'name:conti'], ['neri', 45, 'adjectives:nero'], ['fanno cambio', 36, 'story:fare-cambio'], ['in ritardo', 5, 'story:in-ritardo'],
  ['ha ragione', 40, 'story:avere-ragione'], ['da sola', 28, 'story:da-solo'], ['piove', 2, 'story:piovere'], ['vicino', 2, 'avverbi:vicino-avv']]);
// gli porto la valigia is carrying, not the harbour; le racconto is telling, not a tale; cammina piano is slowly; tutto il resto isn't change
reads('camera-sette', [['porto', 10, 'verbs:portare'], ['racconto', 27, 'verbs:raccontare'], ['piano', 30, 'avverbi:piano-avv'], ['tutto il resto', 1, 'story:tutto-il-resto'], ['viaggi', 3, 'nouns:viaggio'],
  ['cucina', 2, 'nouns:cucina'], ['cucina', 16, 'verbs:cucinare'], ['più', 10, 'avverbi:più'], ['disegni', 37, 'nouns:disegno'], ['disegnare', 38, 'story:disegnare']]);
ok(B.errors.length === 0 && B.warns.length === 0, `no errors, no warnings ${B.warns.join(' ')}`);
done();
