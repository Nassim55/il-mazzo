// I progressi's three numbers play their words (Dec 2026, design A of the canvas "Il Mazzo — practise from
// I progressi"): Known plays every word known, Learning every word practised but not yet known, Gained the
// words learnt most recently — as many as it says, over the panel's range (all, last month, last week). Each word's
// record notes the day it turned known (r.kd), so Gained knows which ones those are.
const { boot, ok, done } = require('./harness');

const panel = B => B.d.getElementById('map-panel');
const tiles = B => [...panel(B).querySelectorAll('.prog-tile')];
const view = B => B.d.querySelector('.container').dataset.view;
const deckKeys = B => B.ev('deck.map(c => c.noun)');
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// ---- Nothing practised: plain numbers, nothing to press ----
let B = boot({ 'flipcards-subject': 'nouns' });
ok(tiles(B).length === 3 && !panel(B).querySelector('[data-prog-play]') && tiles(B).every(t => t.tagName === 'DIV'), 'nothing practised yet: three plain numbers, no buttons');

// ---- A track record: 45 known, 15 learning, a history of 40 days ----
const t = B.ev('today()'), keys = B.ev('NOUN_FREQUENCY_ORDER.slice(0, 60)');
const stats = {}, srs = {};
keys.forEach((k, i) => {
  stats[k] = { seen: 10, wrong: i < 45 ? 0 : 5 };
  srs[k] = i < 45 ? { b: 4, d: t + 5, l: t - 1, h: '1111111111', rd: 4, rl: t - 1 } : { b: 1, d: t, l: t - 1, h: '0101010101', rd: 2, rl: t - 1 };
});
srs[keys[3]].kd = t - 1; srs[keys[7]].kd = t - 2; srs[keys[11]].kd = t - 9;   // three noted as they turned known
srs[keys[20]].rd = 3; srs[keys[21]].rd = 3;                                   // two from before, just past their third day right
const H = {};
for (let i = 40; i >= 1; i--) H[t - i] = { n: 10, r: 8, k: i >= 14 ? 20 : i >= 7 ? 38 : 40, p: 50 };   // 20 known two weeks ago, 38 a week ago, 40 since
B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify(stats), 'sostantivi-stats-v1:srs': JSON.stringify(srs), 'sostantivi-stats-v1:hist': JSON.stringify(H) });
const known = B.ev('progWords("known")'), learning = B.ev('progWords("learning")');
ok(known.length === 45 && learning.length === 15 && same(known, keys.slice(0, 45)) && same(learning, keys.slice(45)), `the words behind the numbers: ${known.length} known, ${learning.length} learning`);
const btn = kind => panel(B).querySelector(`button.prog-tile[data-prog-play="${kind}"]`);
ok(['known', 'learning', 'gained'].every(btn) && btn('known').querySelector('.prog-big').textContent === '45' && btn('learning').querySelector('.prog-big').textContent === '15',
   'each number is a button: known 45, learning 15');
ok(tiles(B).every(x => x.querySelector('.prog-play svg') && x.querySelector('.prog-play').getAttribute('aria-hidden') === 'true') && !/Play all|Play the/.test(panel(B).textContent),
   'a ▶ for hover in each tile, and no extra words on the page');
ok(btn('known').title === 'Play all 45 known' && /^Play all 45 known — 45 known, of \d+ · \d+%$/.test(btn('known').getAttribute('aria-label')), `its name says what it plays (${btn('known').getAttribute('aria-label')})`);

// ---- Gained follows the panel's one range: all by default ----
ok(btn('gained').querySelector('.prog-big').textContent === '+25' && /since you started · \d+ a week/.test(btn('gained').textContent)
   && panel(B).querySelector('[data-prog-range="all"]').classList.contains('active'), `all: since the history began, +25 (20 known on its first day) — ${btn('gained').querySelector('.prog-sub').textContent}`);
panel(B).querySelector('[data-prog-range="30"]').click();
ok(btn('gained').querySelector('.prog-big').textContent === '+25' && B.ev('mapPrefs().progRange') === '30' && panel(B).querySelector('[data-prog-range="30"]').getAttribute('aria-pressed') === 'true'
   && panel(B).querySelector('.prog-chart').querySelectorAll('.prog-hit').length === 30, 'last month: +25 (20 known a month ago), the charts with it — and remembered');
panel(B).querySelector('[data-prog-range="7"]').click();
ok(btn('gained').querySelector('.prog-big').textContent === '+7' && new RegExp(`since ${B.ev(`progShort(${t - 6})`)}`).test(btn('gained').textContent),
   `last week: +7 (45 now, 38 a week ago) — ${btn('gained').querySelector('.prog-sub').textContent}`);
const recent = B.ev('progWords("gained")');
ok(recent.length === 7 && recent[0] === keys[3] && recent[1] === keys[7] && recent[2] === keys[11] && same(recent.slice(3, 5), [keys[20], keys[21]]),
   'the 7 gained: the ones noted as known, newest first, then the nearest their third day right');

// ---- A tap plays them; your deck stays as it was ----
B.ev("selectedNouns = new Set(['casa', 'pane']); updateReadout();");
B.ev("inSection('adjectives', () => selectedNouns.add('piccolo'))");
ok(B.ev('handSections().join()') === 'nouns,adjectives', 'the hand holds words from two sections');
btn('known').click();
ok(view(B) === 'game' && same(deckKeys(B), known) && B.ev('deck.every(c => !c.subject || c.subject === "nouns")'), `Known: a round of all ${known.length} known nouns — nothing from the rest of the hand`);
ok(B.ev('[...selectedNouns].sort().join()') === 'casa,pane', '…and your deck is as it was, for afterwards');
B.ev('showSetup()');
btn('learning').click();
ok(view(B) === 'game' && same(deckKeys(B), learning), `Learning: a round of the ${learning.length} still being learnt`);
B.ev('showSetup()');
btn('gained').click();
ok(view(B) === 'game' && same(deckKeys(B), recent), 'Gained: a round of those 7');
B.ev('showSetup()');

// ---- The day a word turns known ----
const w = keys[50];   // learning; one right answer short of known
B.ev(`(() => { const s = loadStats(), r = loadSrs('nouns', 'en-it'); s[${JSON.stringify(w)}] = { seen: 6, wrong: 0 }; r[${JSON.stringify(w)}] = { b: 3, d: today(), l: today() - 1, h: '11111', rd: 2, rl: today() - 1 };
  localStorage.setItem('sostantivi-stats-v1', JSON.stringify(s)); saveSrs('nouns', 'en-it', r); })()`);
const rec = () => B.ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(w)}]`);
ok(!B.ev(`knowState(loadSrs('nouns', 'en-it')[${JSON.stringify(w)}], loadStats()[${JSON.stringify(w)}]).known`) && rec().kd === undefined, 'before: not known, no day noted');
B.ev(`srsAnswer('nouns', 'en-it', ${JSON.stringify(w)}, true)`);
ok(rec().kd === t, 'a right answer on its third day: known, and today noted as the day');
B.ev(`srsAnswer('nouns', 'en-it', ${JSON.stringify(w)}, true)`);
ok(rec().kd === t, 'another right answer keeps the day');
B.ev(`srsAnswer('nouns', 'en-it', ${JSON.stringify(w)}, false, false)`);
ok(rec().kd === t, 'an unlogged answer (logIt false) leaves it alone');
B.ev(`srsAnswer('nouns', 'en-it', ${JSON.stringify(w)}, false); srsAnswer('nouns', 'en-it', ${JSON.stringify(w)}, false)`);
ok(rec().kd === t, 'two wrong in a row: still known, the day kept');
B.ev(`srsAnswer('nouns', 'en-it', ${JSON.stringify(w)}, false)`);
ok(rec().kd === undefined, 'three wrong in a row: not known any more, and the day is gone');
ok(B.ev(`syncMergeSchedule({}, { a: { b: 4, d: 9, l: 5, kd: 5 } }, { a: { b: 3, d: 8, l: 4 } }).a.kd`) === 5, 'the day travels with the record when devices sync');

// ---- Through a real round ----
const v = keys[51];
B.ev(`(() => { const s = loadStats(), r = loadSrs('nouns', 'en-it'); s[${JSON.stringify(v)}] = { seen: 6, wrong: 0 }; r[${JSON.stringify(v)}] = { b: 3, d: today(), l: today() - 1, h: '11111', rd: 2, rl: today() - 1 };
  localStorage.setItem('sostantivi-stats-v1', JSON.stringify(s)); stats = loadStats(); saveSrs('nouns', 'en-it', r); showSetup(); })()`);
B.ev(`clearHand(); selectedNouns = new Set([${JSON.stringify(v)}]); updateReadout();`);
B.d.getElementById('start-btn').click();
B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click();
ok(B.ev(`loadSrs('nouns', 'en-it')[${JSON.stringify(v)}].kd`) === t, 'answered right in a round: noted as known today');
B.ev('showSetup()');
ok(B.ev('progWords("gained")')[0] === v, '…and it heads the words Gained plays');
ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings');
done();
