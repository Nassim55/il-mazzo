// The map fades with time (Nov 25): a known word's square stays fresh for a week after you last get it right, then
// fades — washed into the paper — and is faint (never gone) by three weeks. Since Dec 9 a known word is one green
// whatever its record, its cream dot never changes, and a row runs fresh known → fading (least faded first) → the rest.
// Learning words don't fade. A row says how many are fading; when a quarter of a topic's known words (at least 5)
// are, ↻ Ripassa appears beside the row's ＋ Add (Dec 2026: it used to take its place, and the topic couldn't be added):
// a round of just those, your deck kept as it was.
const { boot, ok, done } = require('./harness');
const T = boot({}).ev('today()');
const tempo = boot({}).ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns");
const persone = boot({}).ev("NOUN_THEMES.find(t => t.key === 'persone').nouns.filter(k => !NOUN_THEMES.find(t => t.key === 'tempo').nouns.includes(k))");
const st = {}, srs = {};
const known = (k, age) => { st[k] = { seen: 10, wrong: 0 }; srs[k] = { b: 5, d: T + 9, l: T - age, rl: T - age, rd: 4, h: '1111111111' }; };
tempo.forEach((k, i) => known(k, i < 20 ? 30 : i < 30 ? 14 : 2));          // 20 faint, 10 half-way, the rest fresh
persone.slice(0, 4).forEach(k => known(k, 30));                             // only 4 fading: under Ripassa's 5
const learning = persone[6];
st[learning] = { seen: 4, wrong: 2 }; srs[learning] = { b: 1, d: T + 1, l: T - 30, rl: T - 30, rd: 1, h: '1010' };   // old, but not known: no fade
const B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs) });
const { d, ev } = B;
const row = k => d.querySelector(`.map-row[data-topic="${k}"]`);
const fadingN = k => row(k).querySelectorAll('.map-cell.fading').length;   // no “N fading” under the name since Dec 2026: the squares say it
const cell = (r, i) => row(r).querySelectorAll('.map-cell')[i];
const sqOf = k => [...row('tempo').querySelectorAll('.map-cell')].find(c => c.title.startsWith(ev(`SUBJECTS.nouns.items.find(n => n.noun === ${JSON.stringify(k)}).it`) + ' —'));
const cssVar = (el, v) => (el.getAttribute('style').match(new RegExp(v + ':\\s*([^;]+)')) || [])[1];

ok(B.errors.length === 0, 'loads with no errors');
const fresh = sqOf(tempo[40]), half = sqOf(tempo[25]), faint = sqOf(tempo[5]);
ok(!fresh.classList.contains('fading') && cssVar(fresh, '--c') === ev('MAP_KNOWN') && ev('MAP_KNOWN') === ev('mapColor(0)'), 'right 2 days ago: fresh — the known olive');
ok(half.classList.contains('fading') && cssVar(half, '--c') === ev('mapFadeColor(0.5)') && !cssVar(half, '--dot'),
   `14 days: half-way — washed towards the paper (${cssVar(half, '--c')}), its dot left cream`);
ok(faint.classList.contains('fading') && cssVar(faint, '--c') === ev('mapFadeColor(1)') && ev("mapFade(21)") === 1 && ev('mapFade(7)') === 0 && ev('mapFade(30)') === 1,
   `30 days: faint (${cssVar(faint, '--c')}) — the fade starts after a week and is complete by three`);
{ const rgb = x => x.match(/\d+/g).map(Number), f = rgb(ev('mapFadeColor(1)')), p = ev('SHADE_PAPER'), k = rgb(ev('MAP_KNOWN'));
  ok(f.every((v, i) => Math.abs(v - (k[i] + (p[i] - k[i]) * 0.9)) <= 1), `at three weeks a tenth of the green is left (${f})`); }
{ const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.css'), 'utf8'), rule = (css.match(/\.map-cell\.known::after\s*\{[^}]*\}/) || [''])[0];
  ok(/background: rgba\(250, 246, 236, 0\.9\)/.test(rule) && !/--dot/.test(css), 'the known dot is cream, fading or not'); }
{ const redKnown = persone[5]; st[redKnown] = { seen: 10, wrong: 4 }; srs[redKnown] = { b: 4, d: T + 8, l: T - 2, rl: T - 2, rd: 3, h: '1111111111' };
  const B2 = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs) });
  const it = k => B2.ev(`SUBJECTS.nouns.items.find(n => n.noun === ${JSON.stringify(k)}).it`);
  const sq = k => [...B2.d.querySelectorAll('.map-row[data-topic="persone"] .map-cell')].find(c => c.title.startsWith(it(k) + ' —'));
  ok(sq(redKnown).classList.contains('known') && cssVar(sq(redKnown), '--c') === B2.ev('MAP_KNOWN'), 'a known word wrong 4 times in 10 is still the plain known olive');
  ok(cssVar(sq(learning), '--c') === B2.ev('mapColor(0.5)') && !sq(learning).classList.contains('known'), 'a word still being learnt keeps its record\'s colour');
  const cs = B2.ev(`mapTopic(NOUN_THEMES.find(t => t.key === 'tempo'), new Map(NOUN_ITEMS.map(n => [n.noun, n]))).cells.map(c => ({ known: c.known, d: c.known && c.fade ? c.age : 0 }))`);
  const k = cs.filter(c => c.known).length;
  ok(cs.slice(0, k).every(c => c.known) && cs.slice(0, k).every((c, i) => i === 0 || cs[i - 1].d <= c.d) && cs[0].d === 0 && cs[k - 1].d === 30
     && cs.slice(0, k).some(c => c.d === 14), 'Tempo runs fresh first, then fading, the least faded first');
  ok(B2.errors.length === 0, 'second boot: no errors'); }
ok(!row('persone').querySelector(`.map-cell.fading[title^="${ev(`SUBJECTS.nouns.items.find(n => n.noun === ${JSON.stringify(learning)}).it`)} —"]`),
   'a word still being learnt never fades, however long ago it was practised');
ok(/known — fading: last right 30 days ago/.test(faint.title), `its title says why: “${faint.title}”`);

// ---- the row ----
ok(fadingN('tempo') === 30 && !row('tempo').querySelector('.map-notes') && !!row('tempo').querySelector('[data-map-ripassa="tempo"]')
   && /Ripassa · 30/.test(row('tempo').querySelector('[data-map-ripassa]').textContent), 'Tempo: 30 fading squares, no note under its name, and ↻ Ripassa · 30');
{ const line = row('tempo').querySelector('.map-line'), rip = line.querySelector('[data-map-ripassa]'), tog = line.querySelector('[data-map-toggle="tempo"]');
  ok(tog && /＋ Add/.test(tog.textContent) && rip.nextElementSibling === tog && line.lastElementChild === tog,
     'its ＋ Add stays, just right of Ripassa: the whole topic can still go in your deck');
  ok(d.querySelector('.map-rows').classList.contains('has-ripassa'), 'the map makes room for the second card on every row (has-ripassa), so the columns stay lined up'); }
{ const rip = row('tempo').querySelector('[data-map-ripassa]'), card = rip.querySelector('.map-card');
  ok(card && card.dataset.n === '30' && card.querySelector('svg') && card.getAttribute('aria-hidden') === 'true' && rip.textContent === 'Ripassa · 30',
     'Ripassa is a gold-edged card: ↻ over its 30, the words Ripassa · 30 for screen readers'); }
// Pointing at ↻ rings the squares it would practise (Dec 2026, Nassim chose A of the canvas "Il Mazzo — Ripassa lights its
// fading words"). jsdom has no pointer, so each rule's selector is tried with a class on Tempo's card standing in for it.
{ const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.css'), 'utf8'), ring = /^\{ outline: 1\.5px solid var\(--gold\); outline-offset: 1px; \}$/;
  const hov = css.match(/@media \(hover: hover\) \{ (\.map-line:has\(\.map-ripassa:hover\) \.map-cell\.fading) (\{[^}]*\}) \}/);
  const foc = css.match(/^\s*(\.map-line:has\(\.map-ripassa:focus-visible\) \.map-cell\.fading) (\{[^}]*\})/m);
  ok(hov && foc && ring.test(hov[2]) && ring.test(foc[2]),
     'pointing at ↻ (only where there is a pointer) or tabbing onto it rings the fading squares in the card\'s gold, their fade left as it is');
  const rip = row('tempo').querySelector('[data-map-ripassa]');
  for (const [m, state] of [[hov, ':hover'], [foc, ':focus-visible']]) {
    if (!m) continue;
    rip.classList.add('pointed');
    const got = [...d.querySelectorAll(m[1].replace(state, '.pointed'))];
    rip.classList.remove('pointed');
    ok(got.length === 30 && got.every(c => row('tempo').contains(c) && c.classList.contains('fading')),
       `${state}: exactly Tempo's 30 fading squares light up — not its fresh ones, not another row's (${got.length})`);
  } }
ok(fadingN('persone') === 4 && !row('persone').querySelector('[data-map-ripassa]') && !!row('persone').querySelector('[data-map-toggle]'),
   'Persone: 4 fading — under five, so its ＋ Add stays');
ok(cssVar(row('tempo').querySelector('.map-score'), '--c') !== ev(`mapPctColor({ pct: 100 })`), 'the 100% underline fades with them');
ok(/fresh → 3 weeks unpractised/.test(d.querySelector('.map-key').textContent) && d.querySelectorAll('.map-key .mk-fade .mk-cell').length === 3 && [...d.querySelectorAll('.map-how .how-table tr')].some(r => r.querySelector('th').textContent === 'Fading' && /^known, but not right for a week either way round · faint after three/.test(r.querySelector('td').textContent)),
   'the key shows the fade, and How it\'s scored explains it');

// ---- ＋ Add on a fading row ----
d.querySelector('[data-map-toggle="tempo"]').click();
ok(tempo.every(k => ev(`selectedNouns.has(${JSON.stringify(k)})`)) && /✓ In deck/.test(row('tempo').querySelector('[data-map-toggle]').textContent) && !!row('tempo').querySelector('[data-map-ripassa="tempo"]'),
   `＋ Add puts all ${tempo.length} of Tempo in your deck; Ripassa stays beside it`);
ev('clearHand(); updateReadout()');
ok(ev('selectedNouns.size') === 0, 'hand emptied again');

// ---- Ripassa ----
const fadingKeys = tempo.slice(0, 30).sort().join();
d.querySelector('[data-map-ripassa="tempo"]').click();
ok(d.querySelector('.container').dataset.view === 'game' && ev('deck.map(c => c.noun).sort().join()') === fadingKeys, 'Ripassa: a round of exactly the 30 fading words');
ok(ev('selectedNouns.size') === 0, 'and your deck stays as it was (empty here)');
ev(`srsAnswer('nouns', 'en-it', ${JSON.stringify(tempo[5])}, true)`);
ev('showSetup()');
ok(!sqOf(tempo[5]).classList.contains('fading') && fadingN('tempo') === 29, 'answered right: its square is fresh again — 29 fading');

// ---- per direction, as knowing is; older records ----
ev(`(() => { const s = loadSrs('nouns', 'it-en'); s[${JSON.stringify(tempo[6])}] = { b: 1, d: ${T + 1}, l: ${T}, rl: ${T}, rd: 1, h: '1' }; saveSrs('nouns', 'it-en', s); showSetup(); })()`);
ok(!sqOf(tempo[6]).classList.contains('fading') && fadingN('tempo') === 28,
   'right Italian → English today (both ways, Dec 2026): fresh again too — 28 fading — though it never counts for the %');
ok(ev(`mapLastRight({ l: ${T - 9} })`) === T - 9 && ev(`mapLastRight({ b: 3, d: ${T + 1} })`) === T - 3 && ev('mapLastRight(null)') === null,
   'older records without the day: the last answer, else the day the review was set from (due day less its gap)');
ok(B.errors.length === 0, 'no errors');
done();
