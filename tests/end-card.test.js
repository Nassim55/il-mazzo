// The end card, its buttons at its foot (Dec 31 2026, H of the canvas "Il Mazzo — the end of a round, what comes next",
// 5QuZQMiDhEjXQJpMRHMpsf): the missed words straight under the result, then the topics; Quick round, Make my deck, the deck
// size and Play again, as they were, stay at the card's foot while the rest scrolls, blurred above them with an arrow while
// there's more below. (What each button does: practise-missed, quick-round and next-round; the topics: round-topics.)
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
ok(/^badge h2 pct missed complete-rule round-topics complete-foot$/.test(order(scroller())), `in order: the result, the missed words straight under it, a rule, the topics, the foot (${order(scroller())})`);
ok(order(foot()) === 'complete-below missed-actions complete-rule complete-actions', `the foot: the missed words' two buttons, a rule, the deck size and Play again (${order(foot())})`);
ok([...foot().querySelectorAll('button')].map(b => b.id || b.className).join() === 'complete-more,missed-quick,practise-missed,play-again' && !!foot().querySelector('#game-trim-input'), 'every button that was on the card, and the slider, is in it');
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
ok(!d.querySelector('.missed') && order(foot()) === 'complete-below complete-actions' && order(scroller()) === 'badge h2 pct complete-rule round-topics complete-foot', 'nothing missed: only the deck size and Play again in the foot');
d.getElementById('play-again').click();
play(['casa']);
d.getElementById('missed-quick').click();
play([]);
ok(d.querySelectorAll('.missed-item.fixed').length === 1 && order(foot()) === 'complete-below complete-actions', 'the one missed put right in a quick round: ticked, its buttons gone');
ok(d.getElementById('current').textContent === '6' && d.getElementById('total').textContent === '6' && d.getElementById('score').textContent === '5', `the header: the round's own count again, not the quick round's (${d.getElementById('current').textContent}/6)`);

// ---- A review's end keeps its message and both its sliders ----
d.getElementById('play-again').click();
play(['casa', 'libro']);
d.getElementById('practise-missed').click();
play([]);
ok(d.querySelector('.badge').textContent === 'END OF REVIEW' && order(scroller()).startsWith('badge h2 pct msg') && !!foot().querySelector('#game-trim-focus') && !!foot().querySelector('#game-trim-rest'), 'the end of a review: its message under the result, Missed and The rest in the foot');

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

// ---- The styles: pinned where there's room, the page's own scroll where there isn't ----
const block = css.slice(css.indexOf("/* ===== The end card's foot"), css.indexOf('/* I temi del giro (Dec 2026'));
ok(block.length > 500 && /@media \(min-width: 601px\) and \(min-height: 640px\), \(max-width: 600px\) and \(min-height: 620px\) \{[\s\S]*\.complete-foot \{ position: sticky; bottom: 0;/.test(block)
   && (block.match(/position: sticky/g) || []).length === 1, 'the foot is pinned only in a window with room for it');
ok((block.match(/[^-]backdrop-filter: blur\(/g) || []).length === 3 && (block.match(/-webkit-backdrop-filter: blur\(/g) || []).length === 3 && (block.match(/-webkit-mask-image/g) || []).length === 3, 'three blurs, growing towards the buttons, with the names Safari knows');
ok(/\.complete-below \{ display: none; \}/.test(block) && /prefers-reduced-motion: reduce\) \{ \.complete-below > i, \.complete-more \{ transition: none; \} \}/.test(block), 'none of it otherwise, and no fading for less motion');
ok(/@media \(max-width: 600px\) \{[\s\S]*?\.complete-close \{ display: none; \}\s*\.container\[data-view="complete"\] \.exit-btn \{ display: inline-flex;/.test(block), "a phone has one ×, the header's, where the round had it");
ok(['> header .title-short', '> header .stats', '.stat-label', '#score::before'].every(s => css.includes(`.container:is([data-view="game"], [data-view="complete"]) ${s}`)), "and the round's slim header stays for its end");

ok(errors.length === 0, `no errors ${errors.join('; ')}`);
done();
