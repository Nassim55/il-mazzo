// I progressi — analytics in the map's panel, in place of I temi: known, learning and gained;
// words over time (practised and known); getting it right, week by week; how well, today; and
// how many are known, learning and not tried. A day-by-day history behind it, written on every answer and synced.
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'nouns' });
const panel = () => B.d.getElementById('map-panel');
const hist = (s = 'nouns', d = 'en-it') => B.ev(`loadHist('${s}', '${d}')`);
const t = B.ev('today()');
ok(panel().querySelector('.endings-title').textContent === 'I progressi' && [...panel().querySelectorAll('.prog-what')].map(x => x.textContent).join() === 'known,learning,gained',
   'the panel: I progressi — known, learning, gained');
ok([...panel().querySelectorAll('.prog-head .en-label')].map(x => x.textContent).join() === 'Nouns over time,Getting it right' && !/streak|in a row/i.test(panel().textContent),
   'two charts: words over time, getting it right — and no streak');
ok(panel().querySelector('.prog-tiles + .prog-split') && panel().querySelector('.prog-tiles + .prog-split + .prog-legend') && !/How well, today/.test(panel().textContent),
   'the known / learning / not tried bar sits right under the numbers it pictures, with its key');
ok(Object.keys(hist()).length === 1 && hist()[t].k === 0 && /Your daily history starts/.test(panel().textContent), 'a first visit starts the history, today');

// ---- The bar's key (Dec 2026): one item a line; known split into well known (the schedule's box 4 and up) and newly known ----
{
  const ks = B.ev('NOUN_FREQUENCY_ORDER.slice(0, 9)'), st = {}, srs = {};
  ks.forEach((k, i) => { st[k] = { seen: 10, wrong: 0 }; srs[k] = { b: i < 5 ? 5 : 3, d: t + 3, l: t - 1, rl: t - 1, rd: 4, h: '1111111111' }; });   // 5 in box 5, 3 in box 3
  st[ks[8]] = { seen: 3, wrong: 2 }; srs[ks[8]] = { b: 1, d: t + 1, l: t - 1, rl: t - 1, rd: 1, h: '010' };   // one still learning
  const K = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs) });
  const key = K.d.getElementById('map-panel').querySelector('.prog-split + .prog-split-key');
  const lines = key ? [...key.children].map(li => `${li.querySelector('span').textContent} ${li.querySelector('b').textContent}`) : [];
  const total = K.ev('SUBJECTS.nouns.items.length');
  ok(key && key.tagName === 'UL' && lines.join(' | ') === `well known 5 | newly known 3 | learning 1 | not tried ${total - 9}`, `the key, a line each: ${lines.join(' | ')}`);
  ok(/last time it came back/.test(key.children[0].title) && /another day makes it well known/.test(key.children[1].title) && key.children[1].querySelector('i.s-k2'),
     'well known and newly known say what they mean on hover; newly known has the light green swatch');
  ok(/5 well known, 3 newly known, 1 learning/.test(K.d.querySelector('#map-panel .prog-split').getAttribute('aria-label')), 'the bar\'s label names both greens');
}

// ---- Every answer goes into the day ----
B.ev("selectedNouns = new Set(['pane', 'vino']); updateReadout();");
B.d.getElementById('start-btn').click();
B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click(); B.d.getElementById('submit').click();
B.d.getElementById('answer').value = 'boh'; B.d.getElementById('submit').click();
ok(hist()[t].n === 2 && hist()[t].r === 1 && hist()[t].p === 2, `today: 2 answers, 1 right, 2 practised (${JSON.stringify(hist()[t])})`);
B = boot({ 'flipcards-subject': 'nouns' });
B.ev("direction = 'it-en'; stats = loadStats(); selectedNouns = new Set(['casa']); updateReadout();");
B.d.getElementById('start-btn').click();
B.d.getElementById('answer').value = 'the hut'; B.d.getElementById('submit').click();
B.d.querySelector('.override-btn').click();
ok(hist('nouns', 'it-en')[t].n === 1 && hist('nouns', 'it-en')[t].r === 1, '"I was right": the day\'s wrong answer becomes a right one');
B = boot({ 'flipcards-subject': 'nouns', 'aggettivi-stats-v1': JSON.stringify({ piccolo: { seen: 4, wrong: 2 } }) });
B.ev('startMissed()');
B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click();
ok(hist('adjectives')[t] && hist('adjectives')[t].n === 1, 'in a round of your most missed, an answer counts in its own section\'s history');

// ---- With a history: the numbers, the charts, the tooltips, the ranges ----
const H = {};
for (let i = 40; i >= 1; i--) if (i % 3) H[t - i] = { n: 20, r: 10 + Math.floor((40 - i) / 4), k: 40 - i, p: 60 - i };
const stats = {}; const keys = B.ev('NOUN_FREQUENCY_ORDER.slice(0, 60)');
keys.forEach((k, i) => { stats[k] = { seen: 6, wrong: i < 45 ? 0 : 4 }; });
B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(stats), 'sostantivi-stats-v1:hist': JSON.stringify(H) });
const known = B.ev("knowCounts('nouns', 'en-it').k");
ok(panel().querySelectorAll('.prog-big')[0].textContent === String(known) && panel().querySelectorAll('.prog-big')[1].textContent === String(60 - known), `known ${known}, learning ${60 - known} — from the track record`);
// One range for the whole panel (Dec 2026): all · last month · last week, near the top, all by default
const rangeBtns = () => [...panel().querySelectorAll('[data-prog-range]')];
ok(rangeBtns().map(b => b.textContent).join() === 'all,last month,last week' && panel().querySelectorAll('.prog-range').length === 1 && rangeBtns().every(b => b.closest('.prog-subrow'))
   && !panel().querySelector('[data-gain-range]') && !panel().querySelector('.prog-head .prog-range'),
   'one range, beside the section\'s name: all · last month · last week — none by the charts, none of its own for Gained');
ok(panel().querySelector('[data-prog-range="all"]').classList.contains('active') && panel().querySelector('[data-prog-range="all"]').getAttribute('aria-pressed') === 'true', 'all by default');
ok(panel().querySelectorAll('.prog-big')[2].textContent === `+${known}` && /since you started/.test(panel().querySelectorAll('.prog-sub')[2].textContent), `gained: +${known} since the history began (0 known on its first day)`);
const charts = () => panel().querySelectorAll('.prog-chart');
ok(charts()[0].querySelectorAll('.prog-hit').length === 41 && charts()[0].querySelector('.prog-line') && charts()[0].querySelector('.prog-line2') && charts()[0].querySelector('.prog-area'), 'words over time: from the first day of the history, known (with its area) and practised');
ok(charts()[1].querySelectorAll('.prog-hit').length === 6 && charts()[1].querySelectorAll('.prog-vol').length > 0 && /by week/.test(panel().textContent), 'getting it right: by week over all of it, the answers as faint bars');
const key = panel().querySelector('.prog-chart + .prog-split-key');
ok(key && [...key.children].map(li => `${li.querySelector('span').textContent} ${li.querySelector('b').textContent}`).join(' | ') === `known ${known} | practised 60` && !/the gap/.test(panel().textContent),
   'the chart\'s key is laid out like the bar\'s: known and practised, a line each, with today\'s counts');
const hit = charts()[0].querySelectorAll('.prog-hit')[40 - 2];   // two days ago (every third day has no practice)
hit.dispatchEvent(new B.w.Event('pointerover', { bubbles: true }));
const tip = charts()[0].querySelector('.prog-tip');
ok(!tip.hidden && new RegExp(`${H[t - 2].k} known · ${H[t - 2].p} practised`).test(tip.textContent) && charts()[0].querySelector('.prog-cross').getAttribute('visibility') === 'visible',
   `hover a day: its numbers (${tip.textContent})`);
const out = new B.w.Event('pointerout', { bubbles: true }); Object.defineProperty(out, 'relatedTarget', { value: B.d.body });
hit.dispatchEvent(out);
ok(tip.hidden, '…and gone when you move away');
panel().querySelector('[data-prog-range="30"]').click();
const monthK = B.ev(`(() => { const h = loadHist('nouns', 'en-it'); const ds = Object.keys(h).map(Number).filter(d => d <= ${t} - 30).sort((a, b) => a - b); return h[ds[ds.length - 1]].k; })()`);
ok(charts()[0].querySelectorAll('.prog-hit').length === 30 && charts()[1].querySelectorAll('.prog-hit').length === 30 && /by day/.test(panel().textContent) && B.ev('mapPrefs().progRange') === '30'
   && panel().querySelectorAll('.prog-big')[2].textContent === `+${known - monthK}`, `last month: both charts day by day, gained +${known - monthK} — and remembered`);
panel().querySelector('[data-prog-range="7"]').click();
const weekK = B.ev(`(() => { const h = loadHist('nouns', 'en-it'); const ds = Object.keys(h).map(Number).filter(d => d <= ${t} - 7).sort((a, b) => a - b); return h[ds[ds.length - 1]].k; })()`);
ok(charts()[0].querySelectorAll('.prog-hit').length === 7 && charts()[1].querySelectorAll('.prog-hit').length === 7 && panel().querySelectorAll('.prog-big')[2].textContent === `+${known - weekK}`
   && new RegExp(`since ${B.ev(`progShort(${t - 6})`)}`).test(panel().querySelectorAll('.prog-sub')[2].textContent) && panel().querySelector('[data-prog-range="7"]').getAttribute('aria-pressed') === 'true',
   `last week: 7 days, gained +${known - weekK} since ${B.ev(`progShort(${t - 6})`)}`);
B.ev("saveMapPrefs({ progRange: '90' }); showSetup()");
ok(charts()[0].querySelectorAll('.prog-hit').length === 41 && panel().querySelector('[data-prog-range="all"]').classList.contains('active'), 'a range saved before (3 months) reads as all');
const wk = B.ev(`(() => { const h = loadHist('nouns', 'en-it'); let n = 0, r = 0; for (let d = ${t} - 6; d <= ${t}; d++) if (h[d]) { n += h[d].n; r += h[d].r; } return Math.round(r / n * 100); })()`);
ok(charts()[1].querySelector('svg').getAttribute('aria-label').includes(`${wk}% lately`), `getting it right: ${wk}% in the latest week (in the chart's label; no caption)`);
ok(!/Ripasso|due today/.test(panel().textContent), 'nothing in it is due');

// ---- Sync, reset, the other sections ----
const m = B.ev(`syncMergeHistory({ 5: { n: 10, r: 8, k: 3, p: 5 } }, { 5: { n: 14, r: 11, k: 4, p: 6 } }, { 5: { n: 13, r: 9, k: 5, p: 5 } })`);
ok(m[5].n === 17 && m[5].r === 12 && m[5].k === 5 && m[5].p === 6, 'synced from two devices: answers add up; known and practised take the larger');
B.w.confirm = () => true;
B.d.getElementById('reset-stats').click();
ok(!B.w.localStorage.getItem('sostantivi-stats-v1:hist'), 'reset progress clears its history too');
for (const s of ['verbs', 'irregular', 'adjectives', 'avverbi']) {
  const V = boot({ 'flipcards-subject': s });
  ok(V.d.getElementById('map-panel').querySelector('.endings-title').textContent === 'I progressi' && V.ev(`syncedKeys().get(SUBJECTS.${s}.statsKeys['en-it'] + ':hist')`) === 'history' && V.errors.length === 0, `${s}: I progressi too, its history synced`);
}
ok(B.errors.length === 0, 'no errors along the way');
// ---- Getting it right: one line, dashed across days without practice; no sentence at the foot ----
B.ev(`(() => { const t = today(), h = loadHist('nouns', 'en-it'); for (const d of [t - 3, t - 2, t - 1, t]) delete h[d];
  h[t - 3] = { k: 1, p: 3, n: 10, r: 6 }; h[t - 1] = { k: 2, p: 4, n: 10, r: 8 }; h[t] = { k: 3, p: 5, n: 10, r: 9 }; saveHist('nouns', 'en-it', h); showSetup(); })()`);
panel().querySelector('[data-prog-range="7"]').click();
const accChart = [...panel().querySelectorAll('.prog-chart')][1];
ok(accChart && accChart.querySelector('line.prog-line-skip') && accChart.querySelectorAll('line.prog-line').length >= 1 && !/right on your last day|faint bars|Dashed:/.test(panel().textContent),
   'getting it right: one line — solid between days practised, dashed across a day without practice; no caption under it');
ok(accChart && accChart.querySelectorAll('.prog-line-pt').length === B.ev(`(() => { const t = today(), h = loadHist('nouns', 'en-it'); let c = 0; for (let d = t - 6; d <= t; d++) if (h[d] && h[d].n) c++; return c; })()`),
   'a dot only on the days practised — none on the day missed');
ok(!/Tap a topic on the map/.test(panel().textContent), 'no sentence at the foot of the panel');
done();
