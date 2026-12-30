// The app's labels, explained (Dec 2026, option A of the canvas "Il Mazzo — the Italian, explained"; English since Dec 30
// 2026, Nassim): each is marked [data-gloss]. Hovering one with a mouse, or holding it on a touch screen, brings up a
// slip (#gloss-slip): the label, the Italian for it, and what it does here. A long press never
// presses the button underneath; a plain tap still does. The button's title is set aside while the slip shows (no
// second tooltip) and put back after. The round's own working parts carry none (Dec 11 2026, Nassim): the card's hint,
// Check / Next / Write it again and Skip.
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
  ok(ev(`[glossKey('✓ Correct'), glossKey('Next →'), glossKey('▶ Carry on · ¶ 3'), glossKey('+ article'), glossKey('Last deck'), glossKey('✎ Write it from the English'), glossKey('What’s this?')].join('|')`)
     === "correct|next|carry on|article|last deck|write it from the english|what's this", 'glossKey reads a label as its words: lower case, no symbols, up to a · or —');
  ok(ev(`FAMILIES.flatMap(f => f.sections).every(s => !GLOSS[glossKey(SUBJECTS[s].title)])`), 'no section has an entry: their names are English (Dec 22 2026)');
  ok(ev(`glossAttr('Correct') === ' data-gloss="correct"' && glossAttr('Play it again') === '' && glossAttr('Start') === ''`), 'glossAttr marks only words with an entry');

  // ---- The setup page: the labels are marked, and every mark has an entry ----
  const marks = () => [...d.querySelectorAll('[data-gloss]')].map(e => e.dataset.gloss);
  const missing = () => marks().filter(k => k !== 'auto' && k !== 'own' && !ev(`!!GLOSS[${JSON.stringify(k)}]`));
  ok(['my hand', 'hands free', 'the path', 'the rules'].every(k => marks().includes(k)), 'the setup page: My hand, Hands-free, The path, The rules are marked');
  ok(missing().length === 0, `every mark on the setup page has an entry${missing().length ? `: ${missing().join(', ')}` : ''}`);
  ok(!('gloss' in d.getElementById('app-title').dataset), 'the section heading, English, is not marked');
  ok(!d.querySelector('.sections [data-gloss]'), 'the menu is not: the pill, the families and their sections carry no slip (Nassim)');
  const unexplained = new Set();
  for (const s of ev('FAMILIES.flatMap(f => f.sections)')) {
    ev(`applySubject('${s}'); showSetup();`);
    missing().forEach(k => unexplained.add(`${s}: ${k}`));
  }
  ok(unexplained.size === 0, `every section's page: every mark has an entry${unexplained.size ? ` — ${[...unexplained].join(', ')}` : ''}`);
  ok(ev(`applySubject('numeri'); showSetup(); [...document.querySelectorAll('#mode-toggle [data-gloss]')].map(b => b.dataset.gloss).join('|')`) === 'in words|in figures|by ear',
     "Numbers’s switch: In words, In figures, By ear are marked");
  ev(`applySubject('nouns'); showSetup();`);

  // ---- A mouse: the slip after a rest; leaving puts it away, and the title back ----
  const spasso = d.getElementById('spasso-btn'), spassoTitle = spasso.getAttribute('title');
  pointer(B, spasso, 'pointerover', 'mouse');
  ok(!spasso.hasAttribute('title') && spasso.dataset.glossTitle === spassoTitle, 'hovered, its title is set aside (no browser tooltip on top of the slip)');
  ok(!shown(d), 'not at once');
  await wait(470);
  ok(shown(d) && slip(d).querySelector('.gloss-label').textContent === 'hands-free' && slip(d).querySelector('.gloss-other').textContent === 'a spasso' && slip(d).querySelector('.gloss-other').lang === 'it'
     && /reads your hand aloud/.test(slip(d).querySelector('.gloss-does').textContent), 'after a moment: hands-free · a spasso, and what it does');
  pointer(B, d.querySelector('.masthead') || d.body, 'pointerover', 'mouse');
  ok(!shown(d) && spasso.getAttribute('title') === spassoTitle && !spasso.dataset.glossTitle, 'moving off it: the slip goes and the title is back');
  pointer(B, spasso, 'pointerover', 'mouse');
  await wait(100);
  pointer(B, spasso, 'pointerout', 'mouse');   // out of the window
  await wait(420);
  ok(!shown(d), 'leaving before the moment is up: no slip');
  ok(B.errors.length === 0, 'no errors');

  // ---- A picture keeps its Italian name: the slip gives its English ----
  ok(ev(`['la cucina', 'la strada'].map(k => { const x = document.createElement('i'); x.dataset.gloss = k; const g = glossEntry(x); return [g.label, g.other, g.own].join(); }).join('|')`)
     === 'la cucina,the kitchen,true|la strada,the street,true', 'La cucina and La strada: the Italian, then the English');

  // ---- With no `does`, the slip reads the element's own title ----
  const own = d.createElement('button');
  own.dataset.gloss = 'review';   // ['ripassa'], no `does`
  own.title = 'Practise the words you marked';
  d.body.append(own);
  pointer(B, own, 'pointerover', 'mouse');
  await wait(470);
  ok(shown(d) && slip(d).querySelector('.gloss-does').textContent === 'Practise the words you marked', 'an entry with no `does`: the slip reads the title');
  pointer(B, own, 'pointerdown', 'mouse');
  ok(!shown(d) && own.getAttribute('title') === 'Practise the words you marked', 'a press puts the slip away, and the title back');
  own.remove();

  // ---- A round: Exit explained; the round's own working parts not (Dec 11 2026, Nassim: the pointer
  // rests on the card's hint, Check or Skip after a click — restarting a round, answering — and the slip came up) ----
  ev(`direction = 'en-it'; selectedNouns = new Set(['casa', 'pane']); updateReadout();`);
  d.getElementById('start-btn').click();
  ok(d.getElementById('change-btn').dataset.gloss === 'exit' && d.getElementById('round-tools') && !d.querySelector('#round-tools [data-gloss]'), 'in a round: Exit is marked; the round’s tools, English, are not');
  const quiet = ['pronoun-hint', 'submit', 'skip-btn', 'skip-top'];
  ok(quiet.every(id => !d.getElementById(id).hasAttribute('data-gloss')), 'the hint (+ article), Check and Skip (both) are not');
  ok(!ev(`['article', 'check', 'next', 'write it again', 'skip'].some(k => k in GLOSS)`), 'and their entries are gone');
  const noSlip = async (id, what) => {
    pointer(B, d.getElementById(id), 'pointerover', 'mouse');
    await wait(470);
    ok(!shown(d), `a mouse resting on ${what}: no slip`);
  };
  await noSlip('pronoun-hint', '+ article');
  await noSlip('submit', 'Check');
  await noSlip('skip-btn', 'Skip');
  await noSlip('skip-top', 'the header’s Skip');
  const esci = d.getElementById('change-btn'), esciTitle = esci.getAttribute('title');
  pointer(B, esci, 'pointerover', 'mouse');
  await wait(470);
  ok(shown(d) && slip(d).querySelector('.gloss-label').textContent === 'exit' && !esci.hasAttribute('title'), 'a mouse resting on Exit: its slip, its title set aside');
  pointer(B, esci, 'pointerdown', 'mouse');
  ok(!shown(d) && esci.getAttribute('title') === esciTitle, 'a press puts it away, and the title back');
  d.getElementById('answer').value = ev('deck[0].italian');
  d.getElementById('submit').click();
  const fb = d.getElementById('feedback');
  ok(fb.querySelector('.fb-verdict').dataset.gloss === 'correct', 'the back: ✓ Correct is marked');
  ok([...fb.querySelectorAll('.fb-lbl')].length > 0 && [...fb.querySelectorAll('.fb-lbl')].every(l => l.dataset.gloss === l.textContent && ev(`!!GLOSS[${JSON.stringify(l.textContent)}]`)),
     'the back: each line label (note, association…) is marked, with an entry');
  ok(/Next/.test(d.getElementById('submit').textContent) && !d.getElementById('submit').hasAttribute('data-gloss'), 'the same button, after the answer: Next, not marked');
  await noSlip('submit', 'Next');
  d.getElementById('submit').click();
  const missed = d.getElementById('answer');
  missed.value = 'la gatta'; d.getElementById('submit').click();
  ok(!fb.querySelector('.fb-verdict').hasAttribute('data-gloss'), 'a wrong answer: "Not quite" is English, not marked');
  ok(/Write it again/.test(d.getElementById('submit').textContent) && !d.getElementById('submit').hasAttribute('data-gloss'), 'after a miss: Write it again, not marked');
  ok(!d.getElementById('pronoun-hint').hasAttribute('data-gloss'), 'the next card’s hint is not marked either');
  ok(missing().length === 0, `every mark in the round has an entry${missing().length ? `: ${missing().join(', ')}` : ''}`);

  // ---- A finger: a long press shows the slip and never presses the button; a tap still does ----
  B = boot({ 'flipcards-subject': 'nouns' });
  ({ d, ev } = B);
  ev(`direction = 'en-it'; selectedNouns = new Set(['casa', 'pane']); updateReadout();`);
  d.getElementById('start-btn').click();
  const out = d.getElementById('change-btn');
  pointer(B, out, 'pointerdown', 'touch');
  await wait(560);
  ok(shown(d) && slip(d).querySelector('.gloss-label').textContent === 'exit', 'Exit held: the slip shows');
  pointer(B, out, 'pointerup', 'touch');
  out.click();
  ok(ev('container.dataset.view') === 'game' && shown(d), 'letting go: the click is let go, still in the round, the slip stays');
  pointer(B, d.body, 'pointerdown', 'touch');
  ok(!shown(d) && out.hasAttribute('title'), 'the next touch anywhere puts it away');
  pointer(B, d.body, 'pointerup', 'touch');

  // Skip held: no slip, and letting go is a press like any other
  const top = d.getElementById('skip-top');
  pointer(B, top, 'pointerdown', 'touch');
  await wait(560);
  ok(!shown(d), 'Skip held: no slip');
  pointer(B, top, 'pointerup', 'touch');
  top.click();
  ok(!d.getElementById('feedback').classList.contains('hidden'), 'letting go presses it: the card is skipped');

  // a press that moves (a scroll) is not a hold
  ev('hideGloss()');
  pointer(B, out, 'pointerdown', 'touch');
  pointer(B, out, 'pointermove', 'touch', { clientX: 40, clientY: 50 });
  await wait(560);
  ok(!shown(d), 'a press that moves is a scroll, not a hold');

  // the tests' own plain events (no pointerType) never start a hold
  pointer(B, out, 'pointerdown', undefined);
  await wait(560);
  ok(!shown(d), 'a pointer event with no type starts nothing');

  // a quick tap on Exit is a tap: back to the cards, no slip
  pointer(B, out, 'pointerdown', 'touch');
  await wait(60);
  pointer(B, out, 'pointerup', 'touch');
  out.click();
  await wait(560);
  ok(ev('container.dataset.view') !== 'game' && !shown(d), 'a quick tap is a tap: Exit leaves the round, no slip');
  ok(B.errors.length === 0, 'no errors');

  done();
})();
