// A saved word association stands out (Dec 2026, Nassim: "it should be more visible on the card"):
// it sits in a box right under the answer, above the note — not at the foot. With none saved,
// '+ Add a word association' waits at the foot; once saved it moves up. Gira's reveal shows it too.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev, key, errors } = B;
const before = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & B.w.Node.DOCUMENT_POSITION_FOLLOWING));

ev("selectedNouns = new Set(['pane']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'il pane'; d.getElementById('submit').click();
const hook = () => d.getElementById('assoc'), foot = () => d.getElementById('assoc-foot');
ok(hook().innerHTML === '' && foot().contains(d.getElementById('assoc-edit')), 'none saved: the hook is empty and "+ Add a word association" is at the foot');

d.getElementById('assoc-edit').click();
d.getElementById('assoc-input').value = 'companion'; key(d.getElementById('assoc-input'), 'Enter');
const text = d.querySelector('.assoc-text');
ok(text && hook().classList.contains('assoc-hook') && hook().contains(text) && foot().innerHTML === '', 'saved: it moves up into the hook, and the foot empties');
ok(before(d.querySelector('.feedback-body > strong:last-of-type'), hook()) && before(hook(), d.querySelector('.feedback-note')), 'the hook sits under the answer and above the note');

d.getElementById('assoc-edit').click();
ok(hook().contains(d.getElementById('assoc-input')) && d.getElementById('assoc-input').value === 'companion', 'editing happens in place, in the hook');
key(d.getElementById('assoc-input'), 'Escape');

key(d.body, 'Enter');   // on to the end of the round
d.getElementById('play-again').click();
ev("setAnswerMode('turn')");
d.getElementById('gira-turn').click();
ok(d.querySelector('.feedback.gira .assoc-hook .assoc-text')?.textContent === 'companion', 'Gira: the association shows when the card turns');
ok(errors.length === 0, 'no runtime errors');
done();
