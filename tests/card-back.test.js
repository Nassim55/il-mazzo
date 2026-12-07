// The card's back as an index card (Dec 2026, Nassim chose B3a·1 of the canvas "Il Mazzo — the card's back, redesigned",
// KYD4LK6SF4o21FhKa54Pou): the verdict in the margin beside the answer; a wrong typed answer marked inside the answer
// (right letters in plain ink, wrong ones terracotta, what you typed above); the word's journey; then labelled lines —
// associazione, esempio, nota — the example and the note folding to a line each on a phone.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns', 'mazzo-answer-mode': 'type' });
const { d, ev, errors } = B;
const q = s => d.querySelector(s);
const before = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & B.w.Node.DOCUMENT_POSITION_FOLLOWING));
const play = (subj, key, typed) => {
  ev(`showSetup(); applySubject(${JSON.stringify(subj)}); clearHand(); selectedNouns = new Set([${JSON.stringify(key)}]); updateReadout();`);
  d.getElementById('start-btn').click();
  if (typed === null) d.getElementById('skip-btn').click();
  else { d.getElementById('answer').value = typed; d.getElementById('submit').click(); }
};
const fbText = () => d.getElementById('feedback').textContent;

// ---- a right answer: the layout ----
play('nouns', 'finestra', 'la finestra');
ok(q('#feedback .fb-head > .fb-status .fb-verdict')?.textContent === '✓ Corretto' && q('.fb-head > .fb-word > .fb-answer')?.textContent === 'la finestra',
   'the head: ✓ Corretto in the margin, the answer large beside it');
ok(/✓ Corretto — la finestra/.test(fbText()) && q('#feedback.correct .fb-dash'), 'the words still read ✓ Corretto — la finestra (the dash kept, set apart)');
ok(q('.fb-word .speak-btn') || !ev('chosenVoice()'), 'the speaker sits by the answer');
const journey = q('#feedback .origin.journey');
ok(journey && before(q('.fb-head'), journey) && before(journey, q('.fb-lines')), 'the journey comes under the head, before the lines');
ok(journey.querySelector('.origin-src .origin-seal') && journey.querySelector('.origin-fork') && journey.querySelector('.origin-road i')?.textContent === 'la finestra',
   'the journey: the seal where the word began, the fork, and the road to the Italian word');
const lines = [...d.querySelectorAll('#feedback .fb-line')].map(l => l.querySelector('.fb-lbl').textContent);
ok(lines.includes('nota') && lines.includes('associazione'), `labelled lines: ${lines.join(', ')}`);
ok(q('.fb-line.fold .feedback-note') && !q('.fb-line.fold #assoc'), 'the note folds on a phone; the association never does');
ok(!q('.fb-answer.marked') && !q('#feedback .fb-wrote'), 'a right answer: nothing marked, nothing crossed out');

// ---- a wrong answer, nearly right: the letters marked inside the answer ----
play('avverbi', 'fuori', 'fuora');
const ans = q('.fb-answer');
ok(ans.classList.contains('marked') && ans.textContent === 'fuori', 'fuora: the answer is marked, and still reads fuori');
const bad = ans.querySelector('.lt.bad');
ok(bad && bad.textContent === 'i' && bad.dataset.typed === 'a' && ans.querySelector('.lt.ok')?.textContent === 'fuor', 'fuor right, the i wrong — you typed a');
ok(q('.fb-wrote.vh') && /you wrote fuora/.test(q('.fb-wrote').textContent), '“you wrote fuora” stays for screen readers, out of sight');
ok(q('.fb-verdict').textContent === '✗ Not quite' && q('.fb-rest.vh') && /Not quite — the phrase is fuori/.test(fbText()), 'the verdict alone in the margin; “the phrase is” only read out');
const exLine = q('.feedback-example')?.closest('.fb-line');
ok(exLine && exLine.querySelector('.fb-lbl').textContent === 'esempio' && exLine.classList.contains('fold'), 'the example on a line of its own, labelled esempio');
exLine.click();
ok(exLine.classList.contains('open'), 'a tap opens a folded line');
exLine.click();
ok(!exLine.classList.contains('open'), 'and closes it');

play('avverbi', 'fuori', 'fori');
ok(q('.fb-answer .lt.miss')?.textContent === 'u' && q('.fb-answer').textContent === 'fuori', 'fori: the u you left out is marked');
play('avverbi', 'fuori', 'fuuori');
ok(q('.fb-answer .lt.extra')?.dataset.typed === 'u' && q('.fb-answer').textContent === 'fuori', 'fuuori: the extra u is marked, the answer unchanged');

// a swapped article is marked whole; the margin says why
play('nouns', 'casa', 'il casa');
const art = q('.fb-answer .lt.bad.word');
ok(art && art.textContent === 'la' && art.dataset.typed === 'il' && q('.fb-answer').textContent === 'la casa', 'il casa: the article marked whole, il over la');
ok(q('.fb-rest.says') && /casa is feminine/.test(q('.fb-rest.says').textContent), 'the margin keeps what helps: casa is feminine');

// too far off: not marked, what you wrote is shown instead
play('nouns', 'finestra', 'xyzzy pottery');
ok(!q('.fb-answer.marked') && q('.fb-wrote') && !q('.fb-wrote').classList.contains('vh'), 'an answer far off: no marks, “you wrote …” shown');
// a skip: nothing typed, nothing marked
play('nouns', 'finestra', null);
ok(q('.fb-verdict')?.textContent === 'Skipped' && !q('.fb-answer.marked') && !q('.fb-wrote'), 'a skip: Skipped in the margin, nothing marked');

// Participi: the helper swapped, marked whole
play('participi', 'andare-pp', 'ho andato');
ok(q('.fb-answer .lt.bad.word')?.dataset.typed === 'ho' && q('.fb-answer .lt.bad.word').textContent === 'sono', 'ho andato: sono marked whole, ho over it');
ok(q('.pp-why')?.closest('.fb-line')?.querySelector('.fb-lbl')?.textContent === 'perché', 'the why on its own line, perché');

// Italian → English: synonyms abound, so never marked; I was right still works
ev("direction = 'it-en'");
play('nouns', 'finestra', 'the windoe');
ok(!q('.fb-answer.marked') && q('.fb-wrote') && q('.fb-sub .override-btn'), 'Italian → English: not marked; you wrote and I was right under the answer');
d.getElementById('override-btn').click();
ok(q('.fb-verdict')?.textContent === '✓ Counted as correct' && q('.fb-answer')?.textContent === 'the window' && q('.fb-lines'), 'I was right: the back laid out again, counted as correct');
ev("direction = 'en-it'");

// Gira: no verdict, the answer and the rest as always
ev("showSetup(); applySubject('nouns'); clearHand(); selectedNouns = new Set(['finestra']); updateReadout(); setAnswerMode('turn');");
d.getElementById('start-btn').click();
d.getElementById('gira-turn').click();
ok(q('.feedback.gira .fb-head .gira-answer.fb-answer')?.textContent === 'la finestra' && q('.feedback.gira .fb-status')?.textContent === '' && q('.feedback.gira .origin.journey'),
   'Gira: the answer in the head, an empty margin, the journey');
ev("setAnswerMode('type')");

// the marking itself
const marks = (r, t) => ev(`letterMarksHTML(${JSON.stringify(r)}, ${JSON.stringify(t)})`);
ok(marks('la città', 'la citta') === '' && /data-typed="e"[^>]*>à</.test(marks('la città', 'la citte')), 'an accent is never the mistake: citta is right; citte marks the à, e over it');
ok(!/lt (bad|miss)[^>]*>!/.test(marks('In bocca al lupo!', 'in bocca a lupo')) && /lt miss">l</.test(marks('In bocca al lupo!', 'in bocca a lupo')),
   'punctuation and capitals forgiven: In bocca al lupo! vs in bocca a lupo marks only the l');
ok(/data-typed="n"[^>]*>m</.test(marks('parliamo', 'noi parliano')) && !/noi/.test(marks('parliamo', 'noi parliano')), 'a subject pronoun before a bare verb form is left out: parliano → the n over the m');
ok(marks("l'arancia", 'larancia') === '', "a missing apostrophe is forgiven: nothing to mark");

ok(errors.length === 0, 'no runtime errors');
done();
