// On a phone (Nov 2026): the round's controls in a band under the header (Dec 2026), Esci beside them; accent keys
// that type at the caret and keep the keyboard up; the card that turns over to show its feedback;
// the answer box's keyboard hints (Go; Italian or English); a buzz on a wrong answer; and the setup's
// hand bar, with Start, once the table has scrolled away.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const d = B.d, ev = B.ev, c = d.getElementById('container');
let buzz = 0;
B.w.navigator.vibrate = () => { buzz++; return true; };
ev("clearHand(); topicsIn(['tempo']); updateReadout();");

// ---- The hand bar, on the setup page ----
const bar = d.getElementById('hand-bar');
ok(bar.innerHTML && /La mia mano · Tempo/.test(bar.textContent) && new RegExp(`${B.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length")} nouns · ${B.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length")} cards`).test(bar.textContent) && bar.querySelector('[data-bar="start"]') && !bar.querySelector('[data-bar="passive"]'),
   'the hand bar: La mia mano · Tempo, all its nouns as cards, one button — Start');
ok(bar.hidden, '…waiting out of sight until the table scrolls away');

// ---- The round: the sliders mark, Esci, and the band ----
bar.querySelector('[data-bar="start"]').click();
ok(c.dataset.view === 'game' && c.dataset.round === '1', 'the bar\'s Start starts the round');
const menuBtn = d.getElementById('round-menu-btn'), controls = d.getElementById('controls'), exit = d.getElementById('change-btn');
ok(menuBtn && exit && exit.getAttribute('aria-label') === 'Esci' && exit.closest('header') && !controls.contains(exit), 'Esci, the way out, sits in the header — not in the band');
ok(!exit.textContent.trim() && exit.querySelector('svg path[d="M6 6l12 12M18 6L6 18"]') && exit.dataset.gloss === 'esci', 'Esci is a × (Dec 18 2026), its name kept for a screen reader and the gloss slip');
// The round's circle (Dec 2026, F3 of the canvas "Il Mazzo — where the round's menu button goes"): the sliders mark sits by the
// section's name, as Le regole's circle does on the setup page; a phone's round shows the short name beside it
const shortName = d.getElementById('app-title-short');
ok(menuBtn.nextElementSibling === exit && menuBtn.parentElement === exit.parentElement && !menuBtn.closest('.head-name') && !menuBtn.closest('.stats'), 'the sliders mark sits beside Esci, at the right (G1, Dec 18 2026)');
ok(shortName && shortName.getAttribute('aria-hidden') === 'true' && shortName.textContent === 'Sostantivi' && d.getElementById('app-title').textContent === 'Sostantivi',
   'the short name is there for a phone, out of a screen reader\'s way (the heading keeps the whole name)');
ok(ev("shortTitle('Avverbi e congiunzioni')") === 'Avverbi' && ev("shortTitle('Ripasso del giorno')") === 'Ripasso' && ev("shortTitle('La mia mano')") === 'La mia mano',
   'short names: Avverbi e congiunzioni → Avverbi, Ripasso del giorno → Ripasso; La mia mano stays whole');
ok(['save-deck-btn', 'game-focus-btn', 'chart-btn'].every(id => controls.contains(d.getElementById(id))) && controls.querySelector('#game-trim') && !controls.querySelector('.direction-toggle, [data-dir]'),
   'the band holds the deck size, Scegli, Salva and the chart — no direction (Dec 19 2026: chosen on the setup page)');
ok(d.getElementById('reshuffle-btn') && !controls.contains(d.getElementById('reshuffle-btn')) && d.getElementById('reshuffle-btn').closest('#game-area > .card'),
   'Mescola is in the card’s corner, not the band (Dec 21 2026)');
// D of the canvas "Il Mazzo — the round menu without the direction": a menu, each action a row with a line on what it does
const rows = [...controls.querySelectorAll('.band-acts > .band-btn:not([hidden])')];
ok(rows.map(b => b.querySelector('.band-name').textContent).join('|') === `Scegli|Salva|${ev('CHART_TITLES[chartKey()]')}`
   && rows.every(b => b.querySelector('.band-line').textContent.length > 10 && !b.hasAttribute('title')),
   `three rows, each its name and a line saying what it does: ${rows.map(b => b.textContent).join(' · ')}`);
ok(!controls.querySelector('#game-spasso-btn, .kbd-hints, .round-menu-head, [data-answer-mode-btn]') && !d.getElementById('round-menu-backdrop'), 'no A spasso, keyboard hints, heading, Scrivi / Gira or the old drawer\'s backdrop');
menuBtn.click();
ok(c.classList.contains('menu-open') && menuBtn.getAttribute('aria-expanded') === 'true', 'the sliders mark opens the band');
d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!c.classList.contains('menu-open') && menuBtn.getAttribute('aria-expanded') === 'false', 'Esc folds it away');
menuBtn.click(); menuBtn.click();
ok(!c.classList.contains('menu-open'), '…and so does the mark again');
// Over the round, not in it (Dec 2026): the band lies over the card, the round under it dims, a tap there closes it
const veil = d.getElementById('round-veil');
ok(veil && veil.parentElement === c && veil.getAttribute('aria-hidden') === 'true', 'the veil sits in the round, out of a screen reader\'s way');
ok(B.w.getComputedStyle(controls).position === 'absolute', 'the band is out of the round\'s flow, so opening it never moves the card');
menuBtn.click();
ok(controls.style.getPropertyValue('--band-top') && veil.style.getPropertyValue('--veil-top'), 'opening it hangs the band from the header, and the veil starts there too');
veil.click();
ok(!c.classList.contains('menu-open') && menuBtn.getAttribute('aria-expanded') === 'false' && d.activeElement === d.getElementById('answer'),
   'a tap on the dimmed round folds it away, straight back to typing');

// ---- Typing: the answer box, accent keys ----
const a = d.getElementById('answer');
ok(a.getAttribute('enterkeyhint') === 'go' && a.lang === 'it' && c.dataset.answerLang === 'it', 'the answer box: the keyboard\'s Enter says Go, and the answer is Italian');
a.focus(); a.value = 'la citt'; a.setSelectionRange(7, 7);
const keyA = d.querySelector('.accent-key[data-ch="à"]');
const down = new B.w.Event('pointerdown', { bubbles: true, cancelable: true });
keyA.dispatchEvent(down);
keyA.click();
ok(a.value === 'la città' && down.defaultPrevented, 'an accent key types at the caret — la città — and keeps the keyboard up');
a.value = 'lacitt'; a.setSelectionRange(2, 2);
d.querySelector('.accent-key[data-ch="\'"]').click();
ok(a.value === "la'citt", 'the apostrophe key types a plain apostrophe, where the caret is');
ev("setDirection('it-en')");
ok(d.getElementById('answer').lang === 'en' && c.dataset.answerLang === 'en', 'IT → EN: the answer is English (and the accent keys step aside)');
ev("setDirection('en-it')");

// ---- A wrong answer: the card turns over; a buzz ----
d.getElementById('answer').value = 'il qualcosa';
d.getElementById('submit').click();
const fb = d.getElementById('feedback');
ok(d.querySelector('.card').contains(fb) && !fb.classList.contains('hidden') && /Not quite/.test(fb.textContent) && /Type it below to go on/.test(fb.textContent), 'a wrong answer: the card holds the correction — type it below to go on');
ok(buzz === 1, 'and the phone buzzes once');

// ---- After the round ----
d.getElementById('change-btn').click();
ok(c.dataset.view === 'setup' && c.dataset.round === undefined && !c.classList.contains('menu-open'), 'back at the setup: no ⋯, no open panel');
ok(B.errors.length === 0, 'no errors along the way');
// ---- The card's back: what you wrote; the right answer's dash set apart; a skip ----
const B2 = boot({ 'flipcards-subject': 'nouns' });
const d2 = B2.d, ev2 = B2.ev;
ev2("clearHand(); topicsIn(['tempo']); updateReadout();");
d2.getElementById('start-btn').click();
d2.getElementById('answer').value = 'il qualcosa';
d2.getElementById('submit').click();
ok(d2.querySelector('#feedback .fb-wrote') && /you wrote il qualcosa/.test(d2.querySelector('#feedback .fb-wrote').textContent) && d2.querySelector('#feedback .fb-wrote s'), 'the card’s back: what you wrote, crossed out');
ev2('index = 1; render();');
d2.getElementById('answer').value = ev2('deck[1].italian');
d2.getElementById('submit').click();
ok(d2.querySelector('#feedback.correct .fb-dash') && /✓ (Corretto|Bravo) — /.test(d2.getElementById('feedback').textContent) && !d2.querySelector('#feedback .fb-wrote'),
   'a right answer: ✓ Corretto — its dash kept in the words, set apart for the card’s back; nothing crossed out');
d2.getElementById('submit').click();
d2.getElementById('skip-btn').click();
ok(d2.querySelector('#feedback.incorrect') && !d2.querySelector('#feedback .fb-wrote') && B2.errors.length === 0, 'a skip: no “you wrote”');
// ---- Moving on: the answered card is swept off the table (a copy, over the real card) ----
const B3 = boot({ 'flipcards-subject': 'nouns' });
const d3 = B3.d, ev3 = B3.ev;
B3.w.Element.prototype.animate = () => ({ finished: new Promise(() => {}) });   // a stand-in that never ends, so the copy stays to be seen
ev3("clearHand(); topicsIn(['tempo']); updateReadout();");
d3.getElementById('start-btn').click();
d3.getElementById('answer').value = ev3('deck[0].italian');
d3.getElementById('submit').click();
ok(!d3.querySelector('.card-ghost'), 'an answered card stays put while you read it');
d3.getElementById('submit').click();
const ghost = d3.querySelector('.card-ghost');
ok(ghost && ghost.getAttribute('aria-hidden') === 'true' && !ghost.querySelector('[id]') && d3.querySelectorAll('#feedback').length === 1 && d3.getElementById('prompt').textContent === ev3('deck[1].english'),
   'the next card: a copy of the answered one is swept off (hidden from screen readers, no doubled ids) over the real card, which already shows the next');
ev3("setDirection('it-en')");
ok(!d3.querySelector('.card-ghost'), 'the same card drawn again (a new direction): nothing swept');
const B4 = boot({ 'flipcards-subject': 'nouns' });
B4.w.Element.prototype.animate = () => ({ finished: new Promise(() => {}) });
B4.w.matchMedia = q => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
B4.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
B4.d.getElementById('start-btn').click();
B4.d.getElementById('answer').value = B4.ev('deck[0].italian');
B4.d.getElementById('submit').click(); B4.d.getElementById('submit').click();
ok(!B4.d.querySelector('.card-ghost') && B4.ev('index') === 1, 'with “reduce motion” on, nothing sweeps — the next card is simply there');
B4.w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
B4.d.getElementById('answer').value = B4.ev('deck[1].italian');
B4.d.getElementById('submit').click(); B4.d.getElementById('submit').click();
ok(B4.d.querySelector('.card-ghost') && B3.errors.length === 0 && B4.errors.length === 0, 'with it off, the sweep is back');
// ---- The keyboard stays up: the answer box keeps its focus through the round ----
const B5 = boot({ 'flipcards-subject': 'nouns' });
const d5 = B5.d, ev5 = B5.ev, box = () => d5.getElementById('answer'), enter = () => d5.dispatchEvent(new B5.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
ev5("clearHand(); topicsIn(['tempo']); updateReadout();");
d5.getElementById('start-btn').click();
ok(d5.activeElement === box(), 'the first card: the answer box is focused');
box().value = ev5('deck[0].italian');
enter();
const typed = new B5.w.Event('beforeinput', { bubbles: true, cancelable: true });
box().dispatchEvent(typed);
ok(box().dataset.locked === '1' && !box().disabled && d5.activeElement === box() && typed.defaultPrevented, 'answered: the box is locked, not disabled — it keeps the focus (a phone its keyboard) and refuses typing');
const tap = new B5.w.Event('pointerdown', { bubbles: true, cancelable: true });
d5.querySelector('#game-area > .card').dispatchEvent(tap);
ok(tap.defaultPrevented, 'a tap on the card leaves the focus in the answer box');
enter();
ok(ev5('index') === 1 && !box().dataset.locked && d5.activeElement === box(), 'Enter: the next card, the box open and still focused');
box().value = 'il qualcosa';
enter();
ok(!box().dataset.locked && d5.activeElement === box() && /Type it below to go on/.test(d5.getElementById('retype-hint').textContent)
   && !d5.querySelector('.card-foot') && d5.querySelector('#game-area > .card > .card-stamp'),
   'wrong: open for retyping, focused; the retype hint is for screen readers only (no footer line, Dec 2026), and the stamp is the card’s own, outside its scrolling note');
d5.getElementById('round-menu-btn').click();
const bandTap = new B5.w.Event('pointerdown', { bubbles: true, cancelable: true });
d5.getElementById('save-deck-btn').dispatchEvent(bandTap);
ok(bandTap.defaultPrevented, 'a tap on the band\'s buttons leaves the answer box focused');
d5.getElementById('round-menu-btn').focus();
d5.getElementById('round-menu-btn').click();
ok(d5.activeElement === box() && B5.errors.length === 0, 'folding the band away: straight back to typing');
// ---- The band: no direction (Dec 19 2026) ----
const B6 = boot({ 'flipcards-subject': 'nouns' });
B6.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
B6.d.getElementById('start-btn').click();
B6.d.getElementById('round-menu-btn').click();
const sheet = B6.d.getElementById('controls');
ok(!sheet.querySelector('[data-dir]') && B6.errors.length === 0, 'the band: no direction at all, not even on a phone');
// ---- A phone's round: Salta up top ----
const B7 = boot({ 'flipcards-subject': 'nouns' });
B7.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
B7.d.getElementById('start-btn').click();
B7.d.getElementById('skip-top').click();
ok(!B7.d.getElementById('feedback').classList.contains('hidden') && /answer is/i.test(B7.d.getElementById('feedback').textContent), 'Salta up top: the card shows its answer, as the old Salta did');
const at = B7.ev('index');
B7.d.getElementById('skip-top').click();
ok(B7.ev('index') === at && B7.errors.length === 0, 'and pressed again while the answer shows, it does nothing (no skipping ahead)');
// ---- Il Mazzo's own keyboard on a phone ----
const B8 = boot({ 'flipcards-subject': 'nouns' });
B8.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
B8.d.getElementById('start-btn').click();
B8.ev('setOwnKeyboard(true)');
const kbAns = () => B8.d.getElementById('answer');
ok(B8.d.querySelector('.container').classList.contains('own-kb') && kbAns().hasAttribute('readonly') && kbAns().getAttribute('inputmode') === 'none',
   "on a phone: the answer box only shows what Il Mazzo's keys type — the phone's own keyboard (and iOS's bar) never opens");
const press = k => B8.d.querySelector(`#mz-kb [data-k="${k}"]`).click();
const word = B8.ev('deck[0].italian');
for (const ch of word) press(ch === ' ' ? 'space' : ch);
ok(kbAns().value === word, `the keys type the whole answer, accents and spaces too (${word})`);
press('del');
ok(kbAns().value === word.slice(0, -1), 'delete takes the last letter off');
press(word.slice(-1));
press('go');
ok(!B8.d.getElementById('feedback').classList.contains('hidden') && B8.ev('score') === 1, 'the check key checks it: right');
press('a');
ok(kbAns().value === word, 'answered: the keys type nothing more until the next card');
press('go');
ok(B8.ev('index') === 1 && kbAns().value === '', 'the check key again: the next card');
B8.ev('setOwnKeyboard(false)');
ok(!kbAns().hasAttribute('readonly') && !B8.d.querySelector('.container').classList.contains('own-kb') && B8.errors.length === 0, 'off a phone: the answer box types as before');
// ---- A tap you can see and feel ----
const B9 = boot({ 'flipcards-subject': 'nouns' });
B9.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
B9.d.getElementById('start-btn').click();
B9.ev('setOwnKeyboard(true)');
const keyE = B9.d.querySelector('#mz-kb [data-k="e"]'), sw = B9.d.querySelector('.haptic-switch input[switch]');
const flipped0 = sw && sw.checked;
const touchAt = Date.now();
keyE.dispatchEvent(new B9.w.Event('pointerdown', { bubbles: true, cancelable: true }));
ok(keyE.classList.contains('down') && sw && sw.checked !== flipped0, 'a key touched: it sinks (and pops its letter up), and the hidden switch flips — an iPhone ticks');
keyE.dispatchEvent(new B9.w.Event('pointerup', { bubbles: true }));
ok(keyE.classList.contains('down'), 'a quick tap still shows: the key stays down a moment after the lift');
ok(B9.d.getElementById('answer').value === 'e', 'and the letter types on the lift (Dec 2026, A2 of "the keys under your thumbs": once was on the click)');
keyE.click();
ok(B9.d.getElementById('answer').value === 'e', "the click that follows the lift types nothing more (kb-touch has the rest)");
const upAt = Date.now();
(function up() {   // held at least 120 ms after the touch (timed from the touch, as the app times it: Dec 2026, from the lift it failed whenever the lift came late), then up — waits for the state, 5 s at most
  if (keyE.classList.contains('down') && Date.now() - upAt < 5000) { setTimeout(up, 20); return; }
  ok(!keyE.classList.contains('down') && Date.now() - touchAt >= 100 && B9.errors.length === 0, '…then comes back up');
  done();
})();
