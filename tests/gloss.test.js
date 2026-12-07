// The app's own Italian, explained (Dec 2026, option A of the canvas "Il Mazzo — the Italian, explained"): the frame's
// Italian labels keep their Italian, with a dotted line under them ([data-gloss]). Hovering one with a mouse, or holding
// it on a touch screen, brings up a slip (#gloss-slip): the word, its English, and what it does here. A long press never
// presses the button underneath; a plain tap still does. The button's title is set aside while the slip shows (no
// second tooltip) and put back after.
const { boot, ok, done } = require('./harness');

const wait = ms => new Promise(r => setTimeout(r, ms));
const pointer = (B, el, type, pointerType, extra = {}) => {   // jsdom has no PointerEvent: a plain event with its fields
  const e = new B.w.Event(type, { bubbles: true, cancelable: true });
  for (const [k, v] of Object.entries({ pointerType, pointerId: 1, clientX: 10, clientY: 10, relatedTarget: null, ...extra })) Object.defineProperty(e, k, { value: v });
  el.dispatchEvent(e);
};
const slip = d => d.getElementById('gloss-slip');
const shown = d => !!slip(d) && !slip(d).hidden;

(async () => {
  // ---- The keys: the label's own words ----
  let B = boot({ 'flipcards-subject': 'nouns' });
  let { d, ev } = B;
  ok(ev(`[glossKey('✓ Corretto'), glossKey('Avanti →'), glossKey('▶ Continua · ¶ 3'), glossKey('+ articolo'), glossKey('L’ultimo mazzo'), glossKey('✎ Scrivi dall’inglese'), glossKey('Si dice così')].join('|')`)
     === "corretto|avanti|continua|articolo|l'ultimo mazzo|scrivi dall'inglese|si dice così", 'glossKey reads a label as its words: lower case, no symbols, up to a · or —');
  ok(ev(`FAMILIES.flatMap(f => f.sections).every(s => GLOSS[glossKey(navLabel(s))] && GLOSS[glossKey(SUBJECTS[s].title)]) && FAMILIES.every(f => GLOSS[glossKey(f.name)])`),
     'every section in the menus, and every family, has an entry under the names the page shows');
  ok(ev(`glossAttr('Riprendi') === ' data-gloss="riprendi"' && glossAttr('Play it again') === '' && glossAttr('Start') === ''`), 'glossAttr marks only words with an entry');

  // ---- The setup page: the labels are marked, and every mark has an entry ----
  const marks = () => [...d.querySelectorAll('[data-gloss]')].map(e => e.dataset.gloss);
  const missing = () => marks().filter(k => k !== 'auto' && !ev(`!!GLOSS[${JSON.stringify(k)}]`));
  ok(['la tua mano', 'a spasso', 'da fare', 'le regole', 'sostantivi'].every(k => marks().includes(k)), 'the setup page: La tua mano, A spasso, Da fare, Le regole and the section are marked');
  ok(missing().length === 0, `every mark on the setup page has an entry${missing().length ? `: ${missing().join(', ')}` : ''}`);
  ok(d.querySelector('.pill-name').dataset.gloss === 'sostantivi' && d.getElementById('app-title').dataset.gloss === 'sostantivi', 'the section pill and heading are marked with the section');
  const unexplained = new Set();
  for (const s of ev('FAMILIES.flatMap(f => f.sections)')) {
    ev(`applySubject('${s}'); showSetup();`);
    missing().forEach(k => unexplained.add(`${s}: ${k}`));
  }
  ok(unexplained.size === 0, `every section's page: every mark has an entry${unexplained.size ? ` — ${[...unexplained].join(', ')}` : ''}`);
  ok(ev(`applySubject('numeri'); showSetup(); [...document.querySelectorAll('#mode-toggle [data-gloss]')].map(b => b.dataset.gloss).join('|')`) === 'in lettere|in cifre|a orecchio',
     "Numeri's switch: In lettere, In cifre, A orecchio are marked");
  ev(`applySubject('nouns'); showSetup();`);

  // ---- A mouse: the slip after a rest; leaving puts it away, and the title back ----
  const spasso = d.getElementById('spasso-btn'), spassoTitle = spasso.getAttribute('title');
  pointer(B, spasso, 'pointerover', 'mouse');
  ok(!spasso.hasAttribute('title') && spasso.dataset.glossTitle === spassoTitle, 'hovered, its title is set aside (no browser tooltip on top of the slip)');
  ok(!shown(d), 'not at once');
  await wait(470);
  ok(shown(d) && slip(d).querySelector('.gloss-it').textContent === 'a spasso' && slip(d).querySelector('.gloss-en').textContent === 'out for a walk'
     && /reads your hand aloud/.test(slip(d).querySelector('.gloss-does').textContent), 'after a moment: a spasso · out for a walk, and what it does');
  pointer(B, d.querySelector('.masthead') || d.body, 'pointerover', 'mouse');
  ok(!shown(d) && spasso.getAttribute('title') === spassoTitle && !spasso.dataset.glossTitle, 'moving off it: the slip goes and the title is back');
  pointer(B, spasso, 'pointerover', 'mouse');
  await wait(100);
  pointer(B, spasso, 'pointerout', 'mouse');   // out of the window
  await wait(420);
  ok(!shown(d), 'leaving before the moment is up: no slip');
  ok(B.errors.length === 0, 'no errors');

  // ---- A round: Salta, the hint, the verdict, the back's labels ----
  ev(`direction = 'en-it'; selectedNouns = new Set(['casa', 'pane']); updateReadout();`);
  d.getElementById('start-btn').click();
  ok(d.getElementById('skip-btn').dataset.gloss === 'salta' && d.getElementById('skip-top').dataset.gloss === 'salta' && d.getElementById('change-btn').dataset.gloss === 'esci'
     && d.getElementById('submit').dataset.gloss === 'auto', 'in a round: Salta (both), Esci and the submit button are marked');
  ok(d.getElementById('pronoun-hint').dataset.gloss === 'articolo', 'the hint + articolo is marked');
  ev(`showGloss(document.getElementById('submit'))`);
  ok(slip(d).querySelector('.gloss-it').textContent === 'controlla', 'the submit button reads its words when asked: controlla');
  ev('hideGloss()');
  const skip = d.getElementById('skip-btn');
  pointer(B, skip, 'pointerover', 'mouse');
  await wait(470);
  ok(shown(d) && /counts as wrong/.test(slip(d).querySelector('.gloss-does').textContent), "Salta's slip says what it does from its own title");
  pointer(B, skip, 'pointerdown', 'mouse');
  ok(!shown(d) && skip.hasAttribute('title'), 'a press puts the slip away');
  d.getElementById('answer').value = ev('deck[0].italian');
  d.getElementById('submit').click();
  const fb = d.getElementById('feedback');
  ok(fb.querySelector('.fb-verdict').dataset.gloss === 'corretto', 'the back: ✓ Corretto is marked');
  ok([...fb.querySelectorAll('.fb-lbl')].length > 0 && [...fb.querySelectorAll('.fb-lbl')].every(l => l.dataset.gloss === l.textContent && ev(`!!GLOSS[${JSON.stringify(l.textContent)}]`)),
     'the back: each line label (nota, associazione…) is marked, with an entry');
  ev(`showGloss(document.getElementById('submit'))`);
  ok(slip(d).querySelector('.gloss-it').textContent === 'avanti', 'the same button, after the answer: avanti');
  ev('hideGloss()');
  d.getElementById('submit').click();
  const missed = d.getElementById('answer');
  missed.value = 'la gatta'; d.getElementById('submit').click();
  ok(!fb.querySelector('.fb-verdict').hasAttribute('data-gloss'), 'a wrong answer: "Not quite" is English, not marked');
  ok(missing().length === 0, `every mark in the round has an entry${missing().length ? `: ${missing().join(', ')}` : ''}`);

  // ---- A finger: a long press shows the slip and never presses Salta; a tap still does ----
  B = boot({ 'flipcards-subject': 'nouns' });
  ({ d, ev } = B);
  ev(`direction = 'en-it'; selectedNouns = new Set(['casa', 'pane']); updateReadout();`);
  d.getElementById('start-btn').click();
  const top = d.getElementById('skip-top');
  pointer(B, top, 'pointerdown', 'touch');
  await wait(560);
  ok(shown(d) && slip(d).querySelector('.gloss-it').textContent === 'salta', 'held: the slip shows');
  pointer(B, top, 'pointerup', 'touch');
  top.click();
  ok(d.getElementById('feedback').classList.contains('hidden') && ev('index') === 0 && shown(d), 'letting go: the click is let go, nothing skipped, the slip stays');
  pointer(B, d.body, 'pointerdown', 'touch');
  ok(!shown(d) && top.hasAttribute('title'), 'the next touch anywhere puts it away');
  pointer(B, d.body, 'pointerup', 'touch');
  pointer(B, top, 'pointerdown', 'touch');
  await wait(60);
  pointer(B, top, 'pointerup', 'touch');
  top.click();
  await wait(560);
  ok(!d.getElementById('feedback').classList.contains('hidden') && !shown(d), 'a quick tap is a tap: Salta skips, no slip');

  // a press that moves (a scroll) is not a hold
  ev('hideGloss()');
  const esci = d.getElementById('change-btn');
  pointer(B, esci, 'pointerdown', 'touch');
  pointer(B, esci, 'pointermove', 'touch', { clientX: 40, clientY: 50 });
  await wait(560);
  ok(!shown(d), 'a press that moves is a scroll, not a hold');

  // the tests' own plain events (no pointerType) never start a hold
  pointer(B, esci, 'pointerdown', undefined);
  await wait(560);
  ok(!shown(d), 'a pointer event with no type starts nothing');
  ok(B.errors.length === 0, 'no errors');

  done();
})();
