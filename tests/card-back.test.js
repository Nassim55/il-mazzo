// The card's back as an index card (Dec 2026, Nassim chose B3a·1 of the canvas "Il Mazzo — the card's back, redesigned",
// KYD4LK6SF4o21FhKa54Pou): the verdict over the answer; a wrong typed answer marked inside the answer
// (right letters in plain ink, wrong ones terracotta, what you typed above); the word's journey; then labelled lines —
// associazione, nota — the note folding to a line on a phone (since Dec 2026, Nassim: the example sits in the nota, under
// the note, not on an esempio line of its own). Centred since Dec 2026
// (Nassim, from mock-ups of each kind of back): no box round the journey, a right answer in ink with its verdict only
// read out, each line under a centred subtitle, a faint rule between every section, the association styled like the rest.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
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
   'the head: ✓ Corretto (read out, not shown), the answer large under it');
ok(/✓ Corretto — la finestra/.test(fbText()) && q('#feedback.correct .fb-dash'), 'the words still read ✓ Corretto — la finestra (the dash kept, set apart)');
ok((q('.fb-head > .speak-btn') && !q('.fb-word .speak-btn')) || !ev('chosenVoice()'), 'the speaker is a seal on the head\'s rule, not beside the answer (Dec 2026), so the word sits on the true centre');
const journey = q('#feedback .origin.journey');
ok(journey && before(q('.fb-head'), journey) && before(journey, q('.fb-lines')), 'the journey comes under the head, before the lines');
ok(journey.querySelector('.origin-road > .origin-stop .origin-seal') && journey.querySelector('.origin-road > .origin-arrow') && journey.querySelector('.origin-road > .origin-it i')?.textContent === 'la finestra',
   'the journey (Dec 11 2026, G1): the seal where the word began, an arrow, and the Italian word, on one road');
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
ok(q('.fb-verdict').textContent === '✗ Not quite' && q('.fb-rest.vh') && /Not quite — the phrase is fuori/.test(fbText()), 'the verdict alone over the answer; “the phrase is” only read out');
const exLine = q('.feedback-example')?.closest('.fb-line');
ok(exLine && exLine.querySelector('.fb-lbl').textContent === 'nota' && exLine.classList.contains('fold'), 'the example sits in the nota line');
ok([...exLine.children].map(c => c.className.split(' ')[0]).join() === 'fb-lbl,feedback-note' && exLine.querySelector('.feedback-note').lastElementChild === q('.feedback-example'),
   'run on at the end of the note (Nassim: no gap under it)');
const runOn = [...d.styleSheets].flatMap(sh => [...sh.cssRules]).find(r => r.selectorText && r.selectorText.split(',').map(x => x.trim()).includes('.card .feedback .fb-line .feedback-note > .feedback-example .ex-en'));
ok(runOn && runOn.style.getPropertyValue('display') === 'inline' && runOn.selectorText.split(',').length === 3,
   `inline, the example and its two parts: one paragraph, the note then the example (${runOn && runOn.selectorText})`);
ok(![...d.querySelectorAll('.card .fb-lbl')].some(l => l.textContent === 'esempio'), 'and there is no esempio line');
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
ok(q('.fb-rest.says') && /casa is feminine/.test(q('.fb-rest.says').textContent), 'the verdict keeps what helps: casa is feminine');

// too far off: not marked, what you wrote is shown instead
play('nouns', 'finestra', 'xyzzy pottery');
ok(!q('.fb-answer.marked') && q('.fb-wrote') && !q('.fb-wrote').classList.contains('vh'), 'an answer far off: no marks, “you wrote …” shown');
// a skip: nothing typed, nothing marked
play('nouns', 'finestra', null);
ok(q('.fb-verdict')?.textContent === 'Skipped' && !q('.fb-answer.marked') && !q('.fb-wrote'), 'a skip: Skipped over the answer, nothing marked');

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

// ---- what the card asked, under the answer (Dec 22 2026, Nassim: Mescola keeps the top-left corner, so the question left it) ----
const askedLine = () => q('#feedback .fb-word > .fb-q');
const shown = el => B.w.getComputedStyle(el).display !== 'none';
for (const [subj, key, typed, how] of [['nouns', 'finestra', 'la finestra', 'right'], ['nouns', 'finestra', 'la finestre', 'a near miss'], ['nouns', 'finestra', null, 'a skip'], ['avverbi', 'poi', 'poi', 'an English hint']]) {
  play(subj, key, typed);
  ok(askedLine() && askedLine() === q('.fb-word').lastElementChild && before(q('.fb-answer'), askedLine()) && askedLine().textContent === d.getElementById('prompt').textContent && !shown(d.getElementById('prompt')),
     `${how}: ${askedLine() && askedLine().textContent} under ${q('.fb-answer').textContent}, and not in the corner as well`);
}
play('adjectives', ev('ADJ_ITEMS[0].noun'), 'xyz');
ok(askedLine() === q('.fb-word').lastElementChild && d.querySelectorAll('#feedback .fb-q').length === 1, 'an adjective: once, after its cue');
ev("window.MAZZO_INFINITIVE_FIRST = false");
play('presente', 'parlare', 'xyz');
ok(q('.fb-word .pron') && before(q('.fb-word .pron'), askedLine()) && askedLine().textContent === d.getElementById('prompt').textContent, 'a verb: its pronunciation right under it, then the English');
ev("direction = 'it-en'");
play('nouns', 'finestra', 'the windoe');
ok(askedLine().textContent === 'la finestra' && q('.fb-answer').textContent === 'the window', 'Italian → English: the Italian you were asked, under the English');
d.getElementById('override-btn').click();
ok(askedLine()?.textContent === 'la finestra' && d.querySelectorAll('#feedback .fb-q').length === 1, 'still there, once, after I was right');
ev("showSetup(); clearHand(); selectedNouns = new Set(['finestra']); updateReadout(); direction = 'listen'");   // after the setup page, which turns listening off where there's no Italian voice (here)
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'la finestra';
d.getElementById('submit').click();
ok(ev('direction') === 'listen' && q('#feedback.correct'), 'a listening round, answered');
ok(!askedLine() && !q('#feedback .listen-btn') && /the window/.test(q('.fb-meaning').textContent) && !shown(d.getElementById('prompt')), 'listening: no second play button, the meaning under the answer as before');
ev("showSetup(); direction = 'en-it'");
play('nouns', 'finestra', 'la finestra');   // an answered card stays up for what follows

// the marking itself
const marks = (r, t) => ev(`letterMarksHTML(${JSON.stringify(r)}, ${JSON.stringify(t)})`);
ok(marks('la città', 'la citta') === '' && /data-typed="e"[^>]*>à</.test(marks('la città', 'la citte')), 'an accent is never the mistake: citta is right; citte marks the à, e over it');
ok(!/lt (bad|miss)[^>]*>!/.test(marks('In bocca al lupo!', 'in bocca a lupo')) && /lt miss">l</.test(marks('In bocca al lupo!', 'in bocca a lupo')),
   'punctuation and capitals forgiven: In bocca al lupo! vs in bocca a lupo marks only the l');
ok(/data-typed="n"[^>]*>m</.test(marks('parliamo', 'noi parliano')) && !/noi/.test(marks('parliamo', 'noi parliano')), 'a subject pronoun before a bare verb form is left out: parliano → the n over the m');
ok(marks("l'arancia", 'larancia') === '', "a missing apostrophe is forgiven: nothing to mark");

// ---- the layout, centred (Dec 2026): jsdom draws nothing, so read the rules ----
const rules = [...d.styleSheets].flatMap(sh => [...sh.cssRules]).filter(r => r.selectorText);
const rule = sel => rules.find(r => r.selectorText === sel);
const prop = (sel, p) => rule(sel)?.style.getPropertyValue(p) || '';
ok(prop('.card .feedback .fb-head', 'display') === 'flex' && prop('.card .feedback .fb-head', 'flex-direction') === 'column'
   && prop('.card .feedback .fb-head', 'align-items') === 'center' && prop('.card .feedback .fb-word', 'justify-content') === 'center',
   'the head is centred: the verdict over the answer, the answer in the middle');
ok(prop('.card .feedback .fb-word .pron', 'flex-basis') === '100%' && prop('.card .feedback .fb-word .pron', 'text-align') === 'center'
   && !prop('.card .feedback .fb-word .pron', 'padding-bottom'), 'a verb\'s pronunciation on its own line, centred under the word (Dec 2026), not beside it');
ok(!prop('.card .feedback.correct .fb-answer', 'color') && prop('.card .feedback.correct .fb-verdict', 'clip-path') === 'inset(50%)',
   'a right answer stays in ink (no olive), and ✓ Corretto is kept only for screen readers');
ok(!prop('.card .feedback .origin', 'background') && !prop('.card .feedback .origin', 'background-color') && !prop('.card .feedback .origin', 'border')
   && prop('.card .feedback .origin', 'align-items') === 'center', 'the journey: centred, no tinted box');
ok(/var\(--seal\) \/ 2/.test(prop('.card .feedback .origin-arrow', 'margin-top')) && prop('.card .feedback .origin-it', 'align-items') === 'center'
   && /dashed/.test(prop('.card .feedback .origin-en', 'border-top')), 'the arrows on the seals\' centre line, ITALIAN centred over its word, the English under a dashed rule');
ok(/1px solid/.test(prop('.card .feedback .fb-line', 'border-top')) && prop('.card .feedback .fb-line', 'align-items') === 'center'
   && rules.some(r => /:not\(:has\(> \.origin\)\) > \.fb-lines > \.fb-line:first-child/.test(r.selectorText) && /^0(px)?$/.test(r.style.getPropertyValue('border-top'))),
   'a faint rule over every line, none straight under the head when there is no journey');
ok(parseFloat(prop('.card .feedback .fb-lbl', 'font-size')) > parseFloat(prop('.card .feedback .fb-line .feedback-note', 'font-size'))
   && prop('.card .feedback .fb-lbl', 'text-align') === 'center', 'each subtitle centred, a little larger than the text under it');
ok(!rules.some(r => /\.fb-line-assoc/.test(r.selectorText) && (r.style.getPropertyValue('background') || r.style.getPropertyValue('background-color')))
   && prop('.card .feedback .assoc-text', 'font-size') === prop('.card .feedback .fb-line .feedback-note', 'font-size'),
   'associazione like the rest: no gold band, its words the size of the note');

// ---- the foot fades while there's more below, and only then (Dec 16 2026, Nassim) ----
{
  const fb = d.getElementById('feedback');
  const geo = (h, c, top) => { for (const [k, v] of [['scrollHeight', h], ['clientHeight', c], ['scrollTop', top]]) Object.defineProperty(fb, k, { value: v, configurable: true }); };
  const scrolled = () => fb.dispatchEvent(new B.w.Event('scroll'));
  geo(600, 300, 0); scrolled();
  ok(!fb.classList.contains('hidden') && fb.classList.contains('scrolls'), 'more below: the foot fades');
  geo(600, 300, 120); scrolled();
  ok(fb.classList.contains('scrolls'), 'part way down: still');
  geo(600, 300, 300); scrolled();
  ok(!fb.classList.contains('scrolls'), 'at the end: no fade on the last lines');
  geo(300, 300, 0); B.w.dispatchEvent(new B.w.Event('resize'));
  ok(!fb.classList.contains('scrolls'), 'all of it in sight: no fade');
  ok(/var\(--fade-h\)/.test(prop('.card .feedback.scrolls', 'mask-image')) && prop('.card .feedback', '--fade-h') === '120px'
     && [...d.styleSheets].flatMap(sh => [...sh.cssRules]).some(m => m.media && m.media.mediaText.includes('600px')
          && [...m.cssRules].some(r => r.selectorText === '.card .feedback' && r.style.getPropertyValue('--fade-h') === '80px')),
     'a fade that shows: 120px, 80px on a phone (Dec 16 2026, was 48px)');
}

ok(errors.length === 0, 'no runtime errors');
done();
