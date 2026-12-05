// The heading stays, the hand docks at the foot (Dec 2026, D1 of the canvas "Il Mazzo — the hand, apart from the
// heading"): in the setup view the paper band (masthead and Il mio italiano) sticks to the top, and your hand is a
// dock fixed to the window's foot; the map's panel and the side column keep clear of both. On a narrow screen the
// direction folds into one chip that opens the three, and Start says just Start (the count in .start-n).
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const d = B.d, w = B.w, ev = B.ev, c = d.getElementById('container');
const pos = id => w.getComputedStyle(d.getElementById(id)).position;

// ---- Where things are ----
ok(pos('setup-top') === 'sticky' && pos('table') === 'fixed' && d.getElementById('setup-top').contains(d.getElementById('table')),
   'the setup view: the heading band sticks to the top; the hand (still inside it) is fixed to the foot');
const order = [...d.querySelectorAll('.setup-top-inner > *')].map(e => e.className.split(' ')[0]);
ok(order.join() === 'masthead,it-strip,table', `the band's order is unchanged (${order.join(' → ')})`);
ok(ev('bandCover()') === 0 && ev('dockCover()') === 0, 'no layout here: nothing is covered, so nothing else moves (jsdom has no sizes)');

// ---- Start: the count in its own span ----
ev("clearHand(); updateReadout();");
const start = d.getElementById('start-btn');
ok(start.disabled && start.textContent === 'Add some nouns to start' && !start.querySelector('.start-n'), 'an empty hand: Start asks for nouns');
ev("topicsIn(['tempo']); updateReadout();");
const n = ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length");
ok(start.textContent === `▶ Start · ${n} cards` && start.querySelector('.start-n').textContent === ` · ${n} cards`,
   'a hand: ▶ Start · N cards, the count in .start-n (hidden on a narrow dock)');
ok(d.querySelector('#table .hand-cards #card-count') && d.querySelector('#table .hand-unit').textContent === `nouns · ${n} cards`,
   'the count line reads as before; the cards part has a span of its own');
ok(/Tap ＋ Add on a topic above/.test(ev("(() => { clearHand(); updateReadout(); return document.getElementById('hand-fan').textContent; })()")),
   'an empty hand points up at the map: Tap ＋ Add on a topic above');
ev("topicsIn(['tempo']); updateReadout();");

// ---- The direction as one chip ----
const chip = d.getElementById('dir-chip'), group = d.getElementById('direction-toggle');
const opt = k => group.querySelector(`[data-direction="${k}"]`);
ok(chip && chip.textContent === 'EN → IT' && chip.getAttribute('aria-expanded') === 'false' && chip.getAttribute('aria-controls') === 'direction-toggle',
   'the chip names the active direction, closed');
chip.click();
ok(group.classList.contains('dir-open') && chip.getAttribute('aria-expanded') === 'true' && d.activeElement === opt('en-it'), 'a tap opens the three, the active one focused');
opt('it-en').click();
ok(!group.classList.contains('dir-open') && chip.getAttribute('aria-expanded') === 'false' && chip.textContent === 'IT → EN' && ev('direction') === 'it-en' && d.activeElement === chip,
   'choosing one: it applies, the three close, the chip says it and has the focus back');
chip.click();
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!group.classList.contains('dir-open') && d.activeElement === chip && ev('direction') === 'it-en', 'Escape closes them, nothing changed');
chip.click();
d.querySelector('.masthead').click();
ok(!group.classList.contains('dir-open'), 'a click elsewhere closes them');
chip.click();
opt('spasso').click();
ok(chip.textContent === '🎧 A spasso' && start.textContent.startsWith('🎧 A spasso') && start.querySelector('.start-n') && ev('direction') === 'it-en',
   'A spasso: the chip says so, Start plays the hand out and about; the direction underneath stays');
opt('en-it').click();
ok(chip.textContent === 'EN → IT' && !ev('spassoOn()') && ev('direction') === 'en-it', 'and back, straight from the three (a wide screen shows them all)');

// ---- The map's panel keeps clear of the heading and the dock ----
const st = (...a) => ev(`mapStickTop(${a.join(', ')})`);
ok(st('Infinity', 0, 300, 800, 160, 121) === 160 && st(160, 400, 300, 800, 160, 121) === 160,
   'a short panel sits 12px under the heading, and stays');
ok(st(160, 300, 1000, 800, 160, 121) === -140 && st(-140, 5000, 1000, 800, 160, 121) === -321 && st(-321, -5000, 1000, 800, 160, 121) === 160,
   'a tall one moves with the page until its foot is 12px above the dock, holds, and comes back under the heading');

// ---- Only in the setup view ----
start.click();
ok(c.dataset.view === 'game' && w.getComputedStyle(d.getElementById('setup-top')).display === 'none', 'in a round the band and the dock are gone');
d.getElementById('change-btn').click();
ok(c.dataset.view === 'setup' && pos('table') === 'fixed' && d.getElementById('dir-chip').textContent === 'EN → IT', 'back at the setup, the dock again');
ok(B.errors.length === 0, 'no errors');
done();
