// Deck size as sliders: one in a round, always (Dec 24 2026: it sits among the round's tools, with room for one) —
// after "Practise the ones I missed" it sizes the missed cards and the rest together, the rest first to go and the
// missed first back; two on the end card (next-round.test.js). Live labels, played cards kept, never an empty deck,
// and the game's keys left alone.
const { boot, ok, done } = require('./harness');
const { w, d, ev, errors, warns } = boot();
ok(errors.length === 0 && warns.length === 0, 'loads cleanly');
const el = id => d.getElementById(id);
const label = id => el(`${id}-value`).textContent;
const set = (id, v, type = 'change') => { el(id).value = String(v); el(id).dispatchEvent(new w.Event(type)); };
const answer = (noun, raw) => { ev(`index = deck.findIndex(c => c.noun === ${JSON.stringify(noun)}); render();`); el('answer').value = raw; el('submit').click(); };
const nouns = ['pane', 'casa', 'libro', 'acqua', 'gatto', 'cane'];

// ---- One slider ----
ev(`selectedNouns = new Set(${JSON.stringify(nouns)}); capValue = '4'; updateReadout();`);
ev("capValue = '4'; updateReadout();");
el('start-btn').click();
const n0 = ev('deck.length');
ok(el('game-trim-input').type === 'range' && +el('game-trim-input').min === 1 && +el('game-trim-input').max === 6 && +el('game-trim-input').value === n0 && label('game-trim-input') === `${n0} cards` && el('game-trim-input').getAttribute('aria-label') === 'Deck size',
   `a round shows one slider: the deck size, from 1 to all 6 (now ${n0}), its count for a name`);
set('game-trim-input', 5, 'input');
ok(label('game-trim-input') === '5 cards' && ev('deck.length') === n0 && /%/.test(el('game-trim-input').style.getPropertyValue('--fill')), 'dragging updates the number as you go; the deck changes when you let go');
set('game-trim-input', 5);
ok(ev('deck.length') === 5 && el('total').textContent === '5', 'letting go at 5: five cards');
set('game-trim-input', 2);
ok(ev('deck.length') === 2 && label('game-trim-input') === '2 cards', 'and down to 2');
set('game-trim-input', 1, 'input');
ok(label('game-trim-input') === '1 card', 'one card, not 1 cards');
set('game-trim-input', 6);

// ---- Let go: back to typing; moved with the arrow keys, the slider keeps the focus ----
el('game-trim-input').dispatchEvent(new w.Event('pointerdown', { bubbles: true })); el('game-trim-input').focus();
set('game-trim-input', 5);
ok(d.activeElement === el('answer'), 'dragged and let go: straight back to typing');
el('game-trim-input').focus();
set('game-trim-input', 6);
ok(d.activeElement === el('game-trim-input') && ev('deck.length') === 6, 'moved with the arrow keys: the slider, drawn again, keeps the focus');

// ---- After missing some: still one, over the missed cards and the rest ----
for (const n of ['pane', 'casa', 'libro']) answer(n, 'sbagliato');   // three misses (an empty answer wouldn't count)
for (const n of ['acqua', 'gatto', 'cane']) answer(n, ev(`deck.find(c => c.noun === ${JSON.stringify(n)}).italian`));
ev('index = deck.length; render();');
el('practise-missed').click();
const missedKeys = ev('sessionMaxDeck.map(c => c.key)');
const missedIn = () => ev(`deck.filter(c => ${JSON.stringify(missedKeys)}.includes(c.key)).length`);
ok(!el('game-trim-focus') && !el('game-trim-rest') && +el('game-trim-input').value === 3 && +el('game-trim-input').min === 1 && +el('game-trim-input').max === 6 && label('game-trim-input') === '3 cards',
   'after missing 3: one slider, at the 3 missed of all 6');
set('game-trim-input', 5);
ok(ev('deck.length') === 5 && ev(`deck.slice(0, 3).every(c => ${JSON.stringify(missedKeys)}.includes(c.key))`) && ev(`deck.slice(3).every(c => !${JSON.stringify(missedKeys)}.includes(c.key))`),
   'up to 5: the missed 3 stay first, then 2 others');
set('game-trim-input', 4);
ok(ev('deck.length') === 4 && missedIn() === 3, 'down to 4: one of the others goes, the missed stay');
set('game-trim-input', 2);
ok(ev('deck.length') === 2 && missedIn() === 2, 'down to 2: the others are gone, then a missed one');
set('game-trim-input', 4);
ok(ev('deck.length') === 4 && missedIn() === 3, 'back to 4: the missed one comes back before any other');
set('game-trim-input', 1);
ok(ev('deck.length') === 1 && +el('game-trim-input').value === 1, 'never an empty deck');
set('game-trim-input', 6);
answer(ev('deck[0].noun'), ev('deck[0].italian')); el('submit').click();
answer(ev('deck[1].noun'), ev('deck[1].italian')); el('submit').click();
const playedKeys = ev('deck.slice(0, index).map(c => c.key)');
ok(ev('index') === 2 && +el('game-trim-input').max === 6, '(two cards played)');
set('game-trim-input', 3);
ok(+el('game-trim-input').min === 2 && ev('deck.length') === 3 && JSON.stringify(ev('deck.slice(0, 2).map(c => c.key)')) === JSON.stringify(playedKeys), "it can't go below the cards already played, and they stay");
set('game-trim-input', 6);

// ---- The game's keys ----
const before = ev('index');
el('game-trim-input').focus();
el('game-trim-input').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
ok(ev('index') === before && !ev('answered'), "keys pressed on the slider don't move the game on");

// ---- Conjugations: whole verbs (Dec 2026) ----
const VERBS = ['parlare', 'mangiare', 'vedere', 'essere'];
const verbRound = (persons, extra = '') => {
  const V = boot({ 'flipcards-subject': 'presente' });
  V.ev(`saveVerbPersons('presente', ${JSON.stringify(persons)}); ${extra} selectedNouns = new Set(${JSON.stringify(VERBS)}); updateReadout();`);
  V.d.getElementById('start-btn').click();
  return V;
};
const whole = V => V.ev("Object.values(deck.reduce((m, c) => (m[c.noun] = (m[c.noun] || 0) + 1, m), {}))");
let V = verbRound(['io', 'tu']);
let s = V.d.getElementById('game-trim-input');
ok(V.ev('subject') === 'presente' && V.ev('deck.length') === 8 && +s.step === 2 && +s.min === 2 && +s.max === 8,
   'io and tu: the deck size moves two forms at a time, one verb, from 2 to 8');
s.value = '4'; s.dispatchEvent(new V.w.Event('change'));
ok(V.ev('deck.length') === 4 && whole(V).every(n => n === 2), 'down to 4: two whole verbs');
s = V.d.getElementById('game-trim-input');   // redrawn after each change
s.value = '5'; s.dispatchEvent(new V.w.Event('change'));   // a browser snaps to the step itself; jsdom doesn't
ok(V.ev('deck.length') === 6 && whole(V).every(n => n === 2), 'a number between verbs (5) goes to whole verbs (6)');
V = verbRound(['io', 'tu', 'lui', 'noi', 'voi', 'loro'], 'saveInfinitiveFirst(true);');
s = V.d.getElementById('game-trim-input');
ok(V.ev('deck.length') === 24 && +s.step === 6 && +s.min === 6 && +s.max === 24, 'all six persons: six at a time; the infinitive card is not one of them');
V = verbRound(['io', 'tu'], "verbMode = 'infinitives';");
s = V.d.getElementById('game-trim-input');
ok(+s.step === 1 && +s.min === 1, 'infinitives only: one at a time, as before');
ok(V.errors.length === 0 && V.warns.length === 0, 'no errors along the way');
done();
