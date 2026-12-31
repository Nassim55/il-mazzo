// Il mazzo in mano — the setup page's top, the same in every section that has one: your deck as
// a fanned hand of cards, one per whole topic (newest on top; how much of it you know; ✕ to take
// it out), single words on a card of their own, an empty slot saying what to do; beside it, the
// count, the toggles, Start, A spasso, and Settings & more (closed) with everything else.
const { boot, ok, done } = require('./harness');

for (const s of ['nouns', 'presente', 'participi', 'adjectives', 'avverbi', 'determiners', 'pronouns', 'prepositions', 'expressions']) {   // Dec 2026: Presente and Participi; Scrittura deleted
  const B = boot({ 'flipcards-subject': s });
  const d = B.d, hand = d.getElementById('hand'), foot = d.querySelector('.setup-foot');
  ok(hand && d.getElementById('hand-fan') && hand.querySelector('.hand-title').textContent === 'My hand' && hand.contains(d.getElementById('start-btn')) && hand.contains(d.getElementById('direction-toggle'))
     && foot && !d.getElementById('setup-more') && d.getElementById('table').contains(hand) && ['audio-row', 'setup-meta'].every(id => foot.contains(d.getElementById(id)))
     && !/Step 01/.test(d.getElementById('game-area').textContent) && B.errors.length === 0,
     `${s}: the hand — Il mazzo, the count, the direction, Start; Settings & more closed with the rest`);
}

let B = boot({ 'flipcards-subject': 'nouns' });
const fan = () => [...B.d.querySelectorAll('#hand-fan .hand-card')].map(c => c.classList.contains('hand-slot') ? 'slot' : c.classList.contains('hand-loose') ? `loose ${c.querySelector('.hand-n').textContent}` : c.classList.contains('hand-more') ? c.querySelector('.hand-name').textContent : c.dataset.topic);
const add = k => B.d.querySelector(`.map-row[data-topic="${k}"] .map-add`).click();
const nouns = k => B.ev(`NOUN_THEMES.find(t => t.key === '${k}').nouns`);
B.ev("selectedNouns.clear(); deckTopics = []; updateReadout();");
ok(fan().join() === 'slot' && B.d.querySelector('#hand-fan [data-hand-add]').textContent === '＋Add a topic' && B.d.querySelector('#hand-fan [data-hand-add]').title === 'Tap ＋ Add on a topic above' && B.d.getElementById('start-btn').disabled,
   'an empty hand: just the slot, a card to press (Add a topic, the hint as its tooltip); Start waits');
add('tempo'); add('animali');
ok(fan().join() === 'tempo,animali,slot' && B.d.getElementById('selected-count').textContent === String(B.ev('selectedNouns.size')), 'two topics from the map: two cards, newest on top, and the count');
const card = B.d.querySelector('#hand-fan .hand-card[data-topic="tempo"]');
ok(card.querySelector('.hand-n').textContent === String(nouns('tempo').length) && /% known/.test(card.querySelector('.hand-known').textContent) && card.querySelector('.hand-x'), 'a card: its size, how much of it you know, and ✕');
B.d.querySelector('#hand-fan [data-hand-remove="tempo"]').click();
ok(fan().join() === 'animali,slot' && !nouns('tempo').some(k => B.ev(`selectedNouns.has('${k}')`)), '✕ takes the topic out');
// No noun is in two topics since Dec 31 2026, but other sections' words can be: Natura is lent one of Tempo's here
B.ev("NOUN_THEMES.find(t => t.key === 'natura').nouns.push('primavera')");
add('tempo'); add('natura');
const shared = nouns('tempo').filter(k => nouns('natura').includes(k));
B.d.querySelector('#hand-fan [data-hand-remove="tempo"]').click();
ok(shared.length > 0 && shared.every(k => B.ev(`selectedNouns.has('${k}')`)) && fan().includes('natura'), `…keeping the words another topic in the hand also has (${shared.join(', ')}): Natura stays whole`);
B.ev("NOUN_THEMES.find(t => t.key === 'natura').nouns.pop(); selectedNouns.delete('primavera'); updateReadout();");
B.ev("selectedNouns.add('pane'); updateReadout();");
ok(fan().join().includes('loose 1'), 'a word picked on its own: a card of its own, Chosen words');
B.d.querySelector('#hand-fan [data-hand-remove="__loose"]').click();
ok(!B.ev("selectedNouns.has('pane')") && !fan().join().includes('loose'), '…and its ✕ takes the single words out');
B.ev("topicsIn(NOUN_THEMES.slice(0, 10).map(t => t.key)); updateReadout();");   // ten topics added, as the map's ＋ Add does
ok(B.d.querySelectorAll('#hand-fan .hand-card:not(.hand-slot):not(.hand-more):not(.hand-loose)').length === 7 && B.d.querySelector('#hand-fan .hand-more'), 'past seven topics, the oldest fold into a +N card');
B.d.querySelector('#hand [data-deck-clear]').click();
ok(B.ev('selectedNouns.size') === 0 && fan().join() === 'slot', 'clear: an empty hand');
add('corpo');
B.d.getElementById('start-btn').click();
ok(B.d.querySelector('.container').dataset.view === 'game' && B.ev('deck.length') === nouns('corpo').length, 'Start plays the hand');

// ---- The verbs in bands by frequency; the direction is the hand's too ----
B = boot({ 'flipcards-subject': 'verbs' });
B.ev("selectedNouns.clear(); deckTopics = []; topicsIn(['freq1']); updateReadout();");   // the 50 most common, as their ＋ Add does
const vfan = [...B.d.querySelectorAll('#hand-fan .hand-card[data-topic]')].map(c => c.dataset.topic);
ok(vfan.join() === 'freq1' && B.d.querySelector('#hand-fan [data-topic="freq1"] .hand-name').textContent === '1–50', `the 50 most common verbs in the hand: one card, 1–50 (${vfan.join(', ')})`);
B.d.querySelector('#direction-toggle [data-direction="it-en"]').click();
ok(B.ev('direction') === 'it-en' && /English → Italian/.test(B.d.querySelector('#noun-map .map-dir').textContent), 'IT → EN from the hand: the direction changes, the map keeps reading English → Italian (its % is that way only)');
B = boot({ 'flipcards-subject': 'expressions' });
B.ev("selectedNouns.clear(); updateReadout();");
B.d.querySelector('.map-row[data-topic="saluti"] .map-add').click();
ok(B.d.querySelectorAll('#hand-fan .hand-card[data-topic]').length === 1 && B.d.querySelector('#hand-fan [data-hand-add]').title === 'Tap ＋ Add on a topic above', 'Expressions: ＋ Add puts a group of phrases in the hand');
ok(B.errors.length === 0, 'no errors along the way');
// ---- The fan (Nov 2026): a hovered card can come to the top; + Add stands apart ----
{
  const H = boot({ 'flipcards-subject': 'determiners' });
  H.ev("clearHand(); topicsIn(['mio', 'tuo', 'suo']); updateReadout();");
  const fanCards = [...H.d.querySelectorAll('#hand-fan .hand-card:not(.hand-slot)')], slot = H.d.querySelector('#hand-fan .hand-slot');
  ok(fanCards.length === 3 && fanCards.every((c, i) => !c.style.zIndex && c.style.getPropertyValue('--z').trim() === String(i + 1)),
     'the cards stack by --z, not an inline z-index — so a card hovered or focused can come to the top');
  ok(slot && slot.style.getPropertyValue('--rot').trim() === '0.0deg' && slot.style.getPropertyValue('--z').trim() === '0'
     && fanCards[0].style.getPropertyValue('--rot').trim() === '-7.0deg' && fanCards[2].style.getPropertyValue('--rot').trim() === '7.0deg',
     '+ Add stands upright, out of the fan: only the cards tilt, from -7° to 7°');
  ok(H.errors.length === 0, 'no errors');
}
done();
