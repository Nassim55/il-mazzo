// The card as a playing card (Dec 13 2026, Nassim chose C1 of the canvas "Il Mazzo — the card as real card",
// 14ZAmZsBw7Vzd9vCpbbsLA): sharp corners, a plain face, the next two cards of the deck lying askew beneath it, and the
// card's number staying where it was, top right, with no second index at the foot. The same day Nassim dropped C1's
// linen (its lines read as little squares) and both lines of its printed frame, and the deck got room under the card
// so it stays clear of the answer row.
const fs = require('fs'), path = require('path');
const { boot, ok, done } = require('./harness');

const css = fs.readFileSync(path.join(__dirname, '..', 'app.css'), 'utf8');
const block = css.slice(css.indexOf('/* ===== The card as a playing card'));
const rule = sel => { const i = block.indexOf(sel + ' {'); return i < 0 ? '' : block.slice(i, block.indexOf('}', i) + 1); };

ok(block.length > 0 && block.indexOf('/* =====', 10) < 0, 'the playing card is the last layer of the stylesheet, so it wins over the card\'s older rules');
ok(/background-color: #fcf8ef/.test(rule('.card')) && !/gradient/.test(block), 'the face is plain: no linen, no little squares');
ok(/\.card::after \{ content: none; \}/.test(block) && !/outline/.test(block), 'no printed frame: neither of C1\'s lines, nor the old faint one');
ok(/border-radius: 3px/.test(css.slice(css.indexOf('  .card {'), css.indexOf('}', css.indexOf('  .card {')))), 'the corners stay sharp (3px)');
ok(!/\.card-corner|\.card-stamp|\.prompt \{/.test(block), 'the corner marks, the back\'s question and its stamp stay where they were');

const deck = block.slice(block.indexOf('@supports (anchor-name'));
ok(deck.length > 20, 'the deck beneath needs anchor positioning; without it the card shows alone');
ok(/#game-area > \.card:not\(\.card-ghost\) \{ anchor-name: --mazzo-card; \}/.test(deck), 'the round\'s card (or the one peeked at) is the anchor; the dealt-away ghost never is');
ok(/#game-area::before, \.container\[data-view="game"\] #game-area::after \{[^}]*z-index: -1;[^}]*top: anchor\(--mazzo-card top\); bottom: anchor\(--mazzo-card bottom\); left: anchor\(--mazzo-card left\); right: anchor\(--mazzo-card right\)/.test(deck),
   'two cards beneath it, the game area\'s ::before and ::after, pinned to the card and behind it');
ok(/::before \{ background: #ece1ca; transform: translate\(12px, 7px\) rotate\(1\.2deg\)/.test(deck) && /::after \{ background: #f3ead7; transform: translate\(5px, 4px\) rotate\(-0\.9deg\)/.test(deck),
   'each lies a little askew, the lower one further out');
ok(/@media \(max-width: 600px\), \(orientation: landscape\) and \(max-height: 500px\) \{\s*\.container\[data-view="game"\] #game-area::before \{ transform: translate\(6px, 5px\)/.test(deck),
   'on a phone, upright or on its side, they sit closer, with no sideways scroll');
ok(/#game-area > \.card \{ margin-bottom: 34px; \}/.test(deck) && /@media \(max-width: 600px\) \{\s*\.container\[data-view="game"\] #game-area > \.card \{ margin-bottom: 22px; \}/.test(deck),
   'the card keeps room under it (34px, 22px on a phone), so the deck never touches the answer row');

// In a round: the card is the game area's own child (the anchor's selector), with its number once, top right
const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
ev(`showSetup(); applySubject('nouns'); clearHand(); selectedNouns = new Set(['finestra']); updateReadout();`);
d.getElementById('start-btn').click();
const card = d.querySelector('#game-area > .card');
ok(card && card.querySelector('.card-corner.right #cardnum'), 'the round\'s card sits straight in the game area, its № in the top-right corner');
ok((card.textContent.match(/№/g) || []).length === 1 && card.querySelectorAll('.card-corner.right').length === 1, 'one number on the card: no second index at the foot');

done();
