// Your palest words, and your most missed (Dec 30 2026; Nassim chose 20B and 21B of the canvas "Il Mazzo — the phone,
// redesigned"): one card in the place of Ripasso del giorno, beside the computer's map over I progressi, and on the phone's
// Today (phone-home has that one's page). The palest are the words you know that have waited longest; the most missed, the
// ones you've missed most and not put right since. Here: which words they are, the rounds they play, and the computer's card.
const { boot, ok, done } = require('./harness');

const T = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const J = JSON.stringify;
const store = {};   // section store → { stats, srs }
const put = (key, k, s, r) => { const x = store[key] = store[key] || { st: {}, srs: {} }; x.st[k] = s; x.srs[k] = r; };
const know = (key, k, age) => put(key, k, { seen: 10, wrong: 0 }, { b: 5, d: T + 9, l: T - age, rl: T - age, rd: 4, h: '1111111111' });
const miss = (key, k, seen, wrong, more = {}) => put(key, k, { seen, wrong }, { b: 1, d: T, l: T - 1, rl: T - 4, rd: 1, h: '1'.repeat(Math.max(0, seen - wrong)) + '0'.repeat(wrong), ...more });
const saved = (more = {}) => { const out = { 'flipcards-subject': 'nouns', ...more }; for (const [k, x] of Object.entries(store)) { out[k] = J(x.st); out[`${k}:srs`] = J(x.srs); } return out; };
const N = 'sostantivi-stats-v1', A = 'aggettivi-stats-v1', S = 'racconti-stats-v1', P = 'participi-stats-v1';
const MARKS = { 'mazzo-racconti-words-v1': J({ cestino: { ref: 'nouns:cestino', story: 'fontanella', p: 11, f: 'cestino', on: 1, at: 1 } }) };
const infinitives = w => { delete w.MAZZO_VERB_MODE; };

let B;
const $ = q => B.d.querySelector(q), text = q => ($(q) ? $(q).textContent.replace(/\s+/g, ' ').trim() : null);
const card = () => { const c = $('#pale'); return c && !c.hidden ? c : null; };
const list = f => B.ev(`${f}().map(c => c.s + ':' + c.key)`);
const view = () => B.ev('container.dataset.view');
const answer = (right = true) => { B.d.getElementById('answer').value = right ? B.ev('deck[index].italian') : 'boh'; B.d.getElementById('submit').click(); if (!right) B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click(); };
const quiet = l => ok(B.errors.length === 0 && B.warns.length === 0, `no errors or warnings (${l})${B.errors.concat(B.warns).join(' ').slice(0, 200)}`);

// ---- Which words ----
['casa', 'pane', 'acqua'].forEach((k, i) => know(N, k, 30 - i));   // 30, 29 and 28 days
know(A, 'piccolo', 40);
know(P, 'prendere-pp', 12);
know('verbi-regolari-stats', 'parlare', 20);
store['verbi-regolari-stats'].st.parlare = { attempts: 10, wrongs: 0 };
know(N, 'libro', 2);                                              // fresh: not yet
miss(N, 'cane', 13, 10); miss(N, 'gatto', 9, 9); miss(A, 'grande', 3, 2);
miss(N, 'sole', 8, 6, { b: 2, h: '00000011' });                   // put right on a later day
put(N, 'luna', { seen: 1, wrong: 0 }, { b: 1, d: T + 1, l: T, rl: T, rd: 1, h: '1' });   // met once, and right
B = boot(saved(), infinitives);
ok(list('palest').join() === 'adjectives:piccolo,nouns:casa,nouns:pane,nouns:acqua,presente:parlare,participi:prendere-pp', `the words you know that have waited longest, whatever their section (${list('palest').join(', ')})`);
ok(list('mostMissed').join() === 'nouns:cane,nouns:gatto,adjectives:grande', `the most misses first (il cane’s 10 of 13 before il gatto’s 9 of 9), none put right since, and none never missed (${list('mostMissed').join(', ')})`);
B.ev("srsAnswer('nouns', 'en-it', 'cane', false); srsAnswer('nouns', 'en-it', 'cane', true)");
ok(list('mostMissed').includes('nouns:cane'), 'missed today and right a moment later: still one to come back to');
B.ev("var realToday = today; today = () => realToday() + 1; srsAnswer('nouns', 'en-it', 'cane', true)");
ok(!list('mostMissed').includes('nouns:cane'), 'right first go the next day: off the list');
B.ev('today = realToday');
quiet('which words');

// Known goes by English → Italian, so the lists do too, whatever way round the page is
B = boot(saved(), infinitives);
const pale = list('palest').join(), missed = list('mostMissed').join();
ok(['it-en', 'listen'].every(way => { B.ev(`direction = '${way}'`); return list('palest').join() === pale && list('mostMissed').join() === missed; }), 'the same words with IT → EN chosen, or in Numeri’s A orecchio');

// A story's words: among them, once, and the deck's own when it has the word too
{
  const keep = J(store);
  know(S, 'cestino', 25);
  B = boot(saved(MARKS), infinitives);
  ok(list('palest').indexOf('racconti:cestino') === 4, 'a word you marked in a story fades with the rest');
  know(N, 'cestino', 25);
  B = boot(saved(MARKS), infinitives);
  ok(list('palest').includes('nouns:cestino') && !list('palest').includes('racconti:cestino'), 'one that’s a noun too: once, as the noun');
  B.ev("raccontoUnmark('cestino', 'fontanella')");
  ok(list('palest').includes('nouns:cestino'), 'and there still when its mark goes');
  Object.keys(store).forEach(k => delete store[k]); Object.assign(store, JSON.parse(keep));
}
// Twenty-six at most
{
  const keep = J(store), many = B.ev('NOUN_FREQUENCY_ORDER.slice(100, 180)');
  many.forEach((k, i) => (i < 40 ? know(N, k, 15 + i % 9) : miss(N, k, 5, 4)));
  B = boot(saved(), infinitives);
  ok(list('palest').length === 26 && list('mostMissed').length === 26 && text('#pale .pale-h') === 'Your 26 palest words' && B.d.querySelectorAll('#pale .pale-sq i').length === 26 && text('#pale .pale-more') === 'Your 26 most missed' && B.d.querySelectorAll('#pale .pale-mini i').length === 4,
     'two rows of thirteen and no more, a square each; and the 26 most missed on a line of their own');
  Object.keys(store).forEach(k => delete store[k]); Object.assign(store, JSON.parse(keep));
}
// Progress from before the schedule, with no day on it: given one, so it fades like the rest
B = boot({ 'flipcards-subject': 'adjectives', [N]: J({ casa: { seen: 12, wrong: 0 } }) }, infinitives);
ok(B.ev("typeof loadSrs('nouns', 'en-it').casa.d") === 'number' && B.ev('nextPale().word') === 'la casa', 'old progress in a section you haven’t opened has a day to fade from');

// ---- The card, beside the map ----
B = boot(saved(), infinitives);
ok(card() && $('.map-layout > .map-side:first-child > #pale + #map-panel') && text('#pale .pale-h') === 'Your 6 palest words' && B.d.querySelectorAll('#pale .pale-sq i').length === 6 && /^piccolo, la casa, il pane/.test(text('#pale .pale-words')) && text('#pale .pale-more') === 'Your 3 most missed',
   `over I progressi, and first on the page (under 900px it's over the map; on any, the keys reach it before a hundred buttons of rows): the palest, a square each, and under them the most missed (${text('#pale')})`);
$('.map-row[data-topic="casa"] .map-head').click();
ok(!card() && $('#map-panel').dataset.panelOf === 'casa', 'a topic opened has the column to itself');
$('[data-map-close]').click();
ok(card() && $('#map-panel').dataset.panelOf === '', 'closed: the card again, over I progressi');
const same = $('#pale');
$('.map-row[data-topic="corpo"] .map-add').click();
ok($('#pale') === same, '＋ Add on a topic leaves it be');
B.d.querySelector('#subject-toggle [data-subject="prepositions"]').click();
ok(card() && text('#pale .pale-h') === 'Your 6 palest words', 'the same on a Grammar page');
B.d.querySelector('.family-go[data-go="racconti"]').click();
ok(!$('#pale') && $('#map-panel'), 'not on Stories, whose column is the story’s');
ok(!/ripasso del giorno/i.test(B.d.body.textContent) && !B.ev("'ripasso del giorno' in GLOSS"), 'and Ripasso del giorno is nowhere');
quiet('the card');

// ---- Its rounds ----
B = boot(saved(), infinitives);
$('.map-row[data-topic="corpo"] .map-add').click();
const hand = B.ev('selectedNouns.size');
B.ev("adjMode = 'forms'; ppMode = 'coniugazioni'; direction = 'it-en'; showSetup()");
let top = null; B.w.scrollTo = (x, y) => { top = y; };
$('#pale [data-pale="palest"]').click();
ok(top === 0, 'a round begun from down the page opens at its top');
ok(view() === 'game' && B.ev('deck.length') === 6 && B.ev("new Set(deck.map(c => c.subject + ':' + c.noun)).size") === 6, 'Bring them back: six words, six cards, though Adjectives is on its forms and Participi on its persons');
ok(B.ev('direction') === 'en-it' && text('#app-title') === 'Your palest words' && B.ev("adjMode === 'forms' && ppMode === 'coniugazioni'"), 'English → Italian, under their own name, and the switches left alone');
while (view() === 'game') answer();
ok(/FINE DELLA SESSIONE/.test(text('.badge')) && !$('.complete .msg'), 'its end is any round’s');
$('#back-to-setup').click();
ok(B.ev('direction') === 'it-en' && B.ev('selectedNouns.size') === hand && text('#pale .pale-h') === 'Nothing is fading' && /^Next to go: il libro, /.test(text('#pale .pale-say')), `back: your hand and its direction as they were, nothing fading, and what’s next to (${text('#pale .pale-say')})`);
$('#pale [data-pale="missed"]').click();
ok(view() === 'game' && B.ev("deck.map(c => c.subject + ':' + c.noun).sort().join()") === 'adjectives:grande,nouns:cane,nouns:gatto' && text('#app-title') === 'Your most missed', 'Your most missed: a round of just those');
answer(); answer(false);
$('#change-btn').click();
ok(list('mostMissed').length === 2 && text('#pale .pale-more') === 'Your 2 most missed', `one put right, one missed again, one not reached: two left on the line (${list('mostMissed').join(', ')})`);
ok(/Your most missed · card 3 of 3 · 1 right so far/.test(text('#last-resume')) && B.d.getElementById('bell-count').textContent === '1', 'left part-way, it’s L’ultimo mazzo, behind the bell');
quiet('its rounds');

// ---- With IT → EN chosen, every English → Italian count is still there afterwards ----
// A round is English → Italian. Its first cards being the page's own section's, their answers were saved with the counts the
// page had loaded, Italian → English, over that section's English → Italian ones
{
  const keep = J(store);
  Object.keys(store).forEach(k => delete store[k]);
  ['casa', 'pane', 'acqua'].forEach((k, i) => know(N, k, 30 - i)); know(N, 'libro', 2); miss(N, 'cane', 5, 4);   // nouns alone, on the nouns' page
  const back = { 'sostantivi-stats-iten-v1': J({ casa: { seen: 2, wrong: 1 } }) }, counts = () => JSON.parse(B.w.localStorage.getItem(N)), whole = n => J(counts()) === J({ ...JSON.parse(J(store[N].st)), ...n });
  B = boot(saved(back), infinitives);
  B.ev("direction = 'it-en'; stats = loadStats(); showSetup()");
  $('#pale [data-pale="palest"]').click();
  const first = B.ev('deck[0].noun');
  answer();
  ok(B.ev('direction') === 'en-it' && whole({ [first]: { seen: 11, wrong: 0 } }), `one answer, one count more, the others as they were (${J(counts())})`);
  $('#change-btn').click();
  ok(B.ev('direction') === 'it-en' && B.ev("stats.casa.seen") === 2, 'back on the page, its own Italian → English counts');
  $('#last-resume').click();
  const second = B.ev('deck[index].noun');
  answer();
  ok(B.ev('direction') === 'en-it' && whole({ [first]: { seen: 11, wrong: 0 }, [second]: { seen: 11, wrong: 0 } }) && J(JSON.parse(B.w.localStorage.getItem('sostantivi-stats-iten-v1'))) === back['sostantivi-stats-iten-v1'], 'and the same when the round is picked up again');
  quiet('the counts');
  Object.keys(store).forEach(k => delete store[k]); Object.assign(store, JSON.parse(keep));
}

// ---- Early days ----
Object.keys(store).forEach(k => delete store[k]);
B = boot({ 'flipcards-subject': 'nouns' }, infinitives);
ok(!card() && $('#map-panel') && $('#pale').hidden, 'nothing practised yet: no card, I progressi where it was');
B.ev('startPalest(); startMissed()');
ok(view() === 'setup', '(and no round to play)');
miss(N, 'casa', 2, 2);
B = boot(saved(), infinitives);
ok(card() && !$('#pale .pale-h') && text('#pale') === 'Your most missed word', 'something missed and nothing known yet: just the line');
know(N, 'pane', 8);
B = boot(saved(), infinitives);
ok(text('#pale .pale-h') === 'Your palest word' && text('#pale .pale-go') === 'Bring it back', 'one of each: a word, not words');
quiet('early days');

// ---- The panel under it (jsdom lays nothing out: the stylesheet, read) ----
const css = $('style').textContent;
ok(/:is\(\.map-side, \.map-layout > #map-panel\) \{\s*position: fixed;/.test(css) && /\.map-side > #map-panel \{ position: static; flex: 0 1 auto;[^}]*overflow-y: auto/.test(css), 'from 900px the column is fixed, the card has its height and I progressi scrolls in what’s left');

done();
