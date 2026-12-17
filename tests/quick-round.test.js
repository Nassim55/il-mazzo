// A quick round of the missed cards (Dec 2026, option D of the canvas "Il Mazzo — practise the missed, just once"):
// the summary offers a round of just the missed cards that leaves the deck alone and comes back to the same summary,
// the cards now right ticked. "Make the N my deck" (the old Practise button) still replaces the deck. Since Dec 17 2026
// ("A, cleaner"): no heading over the missed (its label is for screen readers) and the buttons say only what they do.
const { boot, ok, done } = require('./harness');
const { w, d, ev, errors, warns } = boot();
const answer = (sel, raw) => { ev(`index = deck.findIndex(${sel}); render();`); d.getElementById('answer').value = raw; d.getElementById('submit').click(); };
const finish = () => ev('index = deck.length; render();');
const quick = () => d.getElementById('missed-quick');
const deckBtn = () => d.getElementById('practise-missed');
const chips = () => [...d.querySelectorAll('.missed-item')].map(e => `${e.textContent}${e.classList.contains('fixed') ? ' ✓' : ''}`).sort().join(', ');
const head = () => d.querySelector('.missed').getAttribute('aria-label');
ok(warns.length === 0 && errors.length === 0, 'loads cleanly');

ev("selectedNouns = new Set(['pane', 'casa', 'libro', 'acqua']); updateReadout();");
d.getElementById('start-btn').click();
answer("c => c.noun === 'pane'", 'la pane');
answer("c => c.noun === 'casa'", 'il casa');
answer("c => c.noun === 'libro'", 'il libro');
answer("c => c.noun === 'acqua'", "l'acqua");
finish();
const roundKeys = JSON.stringify(ev('deck.map(c => c.key)'));
const maxKeys = JSON.stringify(ev('sessionMaxDeck.map(c => c.key)'));
ok(quick() && quick().textContent === '↻ Quick round of the 2' && quick().title === 'Then back to this summary' && head() === 'Missed this round' && !d.querySelector('.missed-head'),
   `the summary offers a quick round under the missed words: "${quick() && quick().textContent}"`);
ok(deckBtn() && deckBtn().textContent === '⇄ Make the 2 my deck' && deckBtn().title === 'Replaces your 4', 'the old button is still there, saying what it does');

// ---- The quick round: just the missed, then back ----
quick().click();
ok(ev('container.dataset.view') === 'game' && JSON.stringify(ev('deck.map(c => c.noun).sort()')) === JSON.stringify(['casa', 'pane'])
   && d.getElementById('total').textContent === '2' && d.getElementById('score').textContent === '0', 'a round of the 2 missed starts, scored on its own');
ok(ev('sessionPool.length') === 4 && JSON.stringify(ev('sessionMaxDeck.map(c => c.key)')) === maxKeys && !ev('sessionIsReview'), 'the session is untouched: still the 4, not a review');
answer("c => c.noun === 'pane'", 'il pane');
answer("c => c.noun === 'casa'", 'la caza');
finish();
ok(ev('container.dataset.view') === 'complete' && JSON.stringify(ev('deck.map(c => c.key)')) === roundKeys, 'its end brings back the round it left: the same 4, in the same order');
ok(d.querySelector('.complete h2').textContent === '2/4' && d.getElementById('score').textContent === '2' && d.getElementById('total').textContent === '4',
   `the summary's score is the first go's (${d.querySelector('.complete h2').textContent})`);
ok(chips() === 'il pane ✓, la casa' && head() === 'Missed this round · 1 now right', `the one put right is ticked: ${chips()} — "${head()}"`);
ok(quick().textContent === '↻ Quick round of the one left' && deckBtn().textContent === '⇄ Make the one left my deck'
   && deckBtn().title === 'Replaces your 4', 'both buttons now count what is left');

// ---- Another, until all are right ----
quick().click();
ok(JSON.stringify(ev('deck.map(c => c.noun)')) === JSON.stringify(['casa']), 'the next quick round is just the one left');
answer("c => c.noun === 'casa'", 'la casa');
finish();
ok(chips() === 'il pane ✓, la casa ✓' && head() === 'Missed this round · all now right' && !quick() && !deckBtn(), `all right: both ticked, no more missed buttons (${chips()})`);
ok(JSON.stringify(ev('deck.map(c => c.key)')) === roundKeys && ev('sessionPool.length') === 4, 'still the round of 4');

// ---- Enter (Play all 4 again) plays the whole deck; the ticks go with the old summary ----
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
ok(ev('container.dataset.view') === 'game' && ev('deck.length') === 4 && JSON.stringify(ev('deck.map(c => c.key).sort()')) === JSON.stringify(JSON.parse(roundKeys).sort()),
   'Enter on the summary plays all 4 again');
answer("c => c.noun === 'libro'", 'la libro');
finish();
ok(chips() === 'il libro' && head() === 'Missed this round', `a new round's summary starts clean (${chips()})`);

// ---- The old way still makes the missed the deck ----
deckBtn().click();
ok(ev('sessionIsReview') && ev('deck.length') === 1 && ev('sessionMaxDeck.length') === 1 && !ev('detour'), 'Make the one I missed my deck: a review of just it, as before');
finish();
d.getElementById('back-to-setup').click();

// ---- Leaving mid-way ends the detour; reshuffling doesn't ----
d.getElementById('start-btn').click();
answer("c => c.noun === 'pane'", 'la pane');
finish();
quick().click();
d.getElementById('reshuffle-btn').click();
ok(!!ev('detour') && JSON.stringify(ev('deck.map(c => c.noun)')) === JSON.stringify(['pane']), 'Reshuffle in a quick round keeps it a quick round');
finish();
ok(ev('deck.length') === 4 && head() === 'Missed this round · all now right', 'and its end still comes back to the round of 4');
quick() || d.getElementById('play-again').click();
answer("c => c.noun === 'acqua'", 'la acqua');
finish();
quick().click();
d.getElementById('change-btn').click();
ok(!ev('detour') && ev('container.dataset.view') === 'setup', 'Change nouns mid-way ends the quick round');
d.getElementById('start-btn').click();
ok(ev('deck.length') === 4 && !ev('detour'), 'Start then deals a fresh round of 4');

// ---- The saved deck isn't touched by a quick round ----
ev('savedLive = true; saveDeckNow(true)');
const saved = w.localStorage.getItem('mazzo-saved-deck-v1');
answer("c => c.noun === 'casa'", 'il casa');
finish();
const savedAtEnd = w.localStorage.getItem('mazzo-saved-deck-v1');
quick().click();
ok(ev('savedLive') === false, 'a quick round is not the saved round');
answer("c => c.noun === 'casa'", 'la casa');
finish();
ok(w.localStorage.getItem('mazzo-saved-deck-v1') === savedAtEnd && ev('savedLive') === true && !!saved, 'the saved deck is as the round left it, and still live once back');

ok(errors.length === 0, `no runtime errors ${errors.join('; ')}`);
done();
