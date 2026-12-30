// The card's back, the whole screen on a phone (Dec 2026, Nassim chose A, M2 and the swipe of the canvas
// "Il Mazzo — the card's back on a phone"): answered, with nothing left to type, Il Mazzo's keys fold away but for the
// check key, which reads Avanti; after a miss the keys stay until the word is typed again, and the back opens the moment
// it matches; a sideways flick deals the card away as Avanti does. A computer is unchanged.
const { boot, ok, done } = require('./harness');

const pointer = (B, el, type, x, y) => {   // jsdom has no PointerEvent: a plain event with its fields
  const e = new B.w.Event(type, { bubbles: true, cancelable: true });
  for (const [k, v] of Object.entries({ pointerType: 'touch', pointerId: 1, button: 0, clientX: x, clientY: y })) Object.defineProperty(e, k, { value: v });
  el.dispatchEvent(e);
};
const boots = [];
const phone = (subj = 'nouns', topics = "topicsIn(['tempo'])", dir) => {
  const B = boot({ 'flipcards-subject': subj });
  boots.push(B);
  B.w.Element.prototype.animate = () => ({ finished: new Promise(() => {}) });   // the deal's copy stays to be seen
  B.ev(`clearHand(); ${topics}; ${dir ? `direction = '${dir}';` : ''} updateReadout();`);
  B.d.getElementById('start-btn').click();
  B.ev('setOwnKeyboard(true)');
  return B;
};
const press = (B, k) => B.d.querySelector(`#mz-kb [data-k="${k}"]`).click();
const typeKeys = (B, s) => { for (const ch of s) press(B, ch === ' ' ? 'space' : ch); };
const full = B => B.d.getElementById('container').classList.contains('back-full');
const goKey = B => B.d.querySelector('#mz-kb .mz-bottom .mz-go');
const card = B => B.d.querySelector('#game-area > .card:not(.card-ghost)');

// ---- A right answer: the whole back, Avanti on the check key ----
let B = phone();
ok(!full(B) && goKey(B).getAttribute('aria-label') === 'Check', 'a new card: the keys are up, the check key checks');
typeKeys(B, B.ev('deck[0].italian'));
ok(!full(B), 'typing: still the keys');
press(B, 'go');
ok(full(B) && B.ev('score') === 1 && goKey(B).getAttribute('aria-label') === 'Next: the next card', 'right: the back takes the screen, and the check key is Next');
ok([...B.d.querySelectorAll('#feedback .fb-line.fold')].every(l => l.classList.contains('open')), 'the nota shown whole');
const st = B.w.getComputedStyle(B.d.querySelector('#game-area > .input-row'));
ok(st.display === 'none' && B.w.getComputedStyle(B.d.querySelector('#mz-kb .mz-row')).display === 'none'
   && B.w.getComputedStyle(B.d.querySelector('#mz-kb .mz-bottom')).display === 'flex' && B.w.getComputedStyle(B.d.querySelector('#mz-kb .mz-space')).visibility === 'hidden',
   'the answer row and every key but the check key are gone; the check key keeps its row');
ok(B.w.getComputedStyle(B.d.querySelector('#mz-kb .mz-bottom .mz-go-word')).display === 'inline' && [...B.d.querySelectorAll('#mz-kb .mz-go-word')].every(x => x.textContent === 'Next'), 'the check key reads Next');
const kbSt = B.w.getComputedStyle(B.d.getElementById('mz-kb'));
ok(kbSt.paddingRight === '14px' && /14px/.test(kbSt.paddingBottom), "Next comes in to the card's edge and up from the foot: clear of a phone's round corner");
press(B, 'go');
ok(B.ev('index') === 1 && !full(B) && goKey(B).getAttribute('aria-label') === 'Check' && B.d.querySelector('.card-ghost'), 'Next: the next card is dealt, the keys come back');

// ---- A miss: the keys stay; the word typed again opens the back by itself (M2) ----
const right = B.ev('deck[1].italian');
const statsBefore = () => B.ev(`JSON.stringify(stats[deck[1].noun] || null)`);
typeKeys(B, 'qualcosa');
press(B, 'go');
const afterMiss = { score: B.ev('score'), stats: statsBefore() };
ok(!full(B) && B.ev('mustRetype') === true, 'a miss: the keys stay up to type the word again');
typeKeys(B, right.slice(0, -1));
ok(!full(B) && B.ev('mustRetype') === true, 'not yet the whole word: still typing');
typeKeys(B, right.slice(-1));
ok(full(B) && B.ev('index') === 1 && B.ev('mustRetype') === false && B.d.querySelector('#feedback .fb-retyped') && B.d.getElementById('answer').dataset.locked === '1',
   'the moment it matches, the back opens — no check key needed — marked typed again, and the box locked');
ok(B.ev('score') === afterMiss.score && statsBefore() === afterMiss.stats && B.ev('roundLog[1].miss') === true, 'typed again counts for nothing: the miss stands');
press(B, 'go');
ok(B.ev('index') === 2 && !full(B), 'Next: the next card');

// ---- A wrong copy keeps the keys; the check key still shakes it ----
typeKeys(B, 'qualcosa'); press(B, 'go');
typeKeys(B, 'la cosa'); press(B, 'go');
ok(B.ev('index') === 2 && !full(B) && B.d.getElementById('answer').classList.contains('retype-miss'), 'a wrong copy: no back, the box shakes');
B.ev("document.getElementById('answer').value = ''");
typeKeys(B, B.ev('deck[2].italian'));
ok(full(B), 'then the right copy opens it');

// ---- The swipe ----
B = phone();
const swipe = (dx, dy = 0, steps = 4) => {
  const c = card(B);
  pointer(B, c, 'pointerdown', 300, 400);
  for (let i = 1; i <= steps; i++) pointer(B, c, 'pointermove', 300 + dx * i / steps, 400 + dy * i / steps);
  pointer(B, c, 'pointerup', 300 + dx, 400 + dy);
};
swipe(-200);
ok(B.ev('index') === 0 && !B.d.querySelector('.card-ghost'), 'not answered yet: a swipe does nothing');
typeKeys(B, B.ev('deck[0].italian')); press(B, 'go');
swipe(-30, 0, 30);
ok(B.ev('index') === 0 && full(B) && card(B).style.transform === '', 'a short, slow drag: the card springs back');
swipe(-20, -160);
ok(B.ev('index') === 0 && card(B).style.transform === '', 'up and down: reading the back, not a swipe');
swipe(180);
ok(B.ev('index') === 0 && card(B).style.transform === '', 'to the right: it springs back');
const c0 = card(B);
pointer(B, c0, 'pointerdown', 300, 400);
pointer(B, c0, 'pointermove', 250, 404);
ok(/translate\(-50px/.test(c0.style.transform) && /rotate\(-/.test(c0.style.transform), 'the card follows the finger, tilting as it goes');
pointer(B, c0, 'pointermove', 120, 408);
pointer(B, c0, 'pointerup', 120, 408);
const ghost = B.d.querySelector('.card-ghost');
ok(B.ev('index') === 1 && ghost && /translate\(-180px/.test(ghost.style.transform) && card(B).style.transform === '' && !full(B),
   'far enough to the left: dealt away from where it was let go, as Next does; the next card, the keys back');
let toggled = 0;
B.d.getElementById('game-area').addEventListener('click', () => { toggled++; });
card(B).click();
ok(toggled === 0, 'the click that ends a drag is not a tap');

// ---- I was right: counted, then the whole back ----
B = phone('nouns', "topicsIn(['tempo'])", 'it-en');
typeKeys(B, 'qualcosa'); press(B, 'go');
ok(full(B) && B.ev('mustRetype') === false && B.d.getElementById('override-btn'), 'Italian → English, a miss: nothing to type again (Dec 19 2026), so the whole back at once, with I was right');
B.d.getElementById('override-btn').click();
ok(full(B) && B.d.querySelector('#feedback.correct'), 'counted as right: still the whole back, Next');

// ---- A verb's infinitive, missed and typed again: Avanti starts its forms ----
const V = boot({ 'flipcards-subject': 'verbs' }, w => { w.MAZZO_INFINITIVE_FIRST = true; });
boots.push(V);
V.ev(`selectedNouns = new Set(['parlare']); updateReadout();`);
V.d.getElementById('start-btn').click();
V.ev('setOwnKeyboard(true)');
ok(V.ev('currentCard().gate') === true, 'a verb begins with its infinitive');
typeKeys(V, 'qualcosa'); press(V, 'go');
ok(!full(V) && V.ev('mustRetype') === true, 'missed: the keys stay');
typeKeys(V, 'parlare');
ok(full(V) && V.ev('currentCard().gate') === true, 'typed again: the whole back');
press(V, 'go');
ok(!full(V) && V.ev('!!currentCard().person') && !V.ev('verbGate') && V.ev('index') === 0, 'Next: its first form');

// ---- A computer: unchanged ----
const C = boot({ 'flipcards-subject': 'nouns' });
C.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
C.d.getElementById('start-btn').click();
const box = () => C.d.getElementById('answer'), sub = () => C.d.getElementById('submit');
box().value = 'qualcosa'; sub().click();
box().value = C.ev('deck[0].italian');
box().dispatchEvent(new C.w.Event('input', { bubbles: true }));
ok(C.ev('index') === 0 && C.ev('mustRetype') === true && !C.d.getElementById('container').classList.contains('back-full'), 'a computer: typing the word again does not open anything by itself');
sub().click();
ok(C.ev('index') === 1 && !C.d.getElementById('container').classList.contains('back-full'), 'Write it again moves straight on, as before');

ok([...boots, C].every(x => x.errors.length === 0), `no errors${[...boots, C].flatMap(x => x.errors).map(e => `: ${e}`).join('')}`);
done();
