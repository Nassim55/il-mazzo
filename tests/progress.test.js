// A section's progress, on one card (Dec 30 2026, Nassim's final pick on the canvas "Il Mazzo — the phone, redesigned", in the
// place of I progressi): known, learning and gained; a bar; and two charts, always open, that read out a day when you point
// at them. A day-by-day history behind it, written on every answer and synced. (phone-home has every section's together, on
// Today; progress-play, what its numbers play; conjugation-forms, its bars by person.)
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'nouns' });
const panel = () => B.d.getElementById('map-panel');
const hist = (s = 'nouns', d = 'en-it') => B.ev(`loadHist('${s}', '${d}')`);
const t = B.ev('today()');
const nums = () => [...panel().querySelectorAll('.prog-num')].map(x => x.textContent.trim().replace(/^([+\d,-]+)/, '$1 '));
const chart = k => panel().querySelector(`.prog-chart[data-chart="${k}"]`);
const short = d => B.ev(`progShort(${d})`);
ok(panel().querySelector('.prog-title').textContent === 'Nouns progress' && nums().join() === '0 known,0 learning,0 gained', `the card names its section: known, learning, gained (${nums().join()})`);
ok(!panel().querySelector('.prog-chart') && panel().querySelector('.prog-note').textContent === 'Your charts began today, and grow as you practise.' && Object.keys(hist()).length === 1 && hist()[t].k === 0,
   'a first visit starts the history, today: a line in the charts’ place until there are three days of it');
ok(!/streak|in a row|Ripasso|due today|Tap a topic/i.test(panel().textContent) && !panel().querySelector('[data-prog-range], .prog-legend, details'), 'no streak, nothing due, no periods to choose, no key: nothing to open');

// ---- The bar: known, learning, and the rest ----
{
  const ks = B.ev('NOUN_FREQUENCY_ORDER.slice(0, 9)'), st = {}, srs = {};
  ks.forEach((k, i) => { st[k] = { seen: 10, wrong: 0 }; srs[k] = { b: i < 5 ? 5 : 3, d: t + 3, l: t - 1, rl: t - 1, rd: 4, h: '1111111111' }; });
  st[ks[8]] = { seen: 3, wrong: 2 }; srs[ks[8]] = { b: 1, d: t + 1, l: t - 1, rl: t - 1, rd: 1, h: '010' };   // one still learning
  const K = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs) });
  const bar = K.d.querySelector('#map-panel .prog-nums + .prog-bar'), total = K.ev('SUBJECTS.nouns.items.length');
  ok(bar && [...bar.children].map(i => i.style.flexGrow || parseFloat(i.style.flex)).join() === `8,1,${total - 9}` && bar.getAttribute('aria-label') === `8 known, 1 learning, ${K.ev(`itFmt(${total - 9})`)} not tried`, `under them the bar: ${bar && bar.getAttribute('aria-label')}`);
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

// ---- With a history: the numbers and the two charts ----
const H = {};
for (let i = 40; i >= 1; i--) if (i % 3) H[t - i] = { n: 20, r: 10 + Math.floor((40 - i) / 4), k: 40 - i, p: 60 - i };
const stats = {}; const keys = B.ev('NOUN_FREQUENCY_ORDER.slice(0, 60)');
keys.forEach((k, i) => { stats[k] = { seen: 6, wrong: i < 45 ? 0 : 4 }; });
const LONG = { 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(stats), 'sostantivi-stats-v1:hist': JSON.stringify(H) };
B = boot(LONG);
const known = B.ev("knowCounts('nouns', 'en-it').k");
ok(nums().join() === `${known} known,${60 - known} learning,+${known} gained`, `from the track record, and gained since the history began (${nums().join()})`);
ok(chart('grew').getAttribute('aria-valuemax') === '40' && chart('grew').querySelector('.prog-top').textContent === '60' && chart('grew').querySelector('.pg-known') && chart('grew').querySelector('.pg-learn')
   && chart('grew').querySelector('.prog-ends').textContent === `${short(t - 40)}today`, `over time: a day at a time from the first of the history, known with what you’re learning on top, up to 60 (${chart('grew').querySelector('.prog-ends').textContent})`);
const week = b => { let n = 0, r = 0; for (let d = t - b * 7 - 6; d <= t - b * 7; d++) if (hist()[d]) { n += hist()[d].n; r += hist()[d].r; } return { n, r, pct: Math.round(r / n * 100) }; };
ok(chart('right').getAttribute('aria-valuemax') === '5' && chart('right').querySelectorAll('.pg-bar').length === 6 && chart('right').querySelector('.prog-label').textContent === `${week(0).pct}% right`
   && chart('right').querySelector('.prog-ends').textContent === `${short(t - 41)}this week`, `% right: a week at a time, a bar for how many answers, the latest over it (${chart('right').querySelector('.prog-label').textContent})`);

// ---- Point at a chart ----
const over = (c, f, type = 'pointermove') => {   // f of the way across its plot; jsdom has no sizes, so the plot is given one
  const plot = c.querySelector('.prog-plot');
  plot.getBoundingClientRect = () => ({ left: 100, right: 300, width: 200, top: 0, bottom: 78, height: 78 });
  const e = new B.w.MouseEvent(type, { bubbles: true, clientX: 100 + 200 * f });
  plot.dispatchEvent(e);
};
const tip = c => { const x = c.querySelector('.prog-tip'); return x.hidden ? null : [x.querySelector('.tip-head').textContent, ...[...x.querySelectorAll('.tip-row')].map(r => r.textContent)].join(' · '); };
const day = d => B.ev(`progDate(${d})`);
over(chart('grew'), 0.5);
ok(tip(chart('grew')) === `${day(t - 20)} · ${H[t - 20].k}known · ${H[t - 20].p - H[t - 20].k}learning` && chart('grew').classList.contains('is-on'), `a day in the middle: ${tip(chart('grew'))}`);
ok(chart('grew').querySelector('.prog-cross').style.left === '50%' && [...chart('grew').querySelectorAll('.prog-dot')].every(x => x.style.left === '50%' && !x.hidden), 'a line down through it, and a dot on each of the two edges');
over(chart('grew'), 0.5 - 2 / 40);
ok(tip(chart('grew')).startsWith(`${day(t - 22)} · ${H[t - 23].k === undefined ? H[t - 22].k : H[t - 22] ? H[t - 22].k : H[t - 23].k}known`), 'it follows the pointer, a day at a time');
over(chart('grew'), 1);
ok(tip(chart('grew')) === `Today · ${known}known · ${60 - known}learning`, 'at its end, today');
over(chart('right'), 0.99);
ok(tip(chart('right')) === `This week · ${week(0).pct}%right · ${week(0).n}answers` && !chart('grew').classList.contains('is-on') && tip(chart('grew')) === null, `the other: ${tip(chart('right'))}; one at a time`);
over(chart('right'), 0.1);
ok(tip(chart('right')) === `${short(t - 41)} to ${short(t - 35)} · ${week(5).pct}%right · ${week(5).n}answers` && chart('right').querySelector('.prog-col').style.width.startsWith('16.6'), `its first week, the column lifted (${tip(chart('right'))})`);
const out = new B.w.MouseEvent('pointerout', { bubbles: true, relatedTarget: B.d.body });
chart('right').querySelector('.prog-plot').dispatchEvent(out);
ok(tip(chart('right')) === null && !panel().querySelector('.is-on') && chart('right').querySelector('.prog-dot:not(.is-learn)').style.left.startsWith('91.'), 'gone when you move away, the dot back on the latest');
over(chart('grew'), 0.5, 'pointerdown');
ok(tip(chart('grew')) !== null, 'a finger put down on one reads it too');
chart('grew').dispatchEvent(new B.w.MouseEvent('pointercancel', { bubbles: true }));
ok(tip(chart('grew')) === null, '…and not if it was scrolling the page');
over(chart('grew'), 0.5, 'pointerdown');
B.d.body.dispatchEvent(new B.w.MouseEvent('pointerdown', { bubbles: true }));
ok(tip(chart('grew')) === null, 'a touch anywhere else puts it away');

// ---- The same with the keys ----
const key = (c, k) => c.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const g = chart('grew');
ok(g.tabIndex === 0 && g.getAttribute('role') === 'slider' && g.getAttribute('aria-label') === 'Nouns known over time' && g.getAttribute('aria-valuetext') === `Today: ${known} known, ${60 - known} learning`, `it says today’s to begin with (${g.getAttribute('aria-valuetext')})`);
key(g, 'ArrowLeft'); key(g, 'ArrowLeft');
ok(g.getAttribute('aria-valuenow') === '38' && tip(g).startsWith(day(t - 2)), 'an arrow: a day back');
key(g, 'Home');
ok(g.getAttribute('aria-valuenow') === '0' && tip(g).startsWith(day(t - 40)), 'Home: the first');
key(g, 'ArrowLeft');
ok(g.getAttribute('aria-valuenow') === '0', 'and no further');
key(g, 'Escape');
ok(tip(g) === null, 'Escape puts it away');

// ---- Less to go on ----
{
  const few = {}; for (const i of [4, 3, 1]) few[t - i] = { n: 10, r: i === 3 ? 2 : 8, k: 5 - i, p: 6 };
  const keep = B;
  B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1:hist': JSON.stringify(few) });
  ok(chart('right').getAttribute('aria-valuemax') === '4' && chart('right').querySelectorAll('.pg-bar').length === 3 && chart('right').querySelector('.prog-ends').textContent === `${short(t - 4)}today`, 'under three weeks of history: a day at a time, a day without practice left empty');
  over(chart('right'), 0.5);
  ok(tip(chart('right')) === `${day(t - 2)} · no answers` && chart('right').querySelector('.prog-dot:not(.is-learn)').hidden, `and it says so (${tip(chart('right'))})`);
  over(chart('right'), 0.3);
  ok(parseFloat(chart('right').querySelector('.prog-dot:not(.is-learn)').style.top) <= 100, 'a day under half right is still on the chart');
  B = keep;
}

// ---- Sync, reset, the other sections ----
const m = B.ev(`syncMergeHistory({ 5: { n: 10, r: 8, k: 3, p: 5 } }, { 5: { n: 14, r: 11, k: 4, p: 6 } }, { 5: { n: 13, r: 9, k: 5, p: 5 } })`);
ok(m[5].n === 17 && m[5].r === 12 && m[5].k === 5 && m[5].p === 6, 'synced from two devices: answers add up; known and practised take the larger');
B.w.confirm = () => true;
B.d.getElementById('reset-stats').click();
ok(!B.w.localStorage.getItem('sostantivi-stats-v1:hist'), 'reset progress clears its history too');
for (const s of ['verbs', 'irregular', 'adjectives', 'avverbi']) {
  const V = boot({ 'flipcards-subject': s });
  ok(V.d.getElementById('map-panel').querySelector('.prog-title span').textContent === `${{ verbs: 'Present tense', irregular: 'Present tense', adjectives: 'Adjectives', avverbi: 'Adverbs' }[s]} progress` && V.ev(`syncedKeys().get(SUBJECTS.${s}.statsKeys['en-it'] + ':hist')`) === 'history' && V.errors.length === 0, `${s}: its own card, its history synced`);
}
ok(B.errors.length === 0, 'no errors along the way');
done();
