// The empty hand (Dec 2026, Nassim chose B of the canvas "Il Mazzo — the empty hand": the fan of option 4 with the
// button of option 6): with no cards, the dock holds a card you can press, two blank cards fanned behind it. A tap
// goes up to where the section's topics come from, puts the focus on the first ＋ Add and makes each one not yet in
// the deck glow once. Ripasso's plain slot (a message, not an action) is unchanged.
const { boot, ok, done } = require('./harness');

(async () => {
  // ---- The card ----
  const B = boot({ 'flipcards-subject': 'nouns' });
  const d = B.d, ev = B.ev;
  ev('clearHand(); updateReadout();');
  const slot = d.querySelector('#hand-fan .hand-slot');
  const btn = slot && slot.querySelector('button.hand-add');
  ok(slot && slot.classList.contains('hand-empty') && [...slot.querySelectorAll('.hand-ghost')].length === 2
     && [...slot.querySelectorAll('.hand-ghost')].every(g => g.getAttribute('aria-hidden') === 'true'),
     'an empty hand: a slot with two blank cards behind, hidden from screen readers');
  ok(btn && btn.type === 'button' && btn.hasAttribute('data-hand-add') && btn.textContent === '＋Add a topic' && btn.title === 'Tap ＋ Add on a topic above'
     && btn.querySelector('.hand-plus').getAttribute('aria-hidden') === 'true',
     'in front, a real button: Add a topic, the longer hint as its tooltip, the ＋ hidden from screen readers');

  // ---- A tap: focus on the first ＋ Add, and each one not in the deck glows once ----
  ev("topicsIn(['tempo']); updateReadout(); document.getElementById('noun-map').innerHTML = nounMapInner();");   // the map redraws on the next frame; at once here
  d.querySelector('#hand-fan [data-hand-add]').click();
  const toggles = [...d.querySelectorAll('#game-area [data-map-toggle]')];
  const out = toggles.filter(b => !b.classList.contains('in')), inDeck = toggles.filter(b => b.classList.contains('in'));
  ok(out.length > 1 && out.every(b => b.classList.contains('glow-once')), `a tap: every ＋ Add not in the deck glows (${out.length})`);
  ok(inDeck.length === 1 && inDeck[0].closest('[data-topic="tempo"]') && !inDeck[0].classList.contains('glow-once'), 'a topic already in the deck (✓ In deck) does not');
  ok(d.activeElement === out[0], 'the focus moves to the first ＋ Add, so Enter adds it');
  await new Promise(r => setTimeout(r, 1900));
  ok(!d.querySelector('.glow-once'), 'the glow is once: the class goes after the animation');
  ok(B.errors.length === 0, `no errors (${B.errors.join('; ')})`);

  // ---- Other sections: their own words, their own buttons ----
  const P = boot({ 'flipcards-subject': 'phrases' });
  P.ev('clearHand(); updateReadout();');
  const pb = P.d.querySelector('#hand-fan [data-hand-add]');
  ok(pb && pb.textContent === '＋Add a group' && pb.title === 'Tap a group above to add it', 'Frasi: Add a group');
  pb.click();
  const chips = [...P.d.querySelectorAll('#theme-chips [data-theme]')];
  ok(chips.length && chips.every(c => c.classList.contains('glow-once')) && P.d.activeElement === chips[0], 'Frasi: a tap lights the groups and focuses the first');

  const M = boot({ 'flipcards-subject': 'mipiace' });
  M.ev('clearHand(); updateReadout();');
  const mb = M.d.querySelector('#hand-fan [data-hand-add]');
  ok(mb && mb.textContent === '＋Choose sentences' && /choose its sentences/.test(mb.title), 'Al contrario: Choose sentences');
  mb.click();
  const mp = [...M.d.querySelectorAll('.mp-chip:not(.none)')];
  ok(mp.length && mp.every(c => c.classList.contains('glow-once')), 'Al contrario: a tap lights the chips that choose sentences');

  const R0 = boot({ 'flipcards-subject': 'racconti' });
  R0.ev('clearHand(); updateReadout();');
  R0.d.querySelector('#hand-fan [data-hand-add]').click();
  ok(!R0.d.querySelector('[data-rc-toggle]') && !R0.d.querySelector('.glow-once') && R0.errors.length === 0, 'Racconti with no words marked: no ＋ Add to show, so a tap does nothing (and nothing breaks)');
  const R = boot({ 'flipcards-subject': 'racconti', 'mazzo-racconti-words-v1': JSON.stringify({ binario: { ref: 'nouns:binario', story: 'fontanella', p: 0, f: 'binario', on: 1, at: 1 } }) });
  R.ev('clearHand(); updateReadout();');
  R.d.querySelector('#hand-fan [data-hand-add]').click();
  const rc = [...R.d.querySelectorAll('[data-rc-toggle]:not(.in)')];
  ok(rc.length && rc.every(b => b.classList.contains('glow-once')), 'Racconti: a tap lights each story\'s ＋ Add');
  ok([P, M, R].every(x => x.errors.length === 0), 'no errors in the other sections');

  // ---- Ripasso's slot is a message, not a button ----
  const plain = ev("(() => { const f = document.createElement('div'); drawFan(f, [], 'All done for today ✓'); return f.innerHTML; })()");
  ok(/hand-slot/.test(plain) && !/hand-empty|<button/.test(plain) && /All done for today ✓/.test(plain), 'a plain slot (Ripasso: All done for today) stays text');

  // ---- The styles: hover only where there is one; the glow; no transitions for reduced motion ----
  const css = d.querySelector('style').textContent;
  ok(/@media \(hover: hover\) \{\s*\.hand-empty:hover > \.hand-ghost/.test(css) && /\.hand-add:focus-visible \{ transform: translateY\(-8px\)/.test(css),
     'the fan opens and the card lifts on hover (pointer screens only) and on keyboard focus');
  ok(/\.glow-once \{ animation: hand-glow 1\.6s/.test(css) && /prefers-reduced-motion: reduce\) \{ \.hand-empty > \.hand-ghost, \.hand-empty > \.hand-add \{ transition: none/.test(css),
     'the glow is an animation; with reduced motion the fan does not move');
  ok(/\.hand:has\(\.hand-empty:first-child\) \.hand-fan \{ flex: none; \}/.test(css) && /\.hand:has\(\.hand-empty:first-child\) #start-btn \{[^}]*white-space: normal/.test(css),
     'below 900px the empty card keeps its room and Start\'s long words wrap, so nothing runs over the count');
  ok(/@media \(min-width: 900px\) \{\s*\.container\[data-view="setup"\] #table \.hand-fan::before \{ content: ''; flex: 0 1 calc\(100% - 191px\); min-width: 0; \}[^@]*\.hand-fan:has\(> \.hand-empty:first-child\)::before \{ min-width: 44px; \}[^@]*\.hand-fan \{ min-width: 170px; \}/.test(css)
       && /@media \(min-width: 900px\) and \(max-width: 1120px\) \{[^@]*\.hand-fan \{ flex-shrink: 100; \}[^@]*#start-btn \{[^}]*white-space: normal/.test(css),
     'from 900px one spacer puts the first card, empty or not, 191px from the fan\'s right edge (the empty one keeping 44px for the cards behind, clear of A spasso); up to 1120px the fan gives way, then Start wraps');
  done();
})();
