// The card as a playing card (Dec 13 2026, Nassim chose C1 of the canvas "Il Mazzo — the card as real card",
// 14ZAmZsBw7Vzd9vCpbbsLA): sharp corners, a linen face, a printed double gold frame, the next two cards of the deck
// lying askew beneath it — and the card's number staying where it was, top right, with no second index at the foot.
const fs = require('fs'), path = require('path');
const { boot, ok, done } = require('./harness');

const css = fs.readFileSync(path.join(__dirname, '..', 'app.css'), 'utf8');
const block = css.slice(css.indexOf('/* ===== The card as a playing card'));
const rule = sel => { const i = block.indexOf(sel + ' {'); return i < 0 ? '' : block.slice(i, block.indexOf('}', i) + 1); };

ok(block.length > 0 && block.indexOf('/* =====', 10) < 0, 'the playing card is the last layer of the stylesheet, so it wins over the card\'s older rules');
ok(/--frame: 10px/.test(rule('.card')) && /repeating-linear-gradient\(0deg/.test(rule('.card')) && /repeating-linear-gradient\(90deg/.test(rule('.card')),
   'the face: a frame 10px in, and a linen finish of fine crossed lines');
const frame = rule('.card::after');
ok(/inset: var\(--frame\)/.test(frame) && /border: 1px solid rgba\(176, 133, 64/.test(frame) && /outline: 1px solid rgba\(176, 133, 64/.test(frame) && /outline-offset: -6px/.test(frame),
   'the printed frame: two gold lines, the inner one fainter, drawn by the card\'s own ::after');
ok(/border-radius: 3px/.test(css.slice(css.indexOf('  .card {'), css.indexOf('}', css.indexOf('  .card {')))), 'the corners stay sharp (3px)');
ok(/top: calc\(var\(--frame\) \+ 12px\)/.test(rule('.card-corner')) && /right: calc\(var\(--frame\) \+ 16px\)/.test(rule('.card-corner.right')),
   'the corner marks move in with the frame, clear of its lines');
ok(/\.card \{ --frame: 6px; \}/.test(block), 'a phone\'s card has a narrower frame, its corners where they were');

const deck = block.slice(block.indexOf('@supports (anchor-name'));
ok(deck.length > 20, 'the deck beneath needs anchor positioning; without it the card shows alone');
ok(/#game-area > \.card:not\(\.card-ghost\) \{ anchor-name: --mazzo-card; \}/.test(deck), 'the round\'s card (or the one peeked at) is the anchor; the dealt-away ghost never is');
ok(/#game-area::before, \.container\[data-view="game"\] #game-area::after \{[^}]*z-index: -1;[^}]*top: anchor\(--mazzo-card top\); bottom: anchor\(--mazzo-card bottom\); left: anchor\(--mazzo-card left\); right: anchor\(--mazzo-card right\)/.test(deck),
   'two cards beneath it, the game area\'s ::before and ::after, pinned to the card and behind it');
ok(/::before \{ background: #ece1ca; transform: translate\(12px, 12px\) rotate\(1\.4deg\)/.test(deck) && /::after \{ background: #f3ead7; transform: translate\(5px, 6px\) rotate\(-1deg\)/.test(deck),
   'each lies a little askew, the lower one further out');
ok(/@media \(max-width: 600px\) \{\s*\.container\[data-view="game"\] #game-area::before \{ transform: translate\(6px, 7px\)/.test(deck), 'on a phone they sit closer, with no sideways scroll');

// In a round: the card is the game area's own child (the anchor's selector), with its number once, top right
const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
ev(`showSetup(); applySubject('nouns'); clearHand(); selectedNouns = new Set(['finestra']); updateReadout();`);
d.getElementById('start-btn').click();
const card = d.querySelector('#game-area > .card');
ok(card && card.querySelector('.card-corner.right #cardnum'), 'the round\'s card sits straight in the game area, its № in the top-right corner');
ok((card.textContent.match(/№/g) || []).length === 1 && card.querySelectorAll('.card-corner.right').length === 1, 'one number on the card: no second index at the foot');

done();
