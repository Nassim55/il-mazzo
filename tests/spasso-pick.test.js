// A spasso, chosen (Dec 2026, Nassim: the headphones open a pop-out, like the lock's, to pick up to 10 of the hand's
// words). A row per word — a verb's forms are one word, costing its cards — 10 cards at most; it opens with nothing
// chosen (Nassim: I always choose the words myself); ▶ plays just those. A click elsewhere or Escape closes it.
const { boot, ok, done } = require('./harness');

const fakes = w => {
  w.__said = [];
  w.SpeechSynthesisUtterance = function (text) { this.text = text; };
  Object.defineProperty(w, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true }], cancel() {}, speak(u) { w.__said.push(u); }, addEventListener() {}, speaking: false } });
  Object.defineProperty(w.navigator, 'wakeLock', { configurable: true, value: { request: async () => ({ release: async () => {}, addEventListener() {} }) } });
};
const wait = (B, ms = 15) => new Promise(r => B.w.setTimeout(r, ms));

(async () => {
  const B = boot({ 'flipcards-subject': 'nouns' }, fakes);
  const d = B.d, btn = d.getElementById('spasso-btn'), pop = () => d.getElementById('spasso-pop');
  const rows = () => [...d.querySelectorAll('#spasso-pop [data-sp-word]')];
  const on = () => rows().filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.spWord);
  const row = id => rows().find(b => b.dataset.spWord === id);
  const n = () => d.querySelector('#spasso-pop .sp-n').textContent;
  const play = () => d.querySelector('#spasso-pop [data-sp="play"]');
  const view = () => d.getElementById('container').dataset.view;
  B.ev("chosenVoice = () => ({ name: 'Alice', lang: 'it-IT' }); Object.assign(PASSIVE_GAPS, { watchdogBase: 100000, watchdogPerChar: 0 });");

  // ---- A hand bigger than 10 ----
  B.ev("clearHand(); topicsIn(['tempo']); updateReadout();");
  const tempo = B.ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns");
  ok(btn.getAttribute('aria-haspopup') === 'dialog' && btn.getAttribute('aria-expanded') === 'false' && !pop(), 'the headphones say they open a choice; nothing open yet');
  btn.click();
  const labels = rows().map(b => b.querySelector('.sp-it').textContent), bare = labels.map(l => l.replace(/^(il|lo|la|i|gli|le) |^l'/, ''));
  ok(pop() && !pop().hidden && pop().getAttribute('role') === 'dialog' && btn.getAttribute('aria-expanded') === 'true' && rows().length === tempo.length
     && rows().every(b => tempo.includes(b.dataset.spWord.replace('nouns:', '')) && b.querySelector('.sp-en').textContent),
     'a tap: the pop-out over the button, a row per word of the hand, Italian over English');
  ok(bare.join() === [...bare].sort((a, b) => a.localeCompare(b, 'it')).join(), 'A to Z, the article aside');
  ok(on().length === 0 && n() === '0 of 10' && play().disabled && d.activeElement === rows()[0], 'nothing chosen to start, ▶ waits, the focus on the first word');
  d.querySelector('#spasso-pop [data-sp="random"]').click();
  ok(on().length === 10 && n() === '10 of 10' && play().textContent === '▶ Play 10 cards', 'Random: 10 chosen');
  ok(rows().filter(b => b.getAttribute('aria-pressed') === 'false').every(b => b.getAttribute('aria-disabled') === 'true'), 'with 10 chosen, the rest wait');
  const out = rows().find(b => b.getAttribute('aria-pressed') === 'false').dataset.spWord;
  row(out).click();
  ok(on().length === 10 && !on().includes(out), 'a full choice: another word can\'t come in');
  const drop = on()[0];
  row(drop).click();
  ok(on().length === 9 && n() === '9 of 10' && !rows().some(b => b.getAttribute('aria-disabled')) && d.activeElement === row(drop), 'take one out: 9, every other word can come in, the focus where it was');
  row(out).click();
  ok(on().length === 10 && on().includes(out), '…and another in');
  d.querySelector('#spasso-pop [data-sp="none"]').click();
  ok(on().length === 0 && n() === '0 of 10' && play().disabled, 'Clear: nothing chosen, ▶ waits');
  d.querySelector('#spasso-pop [data-sp="random"]').click();
  const r1 = on().sort().join();
  ok(on().length === 10, 'Random: 10 again');
  d.querySelector('#spasso-pop [data-sp="none"]').click();
  const three = rows().slice(2, 5).map(b => b.dataset.spWord);
  three.forEach(id => row(id).click());
  play().click(); await wait(B);
  ok(view() === 'passive' && pop().hidden && btn.getAttribute('aria-expanded') === 'false'
     && B.ev("passive.cards.map(c => c.subject + ':' + c.noun).sort().join()") === [...three].sort().join(), '▶ plays just the three chosen');
  B.ev('stopPassive()'); await wait(B);
  d.getElementById('spasso-btn').click();
  ok(on().length === 0 && play().disabled, 'next time it opens with nothing chosen again');

  // ---- Closing ----
  d.body.dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
  ok(pop().hidden && d.getElementById('spasso-btn').getAttribute('aria-expanded') === 'false', 'a click elsewhere closes it');
  d.getElementById('spasso-btn').click();
  d.getElementById('spasso-btn').click();
  ok(pop().hidden, 'the headphones again close it');
  d.getElementById('spasso-btn').click();
  d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(pop().hidden && d.activeElement === d.getElementById('spasso-btn') && view() === 'setup', 'Escape closes it, back on the headphones');

  // ---- A hand of a few, verbs and a second section ----
  B.ev("clearHand(); selectedNouns = new Set(['casa', 'pane']); deckTopics = null; updateReadout();");
  d.getElementById('spasso-btn').click();
  ok(rows().length === 2 && on().length === 0 && n() === '0 of 10', 'a hand of two: both listed, neither chosen');
  d.body.dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
  B.ev("clearHand(); applySubject('presente'); selectedNouns = new Set(['parlare', 'abitare', 'ascoltare']); deckTopics = null; updateReadout();");
  d.getElementById('spasso-btn').click();
  row('presente:parlare').click();
  ok(rows().length === 3 && rows().every(b => / · 6 forms$/.test(b.querySelector('.sp-en').textContent)) && on().length === 1 && n() === '6 of 10'
     && rows().filter(b => b.getAttribute('aria-pressed') === 'false').every(b => b.getAttribute('aria-disabled') === 'true'),
     'verbs: one row a verb (its six forms), one verb fills 6 of 10, the others have no room');
  ok(rows().map(b => b.querySelector('.sp-it').textContent).join() === 'abitare,ascoltare,parlare', 'a verb by its infinitive');
  play().click(); await wait(B);
  const counts = {};
  B.ev('passive.cards.map(c => c.noun)').forEach(k => { counts[k] = (counts[k] || 0) + 1; });
  ok(view() === 'passive' && Object.values(counts).join() === '6', '…played as one whole verb');
  B.ev('stopPassive()'); await wait(B);
  B.ev("applySubject('nouns'); selectedNouns = new Set(['casa']); deckTopics = null; updateReadout();");
  d.getElementById('spasso-btn').click();
  ok([...d.querySelectorAll('#spasso-pop .sp-sect')].map(h => h.textContent).join() === 'Sostantivi,Presente' && rows().length === 4, 'two sections: a heading for each, in the hand\'s order');
  d.body.dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors along the way');
  done();
})();
