// The keys under your thumbs (Dec 2026, Nassim chose A2, C and F of the canvas "Il Mazzo — the keys under your thumbs",
// and a cursor so the answer box looks selected). A letter types when the finger lifts, on the key it's on by then; a slide
// moves the press between letters; every point of the keyboard belongs to the nearest key, each catching 4px low; each finger
// counts alone. ⌫ works on the touch and, held, keeps going. The answer box shows what's typed (bigger, the new letter
// flashed) with a blinking cursor; a swipe left along it clears it.
const { boot, ok, done } = require('./harness');

const wait = ms => new Promise(r => setTimeout(r, ms));
const waitFor = async (cond, ms = 4000) => { const t = Date.now(); while (!cond() && Date.now() - t < ms) await wait(15); return cond(); };
const pointer = (B, el, type, x, y, id = 1) => {   // jsdom has no PointerEvent: a plain event with its fields
  const e = new B.w.Event(type, { bubbles: true, cancelable: true });
  for (const [k, v] of Object.entries({ pointerType: 'touch', pointerId: id, button: 0, clientX: x, clientY: y })) Object.defineProperty(e, k, { value: v });
  el.dispatchEvent(e);
  return e;
};
// The keyboard as a 390px phone lays it out (jsdom has no layout): rows 6px apart, letters 34.8 wide with 4px gaps
const ROWS = [[538, 44, 'àèéìòù\'', 8, 50], [588, 58, 'qwertyuiop', 3, 34.8], [652, 58, 'asdfghjkl', 22.4, 34.8], [716, 58, 'zxcvbnm', 27.2, 34.8]];
function layOut(B) {
  const q = k => B.d.querySelector(`#mz-kb .mz-row:not(.mz-digits) [data-k="${k}"]`);
  const box = {};
  const put = (el, x, y, w, h) => { box[el.dataset.k] = { left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y }; el.getBoundingClientRect = () => box[el.dataset.k]; };
  for (const [y, h, keys, x0, w] of ROWS) [...keys].forEach((k, i) => put(q(k), x0 + i * (w + 4), y, w, h));
  put(q('del'), 27.2 + 7 * 38.8, 716, 64, 58);
  put(q('space'), 5, 780, 256, 54);
  put(q('go'), 265, 780, 120, 54);
  B.d.getElementById('mz-kb').getBoundingClientRect = () => ({ left: 0, top: 529, right: 390, bottom: 844, width: 390, height: 315 });
  return box;
}
const boots = [];
const phone = () => {
  const B = boot({ 'flipcards-subject': 'nouns' });
  boots.push(B);
  B.w.Element.prototype.animate = () => ({ finished: new Promise(() => {}) });
  B.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
  B.d.getElementById('start-btn').click();
  B.ev('setOwnKeyboard(true)');
  return B;
};
const mid = b => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];

(async () => {
  let B = phone();
  const box = layOut(B), kb = B.d.getElementById('mz-kb'), ans = () => B.d.getElementById('answer');
  const key = k => B.d.querySelector(`#mz-kb .mz-row:not(.mz-digits) [data-k="${k}"]`);
  const tap = (x, y, id = 1) => { pointer(B, kb, 'pointerdown', x, y, id); pointer(B, kb, 'pointerup', x, y, id); };

  // ---- A2: on the lift ----
  pointer(B, key('c'), 'pointerdown', ...mid(box.c));
  ok(ans().value === '' && key('c').classList.contains('down'), 'a finger on c: the key sinks (its balloon up), nothing typed yet');
  pointer(B, key('c'), 'pointerup', ...mid(box.c));
  ok(ans().value === 'c', 'lifted: c');
  key('c').click();
  ok(ans().value === 'c', "the click that follows a finger's lift types nothing more");
  pointer(B, key('k'), 'pointerdown', ...mid(box.k));
  pointer(B, key('k'), 'pointermove', mid(box.k)[0] + 20, mid(box.k)[1]);
  ok(!key('k').classList.contains('down') && key('l').classList.contains('down'), 'slid from k onto l: the press (and its balloon) follows the finger');
  pointer(B, key('k'), 'pointerup', mid(box.l)[0], mid(box.l)[1]);
  ok(ans().value === 'cl', 'lifted on l: l, not k');

  // ---- no dead gaps ----
  tap(box.r.right + 3, mid(box.r)[1]);
  ok(ans().value === 'clt', 'a tap in the gap between r and t goes to the nearer, t');
  tap(2, mid(box.a)[1]);
  ok(ans().value === 'clta', "a tap at the screen's edge, left of a: a");
  tap(mid(box.q)[0], box.q.bottom + 3);
  ok(ans().value === 'cltaq', 'a tap halfway between q and a goes to q: each key catches a little low, where a thumb lands');
  tap(mid(box.a)[0], box.a.top + 3);
  ok(ans().value === 'cltaqa', '…and inside a, a');

  // ---- each finger on its own ----
  ans().value = '';
  pointer(B, kb, 'pointerdown', ...mid(box.o), 1);
  pointer(B, kb, 'pointerdown', ...mid(box.r), 2);
  ok(ans().value === 'o' && key('r').classList.contains('down'), 'a second thumb lands before the first lifts: the first types at once');
  pointer(B, kb, 'pointerup', ...mid(box.r), 2);
  pointer(B, kb, 'pointerup', ...mid(box.o), 1);
  ok(ans().value === 'or', '…the second on its lift, and the first nothing more');

  // ---- a slide stays among the letters; slid away, nothing ----
  pointer(B, kb, 'pointerdown', ...mid(box.m));
  pointer(B, kb, 'pointermove', ...mid(box.del));
  ok(!key('del').classList.contains('down') && key('k').classList.contains('down'), 'a slide from m onto ⌫ never reaches it: the nearest letter (k, above it)');
  pointer(B, kb, 'pointerup', ...mid(box.del));
  ok(ans().value === 'ork', 'lifted there: k, nothing deleted');
  pointer(B, kb, 'pointerdown', ...mid(box.e));
  pointer(B, kb, 'pointermove', mid(box.e)[0], 420);
  ok(!key('e').classList.contains('down'), 'slid well off the keyboard: no key pressed');
  pointer(B, kb, 'pointerup', mid(box.e)[0], 420);
  ok(ans().value === 'ork', '…and the lift types nothing');

  // ---- C: what's typed, bigger, the new letter flashed, a cursor ----
  const mirror = B.d.getElementById('kb-mirror');
  ok(mirror && mirror.parentElement.id === 'answer-wrap' && mirror.getAttribute('aria-hidden') === 'true', 'the box shows the typing through #kb-mirror (hidden from screen readers: the input keeps the value)');
  tap(...mid(box.a));
  ok(mirror.textContent === 'orka' && mirror.querySelector('.kb-new') && mirror.querySelector('.kb-new').textContent === 'a' && mirror.querySelector('.kb-caret'),
     'the new letter flashes, a cursor after it');
  ok(B.w.getComputedStyle(mirror.querySelector('.kb-line')).fontSize === '22px', 'at 22px (the box was 17)');
  const css = require("fs").readFileSync(require("path").join(__dirname, "..", "app.css"), "utf8");
  ok(/\.kb-caret \{[^}]*animation: kb-blink [^}]*infinite/.test(css) && /@keyframes kb-blink \{ 50% \{ opacity: 0; \} \}/.test(css), "the cursor blinks (jsdom computes no animations: the rule)");
  tap(...mid(box.del));
  ok(mirror.textContent === 'ork' && !mirror.querySelector('.kb-new'), 'a deletion: no flash');
  ans().value = 'la casa';
  ok(mirror.textContent === 'la casa', 'any write to the box shows (the app setting it, as at a new card)');
  ok(B.w.getComputedStyle(ans()).color === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(B.w.getComputedStyle(ans()).color), "the input's own text is drawn clear");

  // ---- F: a swipe along the box clears it; a short one doesn't ----
  const wrap = B.d.getElementById('answer-wrap');
  pointer(B, wrap, 'pointerdown', 300, 490); pointer(B, wrap, 'pointerup', 280, 492);
  ok(ans().value === 'la casa', 'a short drag on the box: nothing');
  pointer(B, wrap, 'pointerdown', 300, 490); pointer(B, wrap, 'pointerup', 180, 494);
  ok(ans().value === '' && mirror.textContent === '', 'a swipe to the left along the box clears it');

  // ---- F: ⌫ on the touch, and held ----
  ans().value = 'uno due tre quattro cinque sei sette otto nove dieci';
  pointer(B, kb, 'pointerdown', ...mid(box.del));
  ok(ans().value === 'uno due tre quattro cinque sei sette otto nove diec', '⌫ deletes the moment it is touched');
  ok(await waitFor(() => ans().value.length <= 46), 'held, it keeps going, a letter at a time');
  ok(await waitFor(() => / $/.test(ans().value) && ans().value.length <= 37), '…then a word at a time (otto, after the n left of nove)');
  pointer(B, kb, 'pointerup', ...mid(box.del));
  const left = ans().value;
  await wait(320);
  ok(ans().value === left && left.length > 0 && /(^|\s)$/.test(left), `let go: it stops, at a word (${JSON.stringify(left)})`);

  // ---- the check key, and a locked box ----
  ans().value = B.ev('deck[0].italian');
  tap(...mid(box.go));
  ok(B.ev('score') === 1 && B.d.getElementById('container').classList.contains('back-full'), 'the check key on its lift: checked, right, the whole back');
  ok(B.w.getComputedStyle(mirror.querySelector('.kb-caret')).display === 'none', 'answered: no cursor');
  tap(...mid(box.space));
  ok(B.ev('index') === 0, "the whole back: a tap where spazio was isn't Avanti");
  B.ev('kbGoAt = 0');   // some time later: a second tap at once is a double tap, and does nothing (phone-faults)
  tap(...mid(box.go));
  ok(B.ev('index') === 1 && ans().value === '' && mirror.querySelector('.kb-caret'), 'Avanti on its lift: the next card, the cursor back');

  // ---- a miss: the cursor in terracotta while it's typed again ----
  for (const k of 'qq') tap(...mid(box[k]));
  tap(...mid(box.go));
  ok(B.ev('mustRetype') === true && ans().classList.contains('retype') && B.w.getComputedStyle(mirror.querySelector('.kb-caret')).display !== 'none', 'a miss: the box stays live, a cursor in it to type the word again');

  // ---- no boxes to measure (a key touched, as the older tests do): still the key touched ----
  const C = phone();
  const e = C.d.querySelector('#mz-kb [data-k="e"]');
  e.dispatchEvent(new C.w.Event('pointerdown', { bubbles: true, cancelable: true }));
  e.dispatchEvent(new C.w.Event('pointerup', { bubbles: true }));
  ok(C.d.getElementById('answer').value === 'e', 'a bare touch and lift on e: e');

  ok(boots.every(x => x.errors.length === 0), `no errors${boots.flatMap(x => x.errors).map(er => `: ${er}`).join('')}`);
  done();
})();
