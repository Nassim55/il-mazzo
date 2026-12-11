// The round's progress as dots (Dec 2026, canvas "Il Mazzo — the progress line as dots"): a dot a card, olive
// right, red missed, the card you're on a ring; a done dot opens that card's back again, read-only; a long round
// shows the stretch that fits, with arrows and the whole round as a rail you click to move along (option C);
// a phone draws every dot in a row you swipe, with the rail under it.
const { boot, ok, done } = require('./harness');
const { w, d, ev, errors, warns, key } = boot();
ok(warns.length === 0 && errors.length === 0, 'loads cleanly');

const dots = () => [...d.querySelectorAll('#round-dots > .rd')];
const states = () => dots().map(e => (e.className.match(/rd-(ok|miss|free|now)/) || [, '-'])[1]).join(' ');
const typeIn = v => { const a = d.getElementById('answer'); a.value = v; a.dispatchEvent(new w.Event('input', { bubbles: true })); };
const submit = () => d.getElementById('submit').click();
const right = () => ev('deck[index].italian').split(/\s*[\/,]\s*/)[0];
const wrongOf = r => { const s = r.replace(/^(il |lo |la |l'|i |gli |le )/, m => (m.startsWith('la') ? 'il ' : 'la ')); return s === r ? `${r}x` : s; };
const answerRight = () => { typeIn(right()); submit(); submit(); };
const answerWrong = () => { const r = right(); typeIn(wrongOf(r)); submit(); typeIn(r); submit(); };
const press = sel => d.querySelector(sel).dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));

// ---- A short round: every card a dot ----
ev("selectedNouns = new Set(['pane', 'casa', 'libro', 'acqua', 'gatto']); updateReadout();");
d.getElementById('start-btn').click();
ok(ev('container.dataset.view') === 'game' && dots().length === 5 && states() === 'now - - - -', `a round of 5: five dots, the first a ring (${states()})`);
ok(!d.getElementById('dots-bar').classList.contains('over'), 'it all fits: no rail, no arrows');

typeIn(right()); submit();
ok(states() === 'ok - - - -' && dots()[0].classList.contains('rd-here'), 'right: the dot turns olive, still ringed while its back shows');
submit();
answerWrong();
ok(states() === 'ok miss now - -', `a miss is red (${states()})`);
const done0 = dots()[0], done1 = dots()[1];
ok(done0.tagName === 'BUTTON' && done1.tagName === 'BUTTON' && /right/.test(done0.getAttribute('aria-label')) && /missed/.test(done1.getAttribute('aria-label')),
   'both done dots are buttons, olive and red alike');
ok(dots()[2].tagName === 'SPAN' && dots()[3].tagName === 'SPAN', 'the card you are on and those to come are not');

// ---- Looking back at a done card ----
press('#round-dots [data-dot="1"]');
const peek = () => d.querySelector('.card.card-peek');
ok(peek() && ev('peekAt') === 1 && d.querySelector('.container').classList.contains('peeking'), "a red dot shows that card's back in the card's place");
ok(d.querySelectorAll('#feedback').length === 1 && !peek().querySelector('[id]'), 'the copy carries no ids: the live card keeps its own');
ok(peek().querySelector('.peek-back') && d.activeElement === peek().querySelector('.peek-back'), 'Torna is there and has the focus');
ok(dots()[1].classList.contains('rd-peek') && dots()[1].getAttribute('aria-pressed') === 'true', 'its dot is ringed and pressed');
const home = dots()[2];
ok(home.tagName === 'BUTTON' && /the one you're on/.test(home.getAttribute('aria-label')), "meanwhile your card's ring is a button home");
press('#round-dots [data-dot="2"]');
ok(!peek() && ev('peekAt') === -1 && d.activeElement === d.getElementById('answer'), 'the ringed dot closes it and puts you back in the answer');

press('#round-dots [data-dot="0"]');
ok(peek() && ev('peekAt') === 0, 'an olive dot opens too');
press('#round-dots [data-dot="1"]');
ok(peek() && ev('peekAt') === 1, 'another dot swaps to that card');
press('#round-dots [data-dot="1"]');
ok(!peek(), 'the same dot again closes it');
press('#round-dots [data-dot="0"]');
press('.card-peek .peek-back');
ok(!peek() && d.activeElement === d.getElementById('answer'), 'Torna closes it');
press('#round-dots [data-dot="0"]');
key(d, 'Escape');
ok(!peek(), 'Esc closes it');
press('#round-dots [data-dot="0"]');
typeIn('l');
ok(!peek() && d.getElementById('answer').value === 'l', 'typing an answer closes it and keeps the letter');
typeIn('');
press('#round-dots [data-dot="0"]');
answerRight();
ok(!peek() && states() === 'ok miss ok now -', `answering moves on and closes it (${states()})`);

// ---- A long round: the stretch that fits, arrows and the rail ----
d.getElementById('change-btn').click();
ev("clearHand(); selectedNouns = new Set(SUBJECTS.nouns.items.slice(0, 90).map(n => n.noun)); updateReadout();");
d.getElementById('start-btn').click();
const n = ev('deck.length');
ok(n > 60, `a long round (${n} cards)`);
const bar = d.getElementById('dots-bar'), prev = d.getElementById('rd-prev'), next = d.getElementById('rd-next');
ok(bar.classList.contains('over') && dots().length < n && ev('dotsFrom') === 0, `it runs past the edge: ${dots().length} dots shown, from the first`);
ok(prev.disabled && !next.disabled, 'at the start: the left arrow is off, the right one on');
for (let k = 0; k < 6; k++) answerRight();
const rail = d.querySelector('#rd-rail .rd-rail-bar').style.backgroundImage;
ok(rail.includes('rgb(128, 130, 70)') && rail.includes('var(--ink)'), 'the rail colours the round: olive for the done, ink for your card');
const from0 = ev('dotsFrom'), fit = dots().length;
next.click();
ok(ev('dotsFrom') > from0 && ev('index') === 6 && !prev.disabled, `the right arrow moves a page on (${from0} → ${ev('dotsFrom')}) and leaves you where you are`);
const box = d.querySelector('#rd-rail .rd-box');
ok(Math.abs(parseFloat(box.style.left) - ev('dotsFrom') / n * 100) < 0.01, `the box follows (${box.style.left})`);
prev.click();
ok(ev('dotsFrom') === 0 && prev.disabled, 'the left arrow goes back');

const railEl = d.getElementById('rd-rail');
railEl.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 14, right: 400, bottom: 14 });
railEl.dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 300 }));
const target = Math.floor(300 / 400 * n);
ok(ev('dotsFrom') <= target && target < ev('dotsFrom') + fit && ev('dotsFrom') > 0 && ev('index') === 6, `a click on the rail moves the dots there (card ${target + 1}: from ${ev('dotsFrom') + 1})`);
railEl.dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true, clientX: 395 }));
ok(ev('dotsFrom') + fit === n && next.disabled, 'dragging along it follows, to the very end');
railEl.dispatchEvent(new w.MouseEvent('pointerup', { bubbles: true, clientX: 395 }));
railEl.dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true, clientX: 10 }));
ok(ev('dotsFrom') + fit === n, 'once let go, moving the mouse does nothing');
answerRight();
ok(ev('dotsFrom') < 7 && ev('dotsFrom') + fit > 7 && dots().some(e => e.classList.contains('rd-now')), 'the next card brings the row back to it');
for (let k = 0; k < 25; k++) answerRight();
const homeFrom = ev('dotsFrom');
ok(homeFrom > 0 && ev('index') === 32, `card 33: the row has moved along with you (from ${homeFrom + 1})`);
railEl.dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true, clientX: 1 }));
railEl.dispatchEvent(new w.MouseEvent('pointerup', { bubbles: true, clientX: 1 }));
ok(ev('dotsFrom') === 0, 'the rail takes you back to the start');
press('#round-dots [data-dot="0"]');
ok(peek() && ev('peekAt') === 0, 'a done dot opens from a browsed stretch');
press('.card-peek .peek-back');
ok(!peek() && ev('dotsFrom') === homeFrom, 'and closing it brings the row back to your card');

// ---- A phone: every dot, in a row you swipe, with the rail under it ----
const P = boot({}, win => { win.matchMedia = q => ({ matches: /max-width: 600px/.test(q), media: q, addEventListener() {}, removeEventListener() {} }); });
P.ev("selectedNouns = new Set(SUBJECTS.nouns.items.slice(0, 90).map(n => n.noun)); updateReadout();");
P.d.getElementById('start-btn').click();
const pn = P.ev('deck.length'), pDots = P.d.getElementById('round-dots'), pBar = P.d.getElementById('dots-bar');
ok(pDots.classList.contains('slide') && pDots.children.length === pn, `a phone draws all ${pn} dots in a sliding row`);
ok(P.w.getComputedStyle(P.d.getElementById('rd-prev')).display === 'none', 'no arrows on a phone');
Object.defineProperty(pDots, 'scrollWidth', { value: pn * 30, configurable: true });
Object.defineProperty(pDots, 'clientWidth', { value: 330, configurable: true });
P.ev('drawDots()');
ok(pBar.classList.contains('over') && P.w.getComputedStyle(P.d.getElementById('rd-rail')).display === 'block', 'a row longer than the screen gets the rail');
pDots.scrollLeft = 600;
P.ev('railBox()');
const pBox = P.d.querySelector('#rd-rail .rd-box');
ok(Math.abs(parseFloat(pBox.style.left) - 600 / (pn * 30) * 100) < 0.01 && Math.abs(parseFloat(pBox.style.width) - 330 / (pn * 30) * 100) < 0.01,
   `the box is the part of the row on screen (${pBox.style.left}, ${pBox.style.width} wide)`);
ok(P.warns.length === 0 && P.errors.length === 0 && warns.length === 0 && errors.length === 0, 'no warnings or errors');
done();
