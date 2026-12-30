// A spasso: out and about, listen only. Each card is read — the Italian, then the English
// — five times over, then the next, and round again at the end, for as long as it's left
// on. A stand-in speech engine records every line; the test finishes each one by hand.
const { boot, ok, done } = require('./harness');

const VOICES = [
  { name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true },
  { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha', localService: true },
  { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true }
];
function fakes(voices = VOICES) {
  return w => {
    w.__said = []; w.__cancels = 0; w.__vis = 'visible';
    w.SpeechSynthesisUtterance = function (text) { this.text = text; };
    Object.defineProperty(w, 'speechSynthesis', { configurable: true, value: { getVoices: () => voices, cancel() { w.__cancels++; }, speak(u) { w.__said.push(u); }, addEventListener() {}, speaking: false } });
    w.__wakes = [];
    Object.defineProperty(w.navigator, 'wakeLock', { configurable: true, value: { request: async () => { const l = { released: false, release: async () => { l.released = true; }, addEventListener() {} }; w.__wakes.push(l); return l; } } });
    Object.defineProperty(w.document, 'visibilityState', { configurable: true, get: () => w.__vis });
  };
}
const wait = (B, ms = 15) => new Promise(r => B.w.setTimeout(r, ms));
const last = B => B.w.__said[B.w.__said.length - 1];
const finish = async B => { const u = last(B); if (u.onstart) u.onstart(); if (u.onend) u.onend(); await wait(B); };
const fast = B => B.ev('Object.assign(PASSIVE_GAPS, { itEn: 1, again: 1, next: 1, watchdogBase: 100000, watchdogPerChar: 0 })');
const start = (B, keys) => { B.ev(`selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`); fast(B); B.ev("startPassiveHand()"); };
const view = B => B.d.querySelector('.container').dataset.view;
const txt = (B, id) => B.d.getElementById(id).textContent.trim();
const playLbl = B => B.d.getElementById('passive-play').getAttribute('aria-label');
const tapLoopTo = (B, n) => { for (let k = 0; k < 10 && B.ev('passivePrefs.reps') !== n; k++) B.d.getElementById('passive-loop').click(); };

(async () => {
  // ---- On the setup screen ----
  let B = boot({ 'flipcards-subject': 'nouns' }, fakes());
  const btn = B.d.getElementById('spasso-btn'), start0 = B.d.getElementById('start-btn');
  ok(btn && btn.previousElementSibling === start0 && btn.textContent.trim() === '' && btn.querySelector('svg.spasso-ico') && /^Hands-free, out and about: .*the Italian then the English, 5 times over, on a loop/.test(btn.title)
       && !B.d.querySelector('#direction-toggle [data-direction="spasso"]') && B.d.querySelectorAll('#direction-toggle [data-direction]').length === 2 && !B.d.querySelector('#direction-toggle [data-direction="listen"]'),
     'Hands-free is its own round button right after Start, headphones drawn in line, no words; the switch keeps to EN → IT and IT → EN');
  B.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
  const tempoN = B.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length");
  ok(tempoN > 10 && !btn.hidden && btn.getAttribute('aria-label') === `Hands-free · ${tempoN} cards: choose which to hear, nothing to type` && /^▶ Start · /.test(start0.textContent) && /choose which of your cards to hear/.test(btn.title),
     'with a hand: shown, its name says what it does; Start still says ▶ Start');
  B.ev("selectedNouns = new Set(['casa', 'pane', 'sole']); deckTopics = null; updateReadout();");
  ok(btn.getAttribute('aria-label') === 'Hands-free · 3 cards: choose which to hear, nothing to type', '…however small');
  B.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
  B.ev("window.__heard = 0; const realPH = startPassiveHand; startPassiveHand = () => { window.__heard++; }; window.__realPH = realPH;");
  btn.click();
  ok(B.ev('window.__heard') === 0 && !B.d.getElementById('spasso-pop').hidden && B.ev('direction') === 'en-it', 'a tap opens the choice of cards (tests/spasso-pick) — no mode to leave on, the direction untouched');
  btn.click();
  B.ev("startPassiveHand = window.__realPH;");
  B.ev("selectedNouns = new Set(); capValue = ''; updateReadout();");
  ok(start0.disabled && !btn.hidden && btn.getAttribute('aria-disabled') === 'true' && btn.getAttribute('aria-label') === 'Hands-free · add some cards to hear them',
     'with nothing to play, Start waits and Hands-free stays, faded');
  btn.click();
  ok(B.d.getElementById('spasso-pop').hidden && btn.getAttribute('aria-expanded') === 'false', '…and a tap on it opens nothing');
  B.ev("selectedNouns = new Set(['casa']); deckTopics = null; updateReadout();");
  ok(!btn.hasAttribute('aria-disabled'), 'a card in the hand wakes it');
  B.ev("selectedNouns = new Set(); updateReadout();");

  // ---- Italian, then English, five times; then the next card ----
  start(B, ['casa', 'pane']);
  await wait(B);
  const cards = B.ev('passive.cards.map(c => c.noun)');
  const it = k => B.ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).it`), en = k => B.ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).en`);
  ok(view(B) === 'passive' && B.w.__wakes.length === 1, 'it opens its own screen, and keeps the screen awake (phones stop the voice when it locks)');
  ok(last(B).text === it(cards[0]) && last(B).voice.name === 'Alice' && last(B).rate === 0.9, 'first the Italian, in the Italian voice, straight from the tap');
  await finish(B);
  ok(last(B).text === en(cards[0]) && last(B).voice.name === 'Daniel' && last(B).rate === 0.95, 'then the English, in an English voice (British first)');
  for (let k = 0; k < 4; k++) await finish(B);
  ok(B.w.__said.length === 6 && last(B).text === en(cards[0]) && txt(B, 'passive-rep') === 'Repeat 3 of 5', '…and again: on the third time round, it says so');
  for (let k = 0; k < 5; k++) await finish(B);
  ok(B.w.__said.length === 11 && last(B).text === it(cards[1]) && txt(B, 'passive-where') === 'Card 2 of 2 · round 1' && txt(B, 'passive-rep') === 'Repeat 1 of 5',
     'five times Italian-and-English, then the next card');
  ok(B.w.__said.slice(0, 10).map(u => u.voice.name).join() === 'Alice,Daniel,Alice,Daniel,Alice,Daniel,Alice,Daniel,Alice,Daniel', 'always the Italian first, the English right after');
  for (let k = 0; k < 10; k++) await finish(B);
  ok(B.w.__said.length === 21 && /round 2/.test(txt(B, 'passive-where')) && B.ev('passive.cards.map(c => c.noun).sort().join()') === 'casa,pane'
     && last(B).text === it(B.ev('passive.cards[0].noun')), 'at the end of the deck, round again (in a new order) — for as long as it\'s left on');
  ok(!B.w.localStorage.getItem('sostantivi-stats-v1') && !B.w.localStorage.getItem('sostantivi-stats-v1:srs'), 'nothing heard is counted: no scores, no reviews');

  // ---- Pause, carry on, skip ----
  const before = B.w.__said.length, playing = last(B), cancels = B.w.__cancels, at = B.ev('passive.index');
  B.d.getElementById('passive-play').click();
  ok(B.w.__cancels > cancels && playLbl(B) === 'Carry on' && B.d.getElementById('passive-play').dataset.state === 'play', 'pause stops the voice (the seal now says carry on)');
  if (playing.onend) playing.onend(); await wait(B);
  ok(B.w.__said.length === before, '…and nothing more is said, even as the stopped line ends');
  B.d.getElementById('passive-play').click();
  ok(B.w.__said.length === before + 1 && B.ev('passive.index') === at && last(B).voice.name === 'Alice', 'Pick up carries on with the same card, from its Italian');
  B.d.getElementById('passive-next').click(); await wait(B, 120);
  ok(B.ev('passive.index') === (at + 1) % 2 && last(B).text === it(B.ev('passive.cards[passive.index].noun')), '⏭ the next card, from its Italian');
  B.d.getElementById('passive-prev').click(); await wait(B, 120);
  ok(B.ev('passive.index') === at, '⏮ back one');

  // ---- Settings: how many times (the loop: a tap, one more; after 10, back to 1), and how fast ----
  const loop = B.d.getElementById('passive-loop');
  ok(txt(B, 'passive-reps') === '5' && loop.getAttribute('aria-label') === 'Repeats: 5. Tap for 6' && B.d.querySelectorAll('#passive-dots .passive-dot').length === 5, 'the loop says 5, and there are five dots');
  loop.click();
  ok(txt(B, 'passive-reps') === '6' && B.d.querySelectorAll('#passive-dots .passive-dot').length === 6, 'a tap: one more repeat, one more dot');
  tapLoopTo(B, 10); loop.click();
  ok(txt(B, 'passive-reps') === '1' && loop.getAttribute('aria-label') === 'Repeats: 1. Tap for 2', '…and after 10, back to 1');
  loop.click(); loop.click();
  ok(txt(B, 'passive-reps') === '3' && JSON.parse(B.w.localStorage.getItem('mazzo-passive-v1')).reps === 3 && txt(B, 'passive-rep') === 'Repeat 1 of 3'
     && B.d.querySelectorAll('#passive-dots .passive-dot').length === 3 && B.d.querySelectorAll('#passive-dots .now').length === 1, 'Repeats: remembered on this device, the dots following');
  const n0 = B.w.__said.length;
  for (let k = 0; k < 6; k++) await finish(B);
  ok(B.w.__said.length === n0 + 6 && B.ev('passive.index') !== at, 'three times each now');
  ok(!B.d.getElementById('passive-speed') && !/Lento/.test(B.d.querySelector('.passive').textContent) && B.w.__said.filter(u => u.voice.name === 'Alice').every(u => u.rate === 0.9),
     'no Lento (Dec 2026): the Italian always at the one speed');

  // ---- The screen: the card's back, nothing under it (Dec 2026) ----
  const pc = B.ev('passive.cards[passive.index]'), cardEl = B.d.getElementById('passive-card');
  ok(cardEl.classList.contains('card') && cardEl.querySelector(':scope > .feedback > .feedback-body > .fb-head #passive-it') && txt(B, 'passive-it') === B.ev('sayText(passive.cards[passive.index])')
     && txt(B, 'passive-en') === pc.english && B.d.getElementById('passive-en').classList.contains('prompt'),
     'the card\'s back: the Italian large in its head, the English in the corner');
  ok(cardEl.querySelector('.fb-head > .passive-dots-row > #passive-prev + #passive-dots') && cardEl.querySelector('.fb-head > .passive-play') && cardEl.querySelector('#passive-loop .passive-loop-lbl').dataset.gloss === 'repeats',
     '⏮ and ⏭ either side of the dots, play on the rule, the loop in the corner');
  const noteOnly = el => { const c = el.cloneNode(true); c.querySelector('.feedback-example')?.remove(); return c.innerHTML.replace(/ $/, ''); };   // the example runs on at its end
  ok(cardEl.querySelector('.fb-lines .feedback-note') && cardEl.querySelector('.fb-lines .fb-lbl').textContent === 'note' && noteOnly(cardEl.querySelector('.feedback-note')) === pc.note
     && !!cardEl.querySelector('.origin') === !!B.ev('originHTML(passive.cards[passive.index])'), 'its journey and note, as after a typed answer');
  B.d.getElementById('passive-next').click(); await wait(B, 120);
  ok(noteOnly(cardEl.querySelector('.feedback-note')) === B.ev('passive.cards[passive.index].note') && B.d.querySelectorAll('#passive-body > .fb-head').length === 1 && B.d.querySelectorAll('#passive-body .fb-lines').length === 1,
     '…changing with the card');
  ok(!B.d.getElementById('passive-lock') && !B.d.getElementById('passive-cover') && !B.d.getElementById('passive-note') && !B.d.querySelector('.passive-controls, .passive-settings'),
     'no pocket lock, no note, no controls under the card');
  ok(B.d.getElementById('passive-progress').style.width === `${100 * (B.ev('passive.index') + 1) / 2}%` && B.d.getElementById('passive-where').classList.contains('vh'),
     'how far through: a bar over the card (the words for screen readers only)');

  // ---- The screen going off and back on ----
  const n1 = B.w.__said.length, stalled = last(B);
  B.w.__vis = 'hidden'; B.w.__wakes.forEach(l => { l.released = true; });   // as the browser does when the page is hidden
  B.d.dispatchEvent(new B.w.Event('visibilitychange'));
  if (stalled.onend) stalled.onend(); await wait(B);
  ok(B.w.__said.length === n1, 'screen off: the browser stops the voice, and the player waits');
  B.w.__vis = 'visible'; B.d.dispatchEvent(new B.w.Event('visibilitychange')); await wait(B);
  ok(B.w.__said.length === n1 + 1 && last(B).voice.name === 'Alice' && B.w.__wakes.length >= 2, 'screen back on: the card\'s Italian again, and the screen kept awake again');

  // ---- A line that never ends, or never starts ----
  B.ev('Object.assign(PASSIVE_GAPS, { watchdogBase: 40 })');
  await finish(B); const u2 = last(B); if (u2.onstart) u2.onstart(); await wait(B, 80);
  ok(B.w.__said.length > n1 + 2 && last(B) !== u2, 'a line that starts but never says it ended: carried on regardless');
  await wait(B, 80);
  ok(playLbl(B) === 'Carry on' && /didn’t start/.test(txt(B, 'spasso-msg')), 'a line that never starts at all: it pauses, and says how to carry on');
  ok(B.d.querySelector('#game-area #spasso-msg') && B.d.querySelectorAll('[id="passive-msg"]').length === 1 && !txt(B, 'passive-msg'),
     'and says it in the player: the setup page has a line of its own (Dec 24 2026: both had one id, so the player\'s words went to the hidden page)');

  // ---- Fine ----
  B.ev('Object.assign(PASSIVE_GAPS, { watchdogBase: 100000 })');
  B.d.getElementById('passive-play').click();
  const n2 = B.w.__said.length, endLine = last(B);
  B.d.getElementById('passive-end').click();
  if (endLine.onend) endLine.onend(); await wait(B);
  ok(view(B) === 'setup' && B.w.__said.length === n2 && B.w.__wakes.every(l => l.released) && B.ev('passive') === null, 'Fine: back to the setup screen, the voice stopped, the screen free to sleep');
  B.ev("startPassiveHand()"); await wait(B);
  B.d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(view(B) === 'passive', 'Enter does nothing behind the player');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors along the way');

  // ---- The whole hand: no limit on the cards (Dec 23 2026; 10 at most until every line was recorded) ----
  B.d.getElementById('passive-end').click(); await wait(B);
  B.ev("clearHand(); topicsIn(['tempo']); updateReadout();"); fast(B);
  const tempo = B.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns");
  const dealt = [];
  for (let k = 0; k < 4; k++) {
    B.ev("startPassiveHand()"); await wait(B);
    dealt.push(B.ev('passive.cards.map(c => c.noun)'));
    B.d.getElementById('passive-end').click(); await wait(B);
  }
  ok(dealt.every(d => [...d].sort().join() === [...tempo].sort().join()) && new Set(dealt.map(d => d.join())).size > 1,
     'every card of the hand, in a different order each time');
  ok(B.ev('handCards().length') === tempoN && view(B) === 'setup', 'Start deals the whole hand too');
  B.ev("startPassiveHand()"); await wait(B);
  const firstDeal = B.ev('passive.cards.map(c => c.noun).sort().join()');
  B.ev('passive.index = passive.cards.length - 1; passive.rep = passive.reps || 5;');
  for (let k = 0; k < 12 && B.ev('passive.pass') === 1; k++) await finish(B);
  ok(B.ev('passive.pass') === 2 && B.ev('passive.cards.map(c => c.noun).sort().join()') === firstDeal, 'round again: the same cards, in a new order');
  B.d.getElementById('passive-end').click(); await wait(B);
  B.ev("applySubject('adjectives'); clearHand(); topicsIn(['freq1']); applySubject('nouns'); topicsIn(['tempo']); updateReadout();");
  const both = B.ev('handCards().length');
  B.ev("startPassiveHand()"); await wait(B);
  const mixed = B.ev("passive.cards.map(c => (c.subject || '') + ':' + c.noun)");
  ok(mixed.length === both && both > tempoN && ['nouns:', 'adjectives:'].every(s => mixed.some(k => k.startsWith(s))) && new Set(mixed).size === mixed.length, 'a hand from two sections: every card of both');
  B.d.getElementById('passive-end').click(); await wait(B);

  // ---- Verbs: the pronoun with the Italian; the English said cleanly ----
  B = boot({ 'flipcards-subject': 'verbs', 'mazzo-passive-v1': '{"reps":5,"slow":true}' }, fakes());
  start(B, ['parlare']);
  await wait(B);
  const card = B.ev('passive.cards[0]');
  ok(last(B).rate === 0.9 && B.ev('passivePrefs.slow') === undefined, 'an old Lento setting on the device is let go');
  ok(last(B).text === B.ev('sayText(passive.cards[0])') && (!card.person || / /.test(last(B).text)), 'verbs: the Italian as the cards say it, with its pronoun');
  for (let k = 0; k < 12 && !(B.ev('passive.cards[passive.index].english') || '').includes('(pl)'); k++) await finish(B);
  const pl = B.ev('passive.cards[passive.index]');
  if (pl.english.includes('(pl)')) { while (last(B).voice.name !== 'Daniel') await finish(B); }
  ok(!/\(pl\)|\//.test(B.w.__said.filter(u => u.voice.name === 'Daniel').map(u => u.text).join(' ')), 'the English is made to be said: "you all", "he or she", no slashes');
  ok(B.ev("spokenEnglish('you (pl) send')") === 'you all send' && B.ev("spokenEnglish('he/she remembers / reminds')") === 'he or she remembers, or reminds'
     && B.ev("spokenEnglish('I talk about the friend (f.).')") === 'I talk about the friend.' && B.ev("spokenEnglish('You speak Italian? (tu)')") === 'You speak Italian?'
     && B.ev("spokenEnglish('fresh · cool')") === 'fresh, cool', '…as in: you all send · he or she remembers, or reminds · fresh, cool');
  ok(B.ev("spokenEnglish('to know (facts, how to)')") === 'to know' && B.ev("spokenEnglish('Good morning! What you take (formal)?')") === 'Good morning! What you take?'
     && B.ev("spokenEnglish('Do you like it? (tu) I do!')") === 'Do you like it? I do!' && B.ev("spokenEnglish('the wall (of a room)')") === 'the wall',
     'nothing in brackets is read out: "to know (facts, how to)" is said "to know"');
  ok(B.ev("spokenEnglish('5.700')") === '5,700' && B.ev("spokenEnglish('1.000.000')") === '1,000,000' && B.ev("spokenEnglish('It costs 3.50.')") === 'It costs 3.50.' && B.ev("sayText({ italian: 'ci vuole / ci vogliono' })") === 'ci vuole, ci vogliono',
     'an Italian 5.700 is said as five thousand seven hundred, not five point seven; and no slash is read out in Italian');
  const per = B.ev('passive.cards.length');
  B.d.getElementById('passive-end').click(); await wait(B);
  start(B, ['parlare', 'abitare', 'ascoltare', 'arrivare', 'aspettare']);
  await wait(B);
  const vc = B.ev('passive.cards.map(c => c.noun)'), byVerb = {};
  vc.forEach(k => { byVerb[k] = (byVerb[k] || 0) + 1; });
  ok(per > 1 && vc.length === per * 5 && Object.values(byVerb).every(n => n === per), 'verbs: every form of each');

  // ---- No Italian voice ----
  B = boot({ 'flipcards-subject': 'nouns' }, fakes([VOICES[1]]));
  start(B, ['casa']);
  ok(view(B) === 'setup' && /no Italian voice/.test(B.d.getElementById('passive-msg').textContent), 'no Italian voice on the device: it says so, and stays put');
  done();
})();
