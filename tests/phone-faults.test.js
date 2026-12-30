// What was broken on a phone (Dec 24 2026, the page "Broken now" of the canvas "Il Mazzo — the phone, redesigned"): Start wiped
// the round you'd left, a double tap skipped the answer, a tap went through an open menu, a pinned chart lay over the round,
// a section opened part-scrolled, a story moved your place on by itself, a verb answered by its forms stayed pale, and what
// you wrote in a story ran out of sight. (A spasso's messages: passive. Back with a chart open: routing.)
const { boot, ok, done } = require('./harness');

const carry = w => { delete w.MAZZO_CARRY_ON; };   // the page's own default: Start carries on
const start = B => B.d.getElementById('start-btn');
const label = B => start(B).textContent;
const answer = (B, right = true) => { B.d.getElementById('answer').value = right ? B.ev('deck[index].italian') : 'boh'; B.d.getElementById('submit').click(); B.d.getElementById('submit').click(); };
const card = B => Number(B.d.getElementById('current').textContent);
const NOUNS = ['giorno', 'casa', 'tempo', 'anno', 'parte', 'mondo'];
const hold = (B, keys = NOUNS) => B.ev(`showSetup(); selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`);

// ---- Start carries on the round you left ----
let B = boot({ 'flipcards-subject': 'nouns' }, carry);
hold(B);
ok(label(B) === '▶ Start · 6 cards', 'a hand not begun: Start');
start(B).click();
answer(B); answer(B);
const order = B.ev('deck.map(c => c.key).join()');
B.d.getElementById('change-btn').click();
ok(label(B) === '▶ Carry on · 3 of 6', `left at card 3: Start says so (${label(B)})`);
B = boot(Object.fromEntries(Object.keys(B.w.localStorage).map(k => [k, B.w.localStorage.getItem(k)])), carry);
ok(label(B) === '▶ Carry on · 3 of 6', 'and still does next time the app is opened');
start(B).click();
ok(card(B) === 3 && B.ev('deck.map(c => c.key).join()') === order && B.ev('score') === 2, 'it goes back to card 3: the same order, the score kept');
B.d.getElementById('reshuffle-btn').click();
ok(card(B) === 1 && B.ev('score') === 0 && B.ev('deck.length') === 6, 'Mescola, on the card, begins it again');
answer(B);
hold(B, [...NOUNS, 'pane']);
ok(label(B) === '▶ Start · 7 cards', 'a word added since: a new round');
hold(B, [...NOUNS.slice(1), 'pane']);
ok(label(B) === '▶ Start · 6 cards', 'one word for another, the count the same: a new round');
hold(B);
ok(/Carry on/.test(label(B)), 'the same six again: carry on');
B.ev("handDirection('listen'); updateReadout()");
ok(/^▶ Start/.test(label(B)), 'the other way round: a new round');
B.ev("handDirection('en-it'); updateReadout()");
start(B).click();
while (B.ev('container.dataset.view') === 'game') answer(B);
B.ev('showSetup()');
ok(/^▶ Start/.test(label(B)), 'played to its end: Start again');
// across sections
B.ev("subjectState.adjectives.selected = new Set(['bello', 'grande']); updateReadout()");
const all = B.ev('handTotals().cards');
start(B).click();
answer(B);
B.d.getElementById('change-btn').click();
ok(label(B) === `▶ Carry on · 2 of ${all}`, `a hand of two sections too (${label(B)})`);
start(B).click();
ok(card(B) === 2 && B.ev('reviewMode') && B.d.getElementById('app-title').textContent === 'La mia mano', 'and it is that round');
B.d.getElementById('change-btn').click();
ok(B.ev('subject') === 'nouns' && B.errors.length === 0, 'out again: the section it was opened from');

// ---- Verbs: the same words with another choice of persons are other cards ----
B = boot({ 'flipcards-subject': 'presente' }, carry);
hold(B, ['parlare', 'amare']);
start(B).click();
answer(B); answer(B);
B.d.getElementById('change-btn').click();
ok(/Carry on · 3 of 12/.test(label(B)), `two verbs, every person (${label(B)})`);
B.ev("saveVerbPersons('presente', ['io', 'tu', 'lui']); updateReadout()");
ok(!/Carry on/.test(label(B)), 'three persons turned off since: a new round');

// ---- The → key: a double tap checks the answer, and that's all ----
B = boot({ 'flipcards-subject': 'nouns' });
hold(B); start(B).click();
B.ev('setOwnKeyboard(true)');
const key = k => B.d.querySelector(`#mz-kb .mz-row:not(.mz-digits) [data-k="${k}"]`);
const tap = k => ['pointerdown', 'pointerup'].forEach(t => key(k).dispatchEvent(new B.w.Event(t, { bubbles: true, cancelable: true })));
B.d.getElementById('answer').value = B.ev('deck[0].italian');
const real = B.w.Date.now, at = real();
B.w.Date.now = () => at;   // the two at one moment: on a busy machine the first took longer than the 300 ms that make it a double tap
tap('go'); tap('go');
B.w.Date.now = real;
ok(B.ev('answered') && B.ev('index') === 0 && B.ev('score') === 1, 'a double tap: checked, the back of the card still there to read');
B.ev('kbGoAt -= 400');
tap('go');
ok(B.ev('index') === 1, 'a tap after it: the next card');
tap('q'); tap('go');
ok(B.ev('answered'), 'a letter typed between: not a double tap, however quick');

// ---- A pinned chart ----
B.ev("chartPinned = true; showSetup(); applySubject('prepositions'); showSetup(); clearHand(); selectedNouns = new Set(['vado-a-roma', 'parlo-del-libro']); updateReadout()");
start(B).click();
const chart = () => B.d.getElementById('chart-overlay');
ok(!chart() || chart().hidden, 'a chart pinned on a wider screen: not over a round on a phone');
B.d.getElementById('chart-btn').click();
ok(!chart().hidden && !chart().classList.contains('pinned') && B.d.getElementById('chart-pin').hidden && !B.d.body.classList.contains('chart-docked'), 'the chart opens over the round, with no Pin');
B.d.getElementById('chart-close').click();
ok(chart().hidden && B.ev('chartPinned') === true, 'closed: gone, and the computer’s pin left as it was');
B.ev('chartPinned = false; showSetup()');

// ---- A tap beside an open menu ----
const press = (el, x, y) => el.dispatchEvent(new B.w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
const boxed = el => { el.getBoundingClientRect = () => ({ left: 16, right: 374, top: 120, bottom: 420, width: 358, height: 300 }); return el; };
const menu = boxed(B.d.getElementById('settings'));
B.d.getElementById('gear').click();
press(menu, 200, 130);
ok(!menu.hidden, 'Settings: a tap on its own paper leaves it open');
press(menu, 200, 600);
ok(menu.hidden, 'a tap beside it closes it');
B.d.getElementById('section-pill').click();
const bar = boxed(B.d.getElementById('section-bar'));
press(bar, 200, 600);
ok(bar.hidden, 'the sections’ menu too');
const css = [...B.d.styleSheets].flatMap(sh => [...sh.cssRules]);
const under = q => css.filter(r => r.media && r.media.mediaText.replace(/\s+/g, ' ') === q).flatMap(r => [...r.cssRules]);
const clear = under('(max-width: 600px)').find(r => /\.settings:not\(\[hidden\]\)::before/.test(r.selectorText || ''));
ok(clear && ['.section-bar:not([hidden])', '.head-more[open]', '#direction-toggle.dir-open', '.spasso-pop:not([hidden])'].every(s => clear.selectorText.includes(s)) && clear.style.position === 'fixed',
   'each lays a clear sheet over the page behind it, so nothing there takes the tap');

// ---- Another section opens at its top ----
const went = [];
B.w.scrollTo = (x, y) => went.push([x, y]);
B.d.getElementById('section-pill').click();
B.d.querySelector('#subject-toggle [data-subject="adjectives"]').click();
ok(B.ev('subject') === 'adjectives' && went.some(([x, y]) => x === 0 && y === 0), 'a section chosen from the menu: from the top');

// ---- A story keeps your place ----
B = boot({ 'flipcards-subject': 'racconti' });
const { w } = B, P = w.HTMLElement.prototype, BAR = 54, LINE = 34, GAP = 21;
let y = 0;
Object.defineProperty(w, 'scrollY', { configurable: true, get: () => y });
w.scrollTo = (a, b) => { y = Math.max(0, typeof a === 'object' ? a.top : b); };
Object.defineProperty(P, 'offsetHeight', { configurable: true, get() { return this.classList.contains('rc-bar') ? BAR : 0; } });
P.getBoundingClientRect = function () {   // every paragraph one line long, the first 300px down
  if (!this.classList.contains('rc-para')) return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
  const top = 300 + [...this.parentNode.querySelectorAll('.rc-para')].indexOf(this) * (LINE + GAP) - y;
  return { top, bottom: top + LINE, left: 0, right: 390, width: 390, height: LINE };
};
Object.defineProperty(w.document.documentElement, 'scrollHeight', { configurable: true, value: 99999 });
const place = () => (JSON.parse(w.localStorage.getItem('mazzo-racconti-read-v1') || '{}').lista || {}).p;
const paras = B.ev("RACCONTI.find(s => s.id === 'lista').paragraphs.map((t, i) => t === '---' ? -1 : i).filter(i => i >= 0)");
B.ev("openRacconto('lista', 0)");
w.scrollTo(0, 300 + 3 * (LINE + GAP) - BAR - 5);
B.ev('raccontoTrack()');
const kept = place();
ok(kept === paras[3], `scrolled to the fourth paragraph: that's your place (${kept})`);
for (let k = 0; k < 4; k++) { B.ev(`openRacconto('lista', raccontoPlace('lista'))`); B.ev('raccontoTrack()'); }
ok(place() === kept, 'opened four times more, with nothing read: still there, short as its paragraphs are');
ok(B.d.querySelector(`.rc-para[data-p="${kept}"]`).getBoundingClientRect().top === BAR + 12, 'and it opens just under the bar, its first line showing');

// ---- Writing it: the end of what you type in view, with a cursor ----
B.ev("setOwnKeyboard(true); raccontoSetMode('en')");
B.d.querySelector('.rc-para[data-p]').querySelector('[data-rcw-p]').click();
for (const ch of 'La lista <b') B.ev(`kbType(${JSON.stringify(ch)})`);
const mirror = B.d.getElementById('rcw-mirror');
ok(mirror && mirror.textContent === 'La lista <b' && !mirror.querySelector('b') && mirror.lastElementChild.classList.contains('kb-caret'), `what you write, a cursor after it (${mirror && mirror.textContent})`);
Object.defineProperty(mirror, 'scrollHeight', { configurable: true, value: 240 });
B.ev("kbType('del')");
ok(mirror.textContent === 'La lista <' && mirror.scrollTop === 240 && B.d.getElementById('rcw-input').value === 'La lista <', 'past its three lines the box follows the end');

// ---- A verb is as fresh as its forms ----
B = boot({ 'flipcards-subject': 'presente' }, x => { delete x.MAZZO_VERB_MODE; });
B.ev(`{
  const t = today(), st = {}, srs = {}, known = { b: 5, d: t + 9, l: t - 30, rl: t - 30, rd: 4, h: '1111111111' };
  for (const k of ['parlare', 'amare']) { st[k] = { seen: 10, wrong: 0 }; srs[k] = { ...known }; }
  writeStats('verbs', 'en-it', st); saveSrs('verbs', 'en-it', srs);
  saveSrs('forme', 'en-it', { 'parlare|noi': { b: 2, d: t + 2, l: t, rl: t, rd: 1, h: '1' }, 'amare|tu': { b: 1, d: t + 1, l: t, h: '0' } });
}`);
const cells = B.ev("(() => { const sc = mapScope(), out = {}; for (const t of SUBJECTS.presente.themes) for (const c of scopeTopic(sc, t).cells) if (['parlare', 'amare'].includes(c.key)) out[c.key] = [c.known, c.age, c.fade]; return JSON.stringify(out); })()");
const got = JSON.parse(cells);
ok(got.parlare[0] && got.parlare[1] === 0 && got.parlare[2] === 0, 'a known verb whose noi was right today (Conjugations asks a form): fresh again');
ok(got.amare[0] && got.amare[1] === 30 && got.amare[2] === 1, 'one whose form was missed: still faint');

// ---- The association box, and the rules (jsdom applies no media queries: read them) ----
B = boot({ 'flipcards-subject': 'nouns' });
hold(B); start(B).click();
B.d.getElementById('answer').value = B.ev('deck[0].italian');
B.d.getElementById('submit').click();
B.d.getElementById('assoc-edit').click();
const box = B.d.getElementById('assoc-input');
ok(B.d.activeElement === box && box.getAttribute('enterkeyhint') === 'done', 'the association box has the focus in the tap that opens it (a phone brings up its keyboard for nothing later)');
const rules = [...B.d.styleSheets].flatMap(sh => [...sh.cssRules]), find = (re, sel) => rules.filter(r => r.media && re.test(r.media.mediaText)).flatMap(r => [...r.cssRules]).filter(r => sel.test(r.selectorText || ''));
const typed = find(/^\(pointer: ?coarse\)$/, /\.assoc-edit-row input/)[0];
ok(typed && typed.style.getPropertyValue('font-size') === '16px' && /\.focus-toolbar input\[type="?search"?\]/.test(typed.selectorText), 'fields to type in are 16px on a touch screen: under that, iOS zooms the page in');
const z = sel => Number((rules.find(r => r.selectorText === sel && r.style.getPropertyValue('z-index'))).style.getPropertyValue('z-index'));
ok(z('.pc-ring-btn') < z('.container[data-view="setup"] #table') && z('.pc-ring-btn') < z('.container[data-view="setup"] .setup-top'), 'Il percorso’s ring stays under the heading’s menus and your hand');
ok(!rules.some(r => /has-ripassa/.test(r.selectorText || '') && /> header \.title-block/.test(r.selectorText)) && find(/^\(min-width: ?601px\)$/, /has-ripassa.*> header \.title-block/).length === 1, 'the wider last column while a topic fades: from 601px only, so a phone’s ⓘ key stays on the screen');
ok(rules.find(r => r.selectorText === '.mz-key svg').style.getPropertyValue('pointer-events') === 'none', 'a tap on a key’s own mark is a tap on the key');
const quiet = find(/^\(max-width: ?600px\)$/, /\.update-banner$/).find(r => r.style.display === 'none');
ok(quiet && ['game', 'racconto', 'passive', 'scena'].every(v => quiet.selectorText.includes(`[data-view="${v}"]`)), 'on a phone the update notice waits while a round, a story, A spasso or a picture is open');
ok(find(/max-height: ?500px\) and \(pointer: ?coarse/, /\.setup-top$/).some(r => r.style.position === 'static'), 'a phone on its side: the heading scrolls with the page');
ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings');
done();
