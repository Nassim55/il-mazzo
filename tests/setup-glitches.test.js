// Glitches on the setup page (Dec 2026, Nassim: "a bit buggy" — found by playing with it): one word or card said
// in the singular; Escape closes Il mio italiano wherever the focus went; Al contrario's taps follow the hand (a
// clear or a ✕ untaps them, so the next tap gives a verb's card, not loose sentences) and a new verb's card lands
// last in the fan like any other; the map row's count wraps with it; the key's ⓘ panel opens rightwards where
// the heading is narrow.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, w, ev } = B;
const hand = () => [...d.querySelectorAll('#hand-fan .hand-card:not(.hand-slot)')].map(c => c.textContent.replace(/\s+/g, ' ').trim());

// ---- One word, one card ----
ev("clearHand(); selectedNouns.add('uomo'); updateReadout();");
ok(/Parole scelte.*1 noun$/.test(hand()[0]), `one loose word: "1 noun", not "1 nouns" (${hand()[0]})`);
ok(d.querySelector('#table .hand-unit').textContent === 'noun · 1 card', `the dock: "noun · 1 card" (${d.querySelector('#table .hand-unit').textContent})`);
ev("selectedNouns.add('donna'); updateReadout();");
ok(/2 nouns$/.test(hand()[0]) && d.querySelector('#table .hand-unit').textContent === 'nouns · 2 cards', 'two: the plurals again');
ev('clearHand(); updateReadout();');

// ---- Escape closes Il mio italiano, wherever the focus is ----
ev('openItaliano()');
ok(d.getElementById('italiano-panel'), 'Il mio italiano opens');
d.activeElement.blur();   // a click on the sheet's text drops the focus to the page
B.key(d.body, 'Escape');
ok(!d.getElementById('italiano-panel'), 'Escape closes it with the focus on the page, not only inside the sheet');
B.key(d.body, 'Escape');
ok(B.errors.length === 0, 'a second Escape, with it closed, does nothing');

// ---- The map row's count stays with its name ----
const en = d.querySelector('.map-row[data-topic="tempo"] .map-en');
ok(en && en.querySelector('.map-n') && en.querySelector('.map-n').textContent === ` · ${ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length")}`,
   'the row\'s count is a span of its own (it wraps as one, never leaving "·" behind)');

// ---- Al contrario: the taps follow the hand ----
ev("applySubject('mipiace'); showSetup();");
const tap = v => d.querySelector(`#mp-choose [data-mpg="lemma"][data-mpk="${v}"]`).click();
const on = () => [...d.querySelectorAll('#mp-choose [data-mpg][aria-pressed="true"]')].map(b => b.dataset.mpk).join();
tap('piacere');
tap('mancare');
let h = hand();
ok(h.length === 2 && /piacere/.test(h[0]) && /mancare/.test(h[1]) && !h.some(x => /Parole scelte/.test(x)),
   `two verbs tapped: a card each, the newest last (${h.join(' / ')})`);
d.querySelector('#hand-fan [data-section="mipiace"][data-hand-remove="piacere"]').click();
ok(on() === 'mancare' && hand().length === 1 && /mancare/.test(hand()[0]), `✕ on a verb's card untaps it (${on()})`);
d.querySelector('[data-deck-clear]').click();
ok(on() === '' && hand().length === 0, 'clear untaps everything');
tap('servire');
h = hand();
ok(h.length === 1 && /servire/.test(h[0]) && ev('selectedNouns.size') === ev("MIPIACE_THEMES.find(t => t.key === 'servire').nouns.length"),
   `after a clear, a tap gives that verb's card, not loose sentences (${h.join(' / ')})`);
// From another section, the ✕ still untaps it
ev("applySubject('nouns'); showSetup();");
d.querySelector('#hand-fan [data-section="mipiace"][data-hand-remove="servire"]').click();
ok(!ev("mpFacet.lemma.has('servire')"), 'a ✕ from another section untaps it too');
ev("applySubject('mipiace'); showSetup();");
ok(on() === '' && hand().length === 0, 'back in Al contrario, nothing tapped, nothing in hand');
// A tap that no longer matches the hand (a sentence taken out by hand) lets go of the taps
tap('piacere');
ev("selectedNouns.delete([...selectedNouns][0]); mpFacetFollow(null);");
ok(on() === '', 'taps that no longer match the hand are let go');
ev('clearHand(); updateReadout();');

// ---- The CSS fixes (jsdom applies no media queries: read the rules) ----
const rules = [...d.styleSheets].flatMap(sh => [...sh.cssRules]);
const inMedia = (re, sel) => rules.filter(r => r.media && re.test(r.media.mediaText) || r.conditionText && re.test(r.conditionText))
  .flatMap(r => [...r.cssRules]).find(r => r.selectorText && r.selectorText.replace(/\s+/g, ' ') === sel);
const narrow = inMedia(/max-width: 730px/, '.head-more-panel');
ok(narrow && narrow.style.left === '-8px' && narrow.style.right === 'auto', 'a narrow heading: the key\'s ⓘ panel opens rightwards, on screen');
const tiny = inMedia(/max-width: 380px/, '.head-key .head-more-panel');
ok(tiny && tiny.style.left === '-8px', 'and where the key folds to ⓘ key (a container query)');
const sub = inMedia(/max-width: 600px/, '.it-head .it-sub');
ok(sub && sub.style.order === '1' && sub.style.getPropertyValue('flex-basis') === '100%', 'a phone: Il mio italiano\'s subtitle goes under the title and ×, not squeezed between');

ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings');
done();
