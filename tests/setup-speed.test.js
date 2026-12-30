// Quicker setup pages (Dec 2026, Nassim: the selection screens lagged). A tap on La mappa draws the map once (it was
// drawn twice: in the tap and again on the next frame), and puts in only the rows and the panel that changed — every
// other row stays the very same element, and the button you pressed keeps the focus. Whatever is patched must equal a
// fresh drawing. Figures from your progress (Il mio italiano, your palest words) are kept while the stores they
// read hold the same, and worked out again when one changes or the day turns. progDate keeps its formatters.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, w } = B;
const frame = () => new Promise(r => w.requestAnimationFrame(() => r()));
const frames = async n => { for (let i = 0; i < n; i++) await frame(); };
const map = () => d.getElementById('noun-map');
const rowEl = t => map().querySelector(`.map-row[data-topic="${t}"]`);
const rowsNow = () => new Map([...map().querySelectorAll('.map-rows > [data-topic]')].map(el => [el.dataset.topic, el]));
const fresh = () => { const t = d.createElement('div'); t.innerHTML = B.ev('nounMapInner()'); return t.innerHTML; };
const onPage = () => map().innerHTML.replace(/ style="--dock-reach: [^"]*"/, '');   // the panel's room above the dock, set after drawing
const same = label => ok(onPage() === fresh(), `${label}: the map on the page is what a fresh drawing gives`);
// the rows a change to topic t can touch: those sharing a word with it (a word in two topics is outlined in both)
const sharing = t => new Set(B.ev(`(() => { const s = SUBJECTS[subject], words = new Set(s.themes.find(x => x.key === ${JSON.stringify(t)}).nouns);
  return s.themes.filter(x => x.nouns.some(k => words.has(k))).map(x => x.key); })()`));

(async () => {
  B.ev('var mapDraws = 0; { const real = nounMapParts; nounMapParts = (...a) => { mapDraws++; return real(...a); }; }');
  const draws = () => B.ev('mapDraws');

  // ---- ＋ Add: one drawing, only that row new, the focus kept ----
  const topics = [...rowsNow().keys()];
  const [t1, t2] = topics.filter(t => !rowEl(t).querySelector('[data-map-toggle].in'));
  const before = rowsNow();
  const n0 = draws();
  const btn = rowEl(t1).querySelector('[data-map-toggle]');
  btn.focus();
  btn.click();
  const inTap = draws() - n0;
  await frames(3);
  ok(inTap === 1 && draws() - n0 === 1, `＋ Add: the map is worked out once, in the tap, not again on the next frame (${inTap} then ${draws() - n0 - inTap})`);
  const after = rowsNow();
  ok(after.get(t1) !== before.get(t1) && after.get(t1).querySelector('[data-map-toggle].in'), 'the row tapped is drawn afresh, ✓ In deck');
  const near = sharing(t1), others = topics.filter(t => !near.has(t));
  ok(others.length > topics.length / 2 && others.every(t => after.get(t) === before.get(t)),
     `the ${others.length} rows sharing no word with it are the same elements, untouched (${near.size} share one)`);
  ok(d.activeElement && d.activeElement.getAttribute('data-map-toggle') === t1 && rowEl(t1).contains(d.activeElement), 'the focus is on the new row\'s button, so the keyboard carries on where it was');
  same('after ＋ Add');

  // ---- Another, then take the first out ----
  rowEl(t2).querySelector('[data-map-toggle]').click();
  ok(rowEl(t2).querySelector('[data-map-toggle].in') && rowEl(t1).querySelector('[data-map-toggle].in'), '＋ Add another: both in the deck');
  same('after a second ＋ Add');
  const keep = rowEl(t2);
  rowEl(t1).querySelector('[data-map-toggle]').click();
  ok(!rowEl(t1).querySelector('[data-map-toggle].in') && (sharing(t1).has(t2) || rowEl(t2) === keep), '✓ take one out: it goes, the other row is untouched');
  same('after taking a topic out');

  // ---- Opening a topic: its row and the panel change, nothing else ----
  const b2 = rowsNow();
  rowEl(t1).querySelector('.map-head').click();
  const a2 = rowsNow();
  ok(d.getElementById('map-panel').dataset.panelOf === t1 && topics.filter(t => t !== t1).every(t => a2.get(t) === b2.get(t)),
     'open a topic: the panel shows it, the other rows stay as they were');
  same('with a topic open');
  const noun = d.querySelector('#map-panel [data-map-noun]');
  const key = noun.getAttribute('data-map-noun');
  noun.focus();
  noun.click();
  ok(B.ev(`selectedNouns.has(${JSON.stringify(key)})`) && d.activeElement && d.activeElement.getAttribute('data-map-noun') === key,
     'a word chip in the panel: in the deck, and the focus stays on that chip in the redrawn panel');
  same('after a word chip');
  d.getElementById('map-panel').querySelector('[data-map-close]').click();
  ok(d.getElementById('map-panel').dataset.panelOf === '', 'closing the topic: I progressi again');
  same('after closing the topic');

  // ---- Drawing the same map again changes nothing ----
  const b3 = rowsNow(), p3 = d.getElementById('map-panel'), n3 = draws();
  B.ev('drawNounMap(); scheduleMapRefresh(); updateReadout();');
  await frames(3);
  const a3 = rowsNow();
  ok(topics.every(t => a3.get(t) === b3.get(t)) && d.getElementById('map-panel') === p3, 'nothing changed: no element replaced');
  ok(draws() - n3 === 2, `a redraw asked for twice before the next frame is done once (${draws() - n3 - 1} on the frame)`);

  // ---- Another section and back: the first tap after it still puts in one row ----
  B.ev("applySubject('adjectives'); showSetup();");
  same('Aggettivi');
  const at = [...rowsNow().keys()], b4 = rowsNow();
  const t4 = at.find(t => !rowEl(t).querySelector('[data-map-toggle].in'));
  rowEl(t4).querySelector('[data-map-toggle]').click();
  const a4 = rowsNow();
  const near4 = sharing(t4);
  ok(a4.get(t4) !== b4.get(t4) && at.filter(t => !near4.has(t)).every(t => a4.get(t) === b4.get(t)), 'Aggettivi, first tap after the page is drawn: only its row (and any sharing a word) is new');
  same('Aggettivi after ＋ Add');
  B.ev("applySubject('prepositions'); showSetup();");
  const pt = [...rowsNow().keys()], parent = pt.find(t => rowEl(t).classList.contains('map-parent'));
  rowEl(parent).querySelector('[data-map-toggle]').click();
  ok(rowEl(parent).querySelector('[data-map-toggle].in'), 'Preposizioni: ＋ Add all on a topic with rows inside');
  same('Preposizioni after ＋ Add all (its rows change too)');
  B.ev("applySubject('nouns'); showSetup();");
  same('back on Sostantivi');
  ok(rowEl(t2).querySelector('[data-map-toggle].in'), 'the hand is as it was left');

  // ---- The direction switch redraws at once; answering moves the rows: drawn whole, still right ----
  B.ev("document.querySelector('#direction-toggle [data-direction=\"it-en\"]').click();");
  same('Italian → English');
  B.ev("document.querySelector('#direction-toggle [data-direction=\"en-it\"]').click();");
  B.ev(`for (const k of SUBJECTS.nouns.themes.find(t => t.key === ${JSON.stringify(topics[topics.length - 1])}).nouns) for (let i = 0; i < 3; i++) srsAnswer('nouns', 'en-it', k, true); drawNounMap();`);
  same('after answers that reorder the rows');

  // ---- Il mio italiano: kept while nothing changed, worked out again when a store does or the day turns ----
  const s1 = B.ev('italianoStats()');
  ok(B.ev('italianoStats()') === s1, 'asked twice: worked out once');
  B.ev("srsAnswer('nouns', 'en-it', 'casa', true);");
  const s2 = B.ev('italianoStats()');
  ok(s2 !== s1 && B.ev('JSON.stringify(italianoStats()) === JSON.stringify(italianoFigures())'), 'after an answer: worked out again, the same as from scratch');
  B.ev('var realToday = today; today = () => realToday() + 1;');
  ok(B.ev('italianoStats()') !== s2, 'a new day: worked out again');
  B.ev('today = realToday;');

  // ---- keptWhileSame itself ----
  ok(B.ev(`(() => {
    localStorage.setItem('kept-x', '1');
    let n = 0;
    const inner = keptWhileSame(() => { n++; return lsGet('kept-x'); });
    const outer = keptWhileSame(() => inner() + '!');
    inner();
    const a = outer(), b = outer();
    localStorage.setItem('kept-x', '2');
    const c = outer();
    return a === '1!' && b === '1!' && c === '2!' && n === 2;
  })()`), 'a kept figure inside another: the outer one still sees the store the inner one read (kept or not)');
  ok(B.ev(`(() => { try { keptWhileSame(() => { lsGet('kept-x'); throw new Error('x'); })(); } catch (e) {} return lsReads === null; })()`),
     'a figure that fails leaves no reading open behind it');
  ok(B.ev(`(() => { let n = 0; const f = keptWhileSame(k => { n++; return lsGet(k); }, k => k); f('kept-x'); f('kept-y'); f('kept-x'); return n === 3; })()`),
     'idOf: a different question is a different figure');

  // ---- Your palest and your most missed follow your answers, a section at a time ----
  B.ev(`{ const t = today(), st = readStats('nouns', 'en-it'), srs = loadSrs('nouns', 'en-it');
    st.tempo = { seen: 10, wrong: 0 }; srs.tempo = { b: 5, d: t - 1, l: t - 30, rl: t - 30, rd: 4, h: '1111111111' };
    st.uomo = { seen: 6, wrong: 5 }; srs.uomo = { b: 1, d: t - 2, l: t - 3, rl: t - 9, rd: 1, h: '000100' };
    writeStats('nouns', 'en-it', st); saveSrs('nouns', 'en-it', srs); }`);
  const keys = list => B.ev(`${list}().map(c => c.key)`);
  ok(keys('palest').includes('tempo') && keys('mostMissed').includes('uomo'), `the palest (${keys('palest').join(', ')}) and the most missed (${keys('mostMissed').join(', ')})`);
  ok(B.ev("sectionFigures('nouns', 'en-it') === sectionFigures('nouns', 'en-it')"), 'asked twice: worked out once');
  B.ev("var adj = sectionFigures('adjectives', 'en-it'), nou = sectionFigures('nouns', 'en-it'); srsAnswer('nouns', 'en-it', 'tempo', true);");
  ok(!keys('palest').includes('tempo') && B.ev("sectionFigures('nouns', 'en-it') !== nou && sectionFigures('adjectives', 'en-it') === adj"), 'one brought back: gone from them, and only its own section worked out again');
  B.ev("srsAnswer('nouns', 'en-it', 'uomo', true); drawNounMap();");
  ok(!keys('mostMissed').includes('uomo'), 'one right first go on another day: no longer among the missed');
  same('the card over I progressi drawn again');

  // ---- progDate: the same words as before, from kept formatters ----
  const opts = [undefined, { day: 'numeric', month: 'short' }, { month: 'short' }, { weekday: 'long', day: 'numeric', month: 'long' }];
  ok(opts.every(o => [0, 20000, 20429, 20430].every(day => {
    const want = new Date(day * 86400000).toLocaleDateString('en-GB', Object.assign({}, o || { weekday: 'short', day: 'numeric', month: 'short' }, { timeZone: 'UTC' }));
    return B.ev(`progDate(${day}${o ? `, ${JSON.stringify(o)}` : ''})`) === want && B.ev(`progDate(${day}${o ? `, ${JSON.stringify(o)}` : ''})`) === want;
  })), 'progDate: the same as toLocaleDateString, first time and kept');

  ok(B.errors.length === 0 && B.warns.length === 0, `no errors or warnings${B.errors.length ? ` (${B.errors[0]})` : ''}`);
  done();
})();
