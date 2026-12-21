// Mescola in the card's corner (Dec 21 2026, F of the canvas "Il Mazzo — Mescola on the card screen", with the round menu's
// circling arrows): the card's top-left corner deals the same deck again from card 1, with a short cut of the deck as it goes;
// it left the round's band. Hidden on the card's back; a streak moves along to make room.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev, w } = B;
const btn = () => d.getElementById('reshuffle-btn'), box = () => d.getElementById('answer'), card = () => d.querySelector('#game-area > .card:not(.card-ghost)');
const play = () => { box().value = ev('deck[index].italian'); d.getElementById('submit').click(); d.getElementById('submit').click(); };
ev("clearHand(); topicsIn(['tempo']); updateReadout();");
d.getElementById('start-btn').click();

// ---- Where it is ----
ok(btn() && btn().tagName === 'BUTTON' && btn().type === 'button' && btn().parentElement === card() && btn().classList.contains('card-corner'),
   'Mescola is a button in the round card’s corner');
ok(btn().textContent.trim() === 'Mescola' && btn().dataset.gloss === 'mescola' && btn().querySelector('svg[aria-hidden="true"] path[d^="M3 12a9 9 0 0 1 15.4-6.4"]'),
   'its word (a phone hides it but a screen reader keeps it), the gloss slip, and the circling arrows the band used');
ok(!d.getElementById('controls').querySelector('#reshuffle-btn, [data-gloss="mescola"]'), 'gone from the round’s band');
ok(w.getComputedStyle(btn()).display !== 'none' && w.getComputedStyle(d.getElementById('streak-display')).left === '118px', 'on the face it shows, and a streak sits after it');

// ---- What it does: the same cards, from card 1 ----
const keys = JSON.stringify(ev('deck.map(c => c.key).sort()'));
play();
ok(ev('index') === 1 && ev('score') === 1, 'a card played: card 2, the score 1');
ok(w.getComputedStyle(btn()).display !== 'none', 'the next card’s face has it again');
const orders = new Set([JSON.stringify(ev('deck.map(c => c.key)'))]);
btn().click();
ok(ev('container.dataset.view') === 'game' && ev('index') === 0 && ev('score') === 0 && ev('streak') === 0 && JSON.stringify(ev('deck.map(c => c.key).sort()')) === keys,
   'Mescola: the same cards dealt again, from card 1, the score back to 0');
ok(d.activeElement === box() && d.getElementById('cardnum').textContent === '001', 'straight back to typing, on card 001');
for (let k = 0; k < 3; k++) { orders.add(JSON.stringify(ev('deck.map(c => c.key)'))); btn().click(); }
ok(orders.size > 1, `in a new order (${orders.size} orders in four deals)`);

// ---- The keyboard stays up ----
box().focus();
const tap = new w.Event('pointerdown', { bubbles: true, cancelable: true });
btn().dispatchEvent(tap);
ok(tap.defaultPrevented, 'a tap on it leaves the answer box focused (a phone keeps its keyboard)');

// ---- The back: not there ----
box().value = 'xyz';
d.getElementById('submit').click();
ok(!d.getElementById('feedback').classList.contains('hidden') && w.getComputedStyle(btn()).display === 'none', 'on the back (the question takes that corner) it is hidden');
ok(w.getComputedStyle(d.getElementById('streak-display')).left === '22px', 'and a streak goes back to the corner, at the foot');

// ---- The cut of the deck: a copy of the old face over the new first card, only where cards can move ----
ok(!d.querySelector('.card-ghost'), 'no animations (jsdom): no copy is made');
const B2 = boot({ 'flipcards-subject': 'nouns' });
B2.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
B2.d.getElementById('start-btn').click();
const runs = [];
B2.w.Element.prototype.animate = function (frames, opts) { runs.push({ el: this, frames, opts }); return { finished: new Promise(() => {}) }; };   // never ends: the copy stays to be seen
B2.w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
B2.d.getElementById('reshuffle-btn').click();
ok(!B2.d.querySelector('.card-ghost') && runs.length === 0 && B2.ev('index') === 0, 'with “reduce motion” on, nothing moves — card 1 is simply there');
B2.w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
const was = B2.d.getElementById('prompt').textContent;
B2.d.getElementById('reshuffle-btn').click();
const ghost = B2.d.querySelector('#game-area > .card-ghost');
ok(ghost && ghost.getAttribute('aria-hidden') === 'true' && ghost.inert && !ghost.querySelector('[id]') && ghost.textContent.includes(was),
   'with it off, a copy of the old face goes over the new card: hidden from screen readers, out of reach, no ids');
ok(runs.length === 2 && runs.every(r => r.opts.duration <= 600) && runs[0].el === ghost && runs[1].el === B2.d.querySelector('#game-area > .card:not(.card-ghost)'),
   'two short moves, under 0.6s: the old face and the new first card');
ok(runs[0].frames.some(f => /translate\(-/.test(f.transform)) && runs[1].frames.some(f => /translate\(\d/.test(f.transform)) && runs[0].frames.at(-1).opacity === 0,
   'they part, the old face to the left and the new card to the right, and the old one fades under as they close');
ok(B.errors.length === 0 && B2.errors.length === 0, 'no errors');

done();
