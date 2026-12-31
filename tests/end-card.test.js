// The end card, its buttons at its foot (Dec 31 2026, H then K of the canvas "Il Mazzo — the end of a round, what comes next",
// 5QuZQMiDhEjXQJpMRHMpsf): the result, then the topics, which scroll; at the card's foot the missed words over their two buttons,
// Quick round and Make my deck, then the deck size and Play again, a faint line over each part. What goes under the foot blurs,
// with an arrow while there's more below. (What each button does: practise-missed, quick-round and next-round; the topics: round-topics.)
const fs = require('fs'), path = require('path');
const { boot, ok, done } = require('./harness');
const css = fs.readFileSync(path.join(__dirname, '..', 'app.css'), 'utf8');
const { w, d, ev, errors, warns } = boot({ 'flipcards-subject': 'nouns' });
ok(warns.length === 0 && errors.length === 0, 'loads cleanly');

const deal = keys => { ev(`if (container.dataset.view !== 'setup') showSetup(); clearHand(); selectedNouns = new Set(${JSON.stringify(keys)}); capValue = ''; updateReadout();`); d.getElementById('start-btn').click(); };
const play = wrong => {   // the whole round, the cards in `wrong` missed and typed again
  for (let g = 0; g < 200 && ev('container.dataset.view') === 'game'; g++) {
    const at = ev('index'), miss = wrong.includes(ev('deck[index].noun')), a = d.getElementById('answer');
    a.value = miss ? 'boh' : ev('deck[index].italian'); d.getElementById('submit').click();
    if (miss) { a.value = ev(`deck[${at}].italian`); d.getElementById('submit').click(); }
    for (let k = 0; k < 4 && ev('index') === at && ev('container.dataset.view') === 'game'; k++) d.getElementById('submit').click();
  }
};
const card = () => d.querySelector('.card.complete'), scroller = () => d.getElementById('complete-scroll'), foot = () => d.getElementById('complete-foot');
const order = el => [...el.children].map(e => e.classList[0] || e.tagName.toLowerCase()).join(' ');

// ---- What's where ----
const WORDS = ['pane', 'casa', 'libro', 'acqua', 'cane', 'sole'];
deal(WORDS);
play(['pane', 'sole']);
ok(ev('container.dataset.view') === 'complete' && order(card()) === 'complete-close complete-scroll', 'the card: its ×, and what scrolls');
ok(/^badge h2 pct complete-rule round-topics complete-foot$/.test(order(scroller())), `in order: the result, a rule, the topics, the foot (${order(scroller())})`);
ok(order(foot()) === 'complete-below complete-rule missed complete-rule complete-actions', `the foot: a faint line, the missed, another, the deck size and Play again (${order(foot())})`);
ok(order(foot().querySelector('.missed')) === 'missed-list missed-actions' && [...foot().querySelectorAll('.missed-item')].map(e => e.textContent).sort().join() === 'il pane,il sole', 'the missed: the words, straight over their two buttons');
ok([...foot().querySelectorAll('button')].filter(b => !b.hidden).map(b => b.id || b.className).join() === 'complete-more,missed-quick,practise-missed,play-again' && !!foot().querySelector('#game-trim-input'), 'every button that was on the card, and the slider, is in it');
ok(d.getElementById('missed-quick').className === 'missed-quick' && d.getElementById('practise-missed').className === 'missed-deck' && d.getElementById('play-again').className === 'submit'
   && d.getElementById('missed-quick').textContent === '↻ Quick round of the 2' && d.getElementById('practise-missed').textContent === '⇄ Make the 2 my deck' && d.getElementById('play-again').textContent === '↻ Play again · 6 cards', 'the same buttons, in the same words');

// ---- The blur and the arrow, while there's more below ----
let top = 0, asked = [];
const size = (inner, all) => { const s = scroller(); top = 0; asked = [];   // jsdom lays nothing out: the sizes a browser would give
  Object.defineProperty(s, 'clientHeight', { configurable: true, get: () => inner });
  Object.defineProperty(s, 'scrollHeight', { configurable: true, get: () => all });
  Object.defineProperty(s, 'scrollTop', { configurable: true, get: () => top, set: v => { top = Math.max(0, Math.min(all - inner, v)); s.dispatchEvent(new w.Event('scroll')); } });
  Object.defineProperty(foot(), 'offsetHeight', { configurable: true, get: () => 158 });
  s.scrollBy = o => { asked.push(o); s.scrollTop = top + o.top; };
  w.dispatchEvent(new w.Event('resize')); };
const more = () => foot().classList.contains('more');
ok(!more(), 'everything in view: no blur, no arrow');
size(603, 1200);
ok(more(), 'more below than the card can show: both');
const arrow = d.getElementById('complete-more');
ok(arrow.getAttribute('aria-label') === 'More below' && arrow.tagName === 'BUTTON' && !!arrow.querySelector('svg[aria-hidden="true"]'), 'the arrow says what it is to a screen reader');
arrow.click();
ok(asked.length === 1 && asked[0].behavior === 'smooth' && top === 603 - 158 - 60 && more(), `it moves on by what shows above the foot, less a little (${top}px)`);
arrow.click();
ok(top === 597 && !more(), 'and at the end the blur and the arrow go');
scroller().scrollTop = 100;
ok(more(), 'back up a little: both again');
w.matchMedia = q => ({ matches: /reduced-motion/.test(q), addEventListener() {}, removeEventListener() {} });
asked = []; arrow.click();
ok(asked[0].behavior === 'auto', 'no gliding for someone who asked for less motion');
delete w.matchMedia;
const pressed = new w.MouseEvent('mousedown', { bubbles: true, cancelable: true });
arrow.dispatchEvent(pressed);
ok(pressed.defaultPrevented, 'a click on it leaves the focus alone, so Enter still plays again');

// ---- It scrolls from anywhere ----
size(603, 1200);
const press = (k, o = {}, el = d.body) => { const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }); el.dispatchEvent(e); return e.defaultPrevented; };
const PAGE = 603 - 158 - 60, seen = [];
for (const [k, o] of [['ArrowDown'], ['ArrowDown'], ['ArrowUp'], ['PageDown'], ['PageUp'], [' '], [' ', { shiftKey: true }], ['End'], ['Home']]) { press(k, o); seen.push(top); }
ok(seen.join() === [60, 120, 60, 60 + PAGE, 60, 60 + PAGE, 60, 597, 0].join(), `the arrows, Page Down and Up, Space, End and Home (${seen.join(', ')})`);
ok(press('ArrowDown', {}, d.getElementById('back-to-setup')) && top === 60, 'with a button focused too');
ok(!press(' ', {}, d.getElementById('missed-quick')) && !press('ArrowDown', {}, d.getElementById('game-trim-input')) && !press('ArrowDown', { metaKey: true }) && top === 60, "but a button's Space, the slider's arrows and a shortcut stay theirs");
const wheel = (el, dy, o = {}) => el.dispatchEvent(new w.WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true, ...o }));
size(603, 1200);
wheel(d.body, 120);
ok(top === 120, 'the wheel beside the card scrolls it');
wheel(scroller(), 120); wheel(d.body, 120, { ctrlKey: true });
ok(top === 120, "on the card the browser does it itself, and a pinch isn't a scroll");
size(900, 900);
ok(!press('PageDown') && !asked.length, 'nothing to scroll (a short window, where the page does): the keys are left to the browser');
press('Enter');
ok(ev('container.dataset.view') === 'game' && ev('deck.length') === 6, 'Enter plays them all again, as before');

// ---- Nothing missed, and all put right ----
play([]);
ok(!d.querySelector('.missed') && order(foot()) === 'complete-below complete-rule complete-actions' && order(scroller()) === 'badge h2 pct complete-rule round-topics complete-foot', 'nothing missed: only the deck size and Play again in the foot, under their line');
d.getElementById('play-again').click();
play(['casa']);
d.getElementById('missed-quick').click();
play([]);
ok(d.querySelectorAll('.missed-item.fixed').length === 1 && order(foot()) === 'complete-below complete-rule missed complete-rule complete-actions' && order(foot().querySelector('.missed')) === 'missed-list', 'the one missed put right in a quick round: ticked, its buttons gone');
ok(d.getElementById('current').textContent === '6' && d.getElementById('total').textContent === '6' && d.getElementById('score').textContent === '5', `the header: the round's own count again, not the quick round's (${d.getElementById('current').textContent}/6)`);

// ---- A review's end keeps its message and both its sliders ----
d.getElementById('play-again').click();
play(['casa', 'libro']);
d.getElementById('practise-missed').click();
play([]);
ok(d.querySelector('.badge').textContent === 'END OF REVIEW' && order(scroller()).startsWith('badge h2 pct msg') && !!foot().querySelector('#game-trim-focus') && !!foot().querySelector('#game-trim-rest'), 'the end of a review: its message under the result, Missed and The rest in the foot');

// ---- A long list: as many rows as there's room for, "+ N more" for the rest ----
// jsdom lays nothing out, so a small stand-in for it: words five to a row (four on a phone), a row 33px, a card that shows `room` px
const LONG = ev('NOUN_ITEMS.slice(40, 70).map(n => n.noun)');
const lay = { perRow: 5, room: 581, topics: 460, pinned: true, rows: 3 };
const shown = () => [...d.querySelectorAll('.missed-item')].filter(e => !e.hidden).length, rest = () => d.getElementById('missed-more');
const listH = () => { const L = d.getElementById('missed-list'); if (!L) return 0; const n = Math.ceil((shown() + (rest().hidden ? 0 : L.classList.contains('open') ? lay.perRow : 1)) / lay.perRow), h = n * 33 - 6, max = parseFloat(L.style.maxHeight); return max ? Math.min(max, h) : h; };
const footH = () => 179 + listH();
const P = w.HTMLElement.prototype, was = ['offsetTop', 'offsetHeight', 'clientHeight', 'getBoundingClientRect'].map(k => [k, Object.getOwnPropertyDescriptor(P, k) || null]), rect = w.Element.prototype.getBoundingClientRect;
const kept = ['clientHeight', 'scrollHeight'].map(k => [k, Object.getOwnPropertyDescriptor(w.Element.prototype, k)]);
const all = () => 185 + lay.topics + footH(), size2 = (k, own, f) => Object.defineProperty(k === 'offsetTop' || k === 'offsetHeight' ? P : w.Element.prototype, k, { configurable: true, get() { return f.call(this) ?? (own ? own.get.call(this) : 0); } });
const row = el => { const seen = [...el.parentNode.children].filter(e => !e.hidden && (e.classList.contains('missed-item') || e === el)); return Math.floor(seen.indexOf(el) / lay.perRow); };
size2('offsetTop', was[0][1], function () { return this.classList.contains('missed-item') || this.id === 'missed-more' ? row(this) * 33 : undefined; });
size2('offsetHeight', was[1][1], function () { return this.id === 'complete-foot' ? footH() : this.id === 'missed-list' ? listH() : this.id === 'complete-scroll' ? Math.min(lay.room, all()) : undefined; });
size2('clientHeight', kept[0][1], function () { return this.id === 'complete-scroll' ? Math.min(lay.room, all()) : undefined; });
size2('scrollHeight', kept[1][1], function () { return this.id === 'complete-scroll' ? all() : undefined; });
w.Element.prototype.getBoundingClientRect = function () { return this.classList.contains('pct') ? { top: 137, bottom: 163, left: 0, right: 0, width: 0, height: 26 } : rect.call(this); };
const styleOf = w.getComputedStyle; w.getComputedStyle = (e, ...a) => e.id === 'complete-foot' ? { position: lay.pinned ? 'sticky' : 'static', getPropertyValue: k => k === '--rows' ? ` ${lay.rows}` : '' } : styleOf.call(w, e, ...a);
const fit = o => { Object.assign(lay, o); ev('fitEndCard()'); return `${shown()}${rest().hidden ? '' : ` ${rest().textContent}`}`; };
const blur = () => d.querySelector('.complete-below').style.height;

d.getElementById('play-again').click();
play([]);
d.getElementById('back-to-setup').click();
deal(LONG);
play(LONG);
ok(d.querySelectorAll('.missed-item').length === 30 && fit({}) === '14 + 16 more' && blur() === '88px', `30 missed on a computer: three rows, the last place the button's (${fit({})}), the blur three fifths of the room over them (${blur()})`);
ok(fit({ room: 450 }) === '4 + 26 more' && blur() === '54px', `a low window: one row, so the result stays in view, and a shorter blur (${fit({ room: 450 })})`);
ok(fit({ room: 1400 }) === '30' && blur() === '104px', 'a window with room for the whole card: every word, no button');
ok(fit({ room: 681, perRow: 4, rows: 2 }) === '7 + 23 more', `on a phone: two rows (${fit({})})`);
rest().focus();
rest().click();
ok(fit({}) === '30 Show fewer' && rest().getAttribute('aria-expanded') === 'true' && d.activeElement === rest(), 'pressed: all of them, and a way back');
const L = d.getElementById('missed-list');
ok(L.classList.contains('scrolls') && (parseFloat(L.style.maxHeight) - 48) % 33 === 0 && footH() <= 681 - 163 - 54 && blur() === '54px', `too many for the card: they scroll in their own place, cut part-way through a row (${L.style.maxHeight}), the result still clear`);
// (the list's own keys: with the focus on "Show fewer", they scroll the words and not the card behind)
Object.defineProperty(L, 'scrollTop', { configurable: true, writable: true, value: 0 });
const inList = (k, o = {}) => { const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }); rest().dispatchEvent(e); return e.defaultPrevented; };
ok(inList('ArrowDown') && inList('ArrowDown') && L.scrollTop === 66 && inList('PageDown') && L.scrollTop === 165 && inList('ArrowUp') && L.scrollTop === 132 && !inList(' ') && L.scrollTop === 132, `the arrows and Page Down scroll the open list a row at a time; Space stays the button's (${L.scrollTop})`);
delete L.scrollTop;
// a low window with the list open: no room for the arrow, so it goes and the blur is only what's left
ok(fit({ room: 432, perRow: 5, rows: 3 }) === '30 Show fewer' && d.getElementById('complete-more').hidden && blur() === `${432 - footH() - 163}px` && footH() < 432 - 163, `a low window, opened: no arrow over the result, the blur what room is left (${blur()})`);
fit({ room: 681, perRow: 4, rows: 2 });
ok(!d.getElementById('complete-more').hidden, 'and with room again the arrow is back');
rest().click();
ok(fit({}) === '7 + 23 more' && !L.style.maxHeight && !L.classList.contains('scrolls') && rest().getAttribute('aria-expanded') === 'false', 'pressed again: two rows, as before');
ok(fit({ pinned: false, room: 5000, rows: 6 }) === '23 + 7 more' && blur() === '', 'where the page scrolls, six rows');
Object.assign(lay, { perRow: 5, room: 581, pinned: true, rows: 3 });
rest().click();
d.getElementById('missed-quick').click();
ev('index = deck.length; render();');
ok(fit({}) === '14 + 16 more', 'the next end card starts folded');
w.getComputedStyle = styleOf; w.Element.prototype.getBoundingClientRect = rect;
[[P, ...was[0]], [P, ...was[1]], [w.Element.prototype, ...kept[0]], [w.Element.prototype, ...kept[1]]].forEach(([o, k, f]) => { if (f) Object.defineProperty(o, k, f); else delete o[k]; });
deal(WORDS);
play(['casa']);

// ---- The ways out ----
d.getElementById('back-to-setup').click();
ok(ev('container.dataset.view') === 'setup', 'the × in the corner leaves');
deal(WORDS);
play(['pane']);
d.getElementById('change-btn').click();
ok(ev('container.dataset.view') === 'setup', "and so does the header's, which a phone shows in its place");
ok(!press('ArrowDown') && !press('End'), "back on the setup page the keys are the page's own");

// ---- The box you typed in lets go before it goes ----
deal(['pane']);
d.getElementById('answer').focus();
let blurs = 0; d.getElementById('answer').addEventListener('blur', () => blurs++);
play([]);
ok(blurs === 1 && ev('container.dataset.view') === 'complete', 'the answer box gives up the focus first (Safari scrolled the page to where it had been)');

// ---- A phone turned on its side and upright again: iOS says so before the page has its new width ----
{
  let narrow = true, wide = 390, look = null, seen = null;
  const T = boot({ 'flipcards-subject': 'nouns' }, w => {
    w.ResizeObserver = class { constructor(f) { this.f = f; } observe(e) { if (e.id === 'container') { seen = e; look = this.f; } } unobserve() {} disconnect() {} };
    const mm = w.matchMedia; w.matchMedia = q => q === '(max-width: 600px)' ? { get matches() { return narrow; }, addEventListener() {}, removeEventListener() {} } : mm ? mm.call(w, q) : { matches: false, addEventListener() {}, removeEventListener() {} };
  });
  const box = T.d.getElementById('container'), slides = () => T.d.querySelector('.round-dots').classList.contains('slide'), frame = () => new Promise(r => T.w.requestAnimationFrame(() => T.w.requestAnimationFrame(r)));
  Object.defineProperty(box, 'clientWidth', { configurable: true, get: () => wide });
  T.ev(`clearHand(); selectedNouns = new Set(${JSON.stringify(WORDS)}); capValue = ''; updateReadout();`); T.d.getElementById('start-btn').click(); T.ev('index = deck.length; render();');
  const turn = async (n, px, late) => { if (!late) narrow = n; T.w.dispatchEvent(new T.w.Event('resize')); narrow = n; wide = px; look([]); await frame(); };
  (async () => {
    ok(seen === box && slides() && T.ev('container.dataset.view') === 'complete', 'the page itself is watched, so what is drawn follows the width it really has');
    ok(T.d.getElementById('complete-foot').classList.contains('still'), 'the card comes up with its blur and arrow already there, not fading in');
    await frame(); await frame();
    ok(!T.d.getElementById('complete-foot').classList.contains('still'), 'and they fade only after that');
    await turn(false, 844);
    ok(!slides(), 'on its side: the wide row of dots');
    await turn(true, 390, true);   // the resize comes while the page is still wide
    ok(slides(), "upright again: the phone's dots, though the resize came too soon");
    ok(T.errors.length === 0, `no errors turning it ${T.errors.join('; ')}`);
    rest_of_it();
  })();
}

function rest_of_it() {
// ---- The styles: pinned where there's room, the page's own scroll where there isn't ----
const block = css.slice(css.indexOf("/* ===== The end card's foot"), css.indexOf('/* I temi del giro (Dec 2026'));
ok(block.length > 500 && /@media \(min-width: 601px\) and \(min-height: 640px\), \(max-width: 600px\) and \(min-height: 620px\) \{[\s\S]*\.complete-foot \{ position: sticky; bottom: 0;/.test(block)
   && (block.match(/position: sticky/g) || []).length === 1, 'the foot is pinned only in a window with room for it');
ok((block.match(/[^-]backdrop-filter: blur\(/g) || []).length === 3 && (block.match(/-webkit-backdrop-filter: blur\(/g) || []).length === 3 && (block.match(/-webkit-mask-image/g) || []).length === 3, 'three blurs, growing towards the buttons, with the names Safari knows');
ok(/@media \(max-width: 600px\) \{[^\n]*\n\s*\.missed-actions \{ flex-direction: column; align-items: center; \}\s*\.missed-quick, \.missed-deck, \.complete-actions button\.submit \{ flex: none; width: 260px; max-width: 100%; \}/.test(css), "on a phone, Quick round and Make my deck are as wide as Play again");
ok(/\.complete-below \{ display: none; \}/.test(block) && /prefers-reduced-motion: reduce\) \{ \.complete-below > i, \.complete-more \{ transition: none; \} \}/.test(block), 'none of it otherwise, and no fading for less motion');
ok(/@media \(max-width: 600px\) \{[\s\S]*?\.complete-close \{ display: none; \}\s*\.container\[data-view="complete"\] \.exit-btn \{ display: inline-flex;/.test(block), "a phone has one ×, the header's, where the round had it");
ok(['> header .title-short', '> header .stats', '.stat-label', '#score::before'].every(s => css.includes(`.container:is([data-view="game"], [data-view="complete"]) ${s}`)), "and the round's slim header stays for its end");

ok(/\.complete-foot \{[^}]*--rows: 6; \}/.test(block) && /position: sticky;[^}]*--rows: 3; \}/.test(block) && /\(max-width: 600px\) and \(min-height: 620px\) \{[^@]*\.complete-foot \{ --rows: 2; \}/.test(block), 'six rows of words where the page scrolls, three on a computer, two on a phone');
ok(/\.missed-list\.scrolls \{ overflow: hidden auto;/.test(css) && /\.missed-list\.scrolls \.missed-more::after \{ inset: 0; \}/.test(css), 'an open list scrolls up and down only');

ok(errors.length === 0, `no errors ${errors.join('; ')}`);
done();
}
