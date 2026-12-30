// The round's progress as dots (Dec 2026, canvas "Il Mazzo — the progress line as dots"): a dot a card, olive
// right, red missed, the card you're on a ring; a done dot opens that card's back again, read-only; a long round
// shows the stretch that fits, with arrows and the whole round as a rail you click to move along (option C, no box);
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

// ---- Hovering over a done dot: its tag (Dec 21 2026, C of the canvas "Il Mazzo — hovering over the round's dots") ----
const pointer = (el, type, pointerType = 'mouse') => {   // jsdom has no PointerEvent: a plain event with its fields
  const e = new w.Event(type, { bubbles: type !== 'pointerleave', cancelable: true });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  el.dispatchEvent(e);
};
const tip = () => d.getElementById('rd-tip');
const tipShown = () => !!tip() && !tip().hidden;
const tipText = sel => (tip().querySelector(sel) || { textContent: '' }).textContent;
const typed1 = wrongOf(ev('deck[1].italian').split(/\s*[\/,]\s*/)[0]);
pointer(dots()[1], 'pointerover');
ok(tipShown() && /you wrote/i.test(tipText('.rd-tip-head')) && tipText('.rd-tip-typed') === typed1 && tip().querySelector('s.rd-tip-typed'),
   `a red dot's tag: what you typed, struck through (${tipText('.rd-tip-typed')})`);
ok(tipText('.rd-tip-ans') === ev('deck[1].italian') && tipText('.rd-tip-cue') === ev('enWords(deck[1].english).trim()'), 'then the answer, and its English smaller');
pointer(dots()[0], 'pointerover');
ok(tipShown() && !tip().querySelector('.rd-tip-head, .rd-tip-typed') && tipText('.rd-tip-ans') === ev('deck[0].italian'), 'an olive dot: the word and its English, nothing more');
ev('roundLog[0].itEn = true');
pointer(dots()[1], 'pointerover'); pointer(dots()[0], 'pointerover');
ok(tipText('.rd-tip-ans') === ev('enWords(deck[0].english).trim()') && tipText('.rd-tip-cue') === ev('deck[0].italian'), 'a card asked Italian → English: the English is the answer, the Italian the prompt');
ev('roundLog[0].itEn = false; roundLog[0].free = true; drawDots()');
pointer(dots()[1], 'pointerover'); pointer(dots()[0], 'pointerover');
ok(/^new noun$/i.test(tipText('.rd-tip-new')), "a new word's free look says so");
ev('roundLog[0].free = false; drawDots()');
pointer(dots()[2], 'pointerover');
ok(!tipShown(), "your card's ring shows nothing");
pointer(dots()[0], 'pointerover'); pointer(dots()[3], 'pointerover');
ok(!tipShown(), 'nor do the cards to come');
pointer(dots()[0], 'pointerover'); pointer(d.getElementById('round-dots'), 'pointerleave');
ok(!tipShown(), 'leaving the row puts it away');
pointer(dots()[1], 'pointerover', 'touch');
ok(!tipShown(), 'a finger shows nothing (a tap opens the back, as before)');
pointer(dots()[0], 'pointerover'); pointer(dots()[0], 'pointerdown');
ok(!tipShown(), 'a press puts it away: the click opens the whole back');
dots()[1].focus();
ok(tipShown() && /you wrote/i.test(tipText('.rd-tip-head')), "the keyboard's focus on a dot shows it too");
d.getElementById('answer').focus();
ok(!tipShown(), 'and moving on puts it away');
pointer(dots()[1], 'pointerover');
ev('drawDots()');
ok(tipShown() && tipText('.rd-tip-typed') === typed1, 'a redraw keeps it under the same dot');
pointer(d.getElementById('round-dots'), 'pointerleave');

// ---- Looking back at a done card ----
press('#round-dots [data-dot="1"]');
const peek = () => d.querySelector('.card.card-peek');
ok(peek() && ev('peekAt') === 1 && d.querySelector('.container').classList.contains('peeking'), "a red dot shows that card's back in the card's place");
ok(d.querySelectorAll('#feedback').length === 1 && !peek().querySelector('[id]'), 'the copy carries no ids: the live card keeps its own');
ok(!peek().querySelector('.peek-back') && !/Torna/.test(peek().textContent), 'no Torna button: the dots, Esc and typing close it');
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
key(d, 'Escape');
ok(!peek() && d.activeElement === d.getElementById('answer'), 'Esc closes it and puts you back in the answer');

// ---- Looking back there's nothing to type or press (Dec 30 2026, A of the canvas "Il Mazzo — looking back at a card") ----
const vis = sel => w.getComputedStyle(d.querySelector(sel)).visibility;
const under = ['#game-area > .input-row', '#game-area > .answer-extras', '#game-area > .speak-hint', '#skip-top'];
ok(under.every(s => vis(s) !== 'hidden'), 'on your own card, the answer box, its accents, tools and Skip are there');
d.getElementById('answer').focus();
press('#round-dots [data-dot="0"]');
ok(under.every(s => vis(s) === 'hidden'), 'looking back, they are all gone, and keep their room');
ok(d.activeElement !== d.getElementById('answer'), 'the answer box lets go of the keyboard');
typeIn(right());
submit(); d.getElementById('skip-btn').click(); d.getElementById('skip-top').click();
ok(peek() && ev('peekAt') === 0 && ev('index') === 2 && !ev('answered') && states() === 'ok miss now - -', `nothing is checked or skipped under it (${states()})`);
typeIn('');
key(d, 'Enter');
ok(!peek() && ev('index') === 2 && !ev('answered') && d.activeElement === d.getElementById('answer') && under.every(s => vis(s) !== 'hidden'),
   'Enter goes back to your card, checking nothing, and the box is there again');
press('#round-dots [data-dot="0"]');
key(dots()[1], 'Enter');
ok(peek(), "a focused button's Enter is its own");
key(d, 'Escape');
typeIn(right()); submit();
press('#round-dots [data-dot="0"]');
key(d, 'Enter');
ok(!peek() && ev('index') === 2 && ev('answered'), 'from an answered card too: Enter comes back to it, and does not deal the next');
submit();
ok(states() === 'ok miss ok now -', `then the round goes on (${states()})`);

typeIn('<b>x'); submit(); typeIn(right()); submit();
pointer(dots()[3], 'pointerover');
ok(tipText('.rd-tip-typed') === '<b>x' && !tip().querySelector('b'), 'what you typed is shown as text, never as markup');
ev('handleSubmit(true)');
pointer(dots()[4], 'pointerover');
ok(tipShown() && /skipped/i.test(tipText('.rd-tip-head')) && !tip().querySelector('.rd-tip-typed') && tipText('.rd-tip-ans') === ev('deck[4].italian'),
   'a skipped card says skipped, then the answer (its back still showing)');
pointer(d.getElementById('round-dots'), 'pointerleave');

// ---- A long round: the stretch that fits, arrows and the rail ----
press('#round-dots [data-dot="0"]');
d.getElementById('change-btn').click();
const enter = new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
d.body.dispatchEvent(enter);
ok(ev('container.dataset.view') === 'setup' && !enter.defaultPrevented, 'the round left while looking back: Enter on the setup page is its own again');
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
ok(!d.querySelector('#rd-rail .rd-box'), 'the rail has no box for the stretch shown (Nassim dropped it)');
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
key(d, 'Escape');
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

// Looking back on a phone with Il Mazzo's own keys: the earlier card, and nothing under it
P.ev('setOwnKeyboard(true)');
const pc = P.d.getElementById('container'), pShown = sel => { const s = P.w.getComputedStyle(P.d.querySelector(sel)); return s.display !== 'none' && s.visibility !== 'hidden'; };
const pSkip = () => P.w.getComputedStyle(P.d.getElementById('skip-top')).visibility !== 'hidden';   // jsdom reads no @media rules, so not whether it's drawn
const pSubmit = () => P.d.getElementById('submit').click();
const pType = () => { const a = P.d.getElementById('answer'); a.value = P.ev('deck[index].italian').split(/\s*[\/,]\s*/)[0]; a.dispatchEvent(new P.w.Event('input', { bubbles: true })); };
const pDot = i => P.d.querySelector(`#round-dots [data-dot="${i}"]`).dispatchEvent(new P.w.MouseEvent('click', { bubbles: true, cancelable: true }));
pType(); pSubmit(); pSubmit();
ok(P.ev('index') === 1 && pShown('#mz-kb') && pShown('#game-area > .input-row') && pSkip(), 'a phone, your own card: the box, the keys and Skip');
pDot(0);
ok(P.ev('peekAt') === 0 && !pShown('#mz-kb') && !pShown('#game-area > .input-row') && !pShown('#game-area > .answer-extras') && !pSkip(), 'looking back: none of them');
key(P.d, 'b'); P.ev("kbType('c')");
ok(P.ev('peekAt') === 0 && P.d.getElementById('answer').value === '', 'a hardware keyboard types nothing either');
pDot(1);
ok(P.ev('peekAt') === -1 && pShown('#mz-kb') && pShown('#game-area > .input-row') && pSkip(), 'your ringed dot brings them back');
pType(); pSubmit();
ok(pc.classList.contains('back-full') && pShown('#mz-kb') && pShown('#game-area > .answer-extras'), 'answered: the whole back, with Avanti and the tools');
pDot(0);
ok(P.ev('peekAt') === 0 && !pShown('#mz-kb') && !pShown('#game-area > .answer-extras'), 'looking back from there: no Avanti, no tools');
pDot(1);
ok(P.ev('index') === 1 && pc.classList.contains('back-full') && pShown('#mz-kb') && pShown('#game-area > .answer-extras'), 'and back on your card they return');
ok(P.warns.length === 0 && P.errors.length === 0 && warns.length === 0 && errors.length === 0, 'no warnings or errors');
done();
