// Glitches on the setup page (Dec 2026, Nassim: "a bit buggy" — found by playing with it): one word or card said
// in the singular; Escape closes Il mio italiano wherever the focus went; a backwards verb's topic follows the hand
// (a clear or a ✕ takes it out, and the next ＋ Add gives its card, not loose sentences) and a new one lands last in the fan like any other; the map row's count wraps with it; the key's ⓘ panel opens rightwards where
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

// ---- Pronouns: the backwards verbs' topics follow the hand ----
ev("applySubject('pronouns'); showSetup();");
const redraw = () => ev("document.getElementById('noun-map').innerHTML = nounMapInner()");
const tap = v => { d.querySelector(`.map-row[data-topic="${v}"] .map-add`).click(); redraw(); };
const on = () => { redraw(); return [...d.querySelectorAll('.map-row')].filter(r => r.querySelector('.map-add.in')).map(r => r.dataset.topic).join(); };
tap('piacere');
tap('mancare');
let h = hand();
ok(h.length === 2 && /Piacere/.test(h[0]) && /Mancare/.test(h[1]) && !h.some(x => /Parole scelte/.test(x)), `two verbs added: a card each, the newest last (${h.join(' / ')})`);
d.querySelector('#hand-fan [data-section="pronouns"][data-hand-remove="piacere"]').click();
ok(on() === 'mancare' && hand().length === 1 && /Mancare/.test(hand()[0]), `✕ on a verb's card takes its topic out (${on()})`);
d.querySelector('[data-deck-clear]').click();
ok(on() === '' && hand().length === 0, 'clear takes everything out');
tap('servire-bastare');
h = hand();
ok(h.length === 1 && /Servire, bastare/.test(h[0]) && ev('selectedNouns.size') === 16, `after a clear, ＋ Add gives that topic's card, not loose sentences (${h.join(' / ')})`);
ev("applySubject('nouns'); showSetup();");   // from another section, the ✕ still takes it out
d.querySelector('#hand-fan [data-section="pronouns"][data-hand-remove="servire-bastare"]').click();
ev("applySubject('pronouns'); showSetup();");
ok(on() === '' && hand().length === 0, 'a ✕ from another section: back in Pronouns, nothing in hand');
ev('clearHand(); updateReadout();');

// ---- The round's score, count and dots stay in the round (Dec 24 2026: a rule cut short with the round's menu left them on
// every section's page, over A spasso's heading and in the reader, and made a phone's page wider than its screen) ----
const box = d.getElementById('container'), was = box.dataset.view, shownIn = v => { box.dataset.view = v; return ['.stats', '#dots-bar'].filter(s => w.getComputedStyle(box.querySelector(s)).display !== 'none'); };
for (const v of ['setup', 'racconto', 'passive']) { const out = shownIn(v); ok(out.length === 0, `no score, count or dots in the ${v} view (${out.join(', ') || 'none'})`); }
ok(shownIn('game').length === 2, 'a round has both');
box.dataset.view = was;

// ---- The CSS fixes (jsdom applies no media queries: read the rules) ----
const rules = [...d.styleSheets].flatMap(sh => [...sh.cssRules]);
const inMedia = (re, sel) => rules.filter(r => r.media && re.test(r.media.mediaText) || r.conditionText && re.test(r.conditionText))
  .flatMap(r => [...r.cssRules]).find(r => r.selectorText && r.selectorText.replace(/\s+/g, ' ') === sel);
const tiny = inMedia(/max-width: 380px/, '.head-key .head-more-panel');
ok(tiny && tiny.style.left === '-8px' && tiny.style.right === 'auto', 'where the key folds to ⓘ key (a container query), its panel opens rightwards, on screen');
const sub = inMedia(/max-width: 600px/, '.it-head .it-sub');
ok(sub && sub.style.order === '1' && sub.style.getPropertyValue('flex-basis') === '100%', 'a phone: Il mio italiano\'s subtitle goes under the title and ×, not squeezed between');

ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings');
done();
