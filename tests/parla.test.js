// Parla: say the answer. A stand-in recogniser replaces the browser's (there is no
// microphone here): it records how it was set up and lets the test deliver what was "heard".
const { boot, ok, done } = require('./harness');

let recs = [];
const withMic = w => {
  const mine = recs;   // this window's own: an earlier one, its microphone still on, goes on listening behind it
  w.SpeechRecognition = class {
    constructor() { mine.push(this); this.started = false; this.aborted = false; this.processLocally = false; }
    start() { this.started = true; }
    stop() { if (this.onend) this.onend(); }
    abort() { this.aborted = true; }
  };
  w.cancelledSpeech = 0;
  w.speechSynthesis = { speaking: true, cancel() { w.cancelledSpeech++; this.speaking = false; }, speak() {}, getVoices() { return []; }, addEventListener() {} };
  w.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
};
const last = () => recs[recs.length - 1];
const say = (alts, final = true) => last().onresult({ results: [Object.assign(alts.map(t => ({ transcript: t })), { isFinal: final })] });
const until = async (f, ms = 4000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise(r => setTimeout(r, 10)); return !!f(); };
const again = was => until(() => last() !== was && last().started);   // it listens again by itself: a new recogniser, no press
const quiet = () => new Promise(r => setTimeout(r, 400));   // well past the wait before it would listen again
const round = (subj, keys, dir = 'en-it', mic = true) => {
  recs = [];
  const B = boot({ 'flipcards-subject': subj }, mic ? withMic : null);
  B.ev(`direction = ${JSON.stringify(dir)}; selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`);
  B.d.getElementById('start-btn').click();
  B.flush = () => new Promise(r => B.w.setTimeout(r, 5));   // the button settles just after a card is drawn
  return B;
};

(async () => {
  // ---- Only where the browser can listen ----
  let B = round('nouns', ['casa'], 'en-it', false);
  await B.flush();
  ok(B.d.getElementById('mic-btn').hidden, 'no speech recognition in the browser (Firefox, say): no Parla button');

  // ---- Saying it right ----
  B = round('nouns', ['casa', 'pane']);
  await B.flush();
  const { d, ev } = B, mic = () => d.getElementById('mic-btn');
  ok(!mic().hidden && !!mic().querySelector('svg.mic-icon') && /^Speak/.test(mic().getAttribute('aria-label')) && mic().parentElement.id === 'answer-wrap'
     && mic().previousElementSibling.id === 'answer' && d.getElementById('answer-wrap').classList.contains('has-mic'), 'on an English card, a microphone inside the answer box (at its right edge)');
  const c0 = ev('deck[0]'), s0 = ev(`JSON.stringify(stats[${JSON.stringify(c0.noun)}] || null)`);
  mic().click(); await B.flush();
  ok(last().started && last().lang === 'it-IT' && last().maxAlternatives === 5 && last().interimResults === true && mic().classList.contains('listening') && mic().getAttribute('aria-pressed') === 'true'
     && /Listening — say it in Italian/.test(d.getElementById('speak-hint').textContent), 'pressed: it listens in Italian, for up to five guesses, showing words as they come ("Listening — say it in Italian")');
  ok(B.w.cancelledSpeech === 1, 'and the app stops speaking first, so it never hears itself');
  say(['la ca'], false);
  ok(d.getElementById('answer').value === 'la ca' && d.getElementById('answer').classList.contains('interim'), 'words appear in the box as you speak');
  say(['la cosa', c0.italian.toUpperCase()]);
  ok(d.getElementById('feedback').classList.contains('correct') && /Said aloud/.test(d.getElementById('feedback').textContent)
     && ev(`JSON.stringify(stats[${JSON.stringify(c0.noun)}])`) === '{"seen":1,"wrong":0}' && s0 === 'null', 'any of its guesses right (checked as leniently as typing): a right answer, marked Said aloud');
  await B.flush();
  const r0 = last();
  ok(mic().hidden, 'once the answer is out, there is nothing to say: the button steps aside');

  // ---- A mishearing marks nothing ----
  d.getElementById('submit').click();   // Avanti
  await B.flush();
  const c1 = ev('deck[1]'), st1 = ev(`JSON.stringify(stats[${JSON.stringify(c1.noun)}] || null)`);
  ok(!mic().hidden && await again(r0) && mic().classList.contains('listening'), 'the next card: the microphone is still on, and listens again with no press');
  const r1st = last();
  say(['qualcosa', 'qualche cosa']);
  ok(!ev('answered') && d.getElementById('feedback').classList.contains('hidden') && d.getElementById('answer').value === 'qualcosa'
     && /Heard “qualcosa” — say it again, fix it, or press Check/.test(d.getElementById('speak-hint').textContent) && ev(`JSON.stringify(stats[${JSON.stringify(c1.noun)}] || null)`) === st1,
     'no guess right: nothing is marked — what was heard stays in the box, to say again, fix, or check');
  ok(await again(r1st) && /Heard “qualcosa”/.test(d.getElementById('speak-hint').textContent), '…and it listens again by itself, what it heard still said under the box');
  const r2nd = last();
  d.getElementById('submit').click();
  ok(r2nd.aborted, 'an answer checked by hand ends that listening: the rest of a phrase never lands on the retype');
  ok(d.getElementById('submit').textContent === 'Write it again →' && ev(`stats[${JSON.stringify(c1.noun)}].wrong`) === 1, 'checked by choice, it counts like any answer (and asks for the retype)');
  await B.flush();
  ok(!mic().hidden && await again(r2nd), 'the retype can be said too, with no press');
  say([c1.italian]);
  ok(ev('index') === 2 && ev(`stats[${JSON.stringify(c1.noun)}].wrong`) === 1, 'saying it right moves on — the retype still changes nothing');

  // ---- Listening in Italian, and a reply that came back in English ----
  B = round('nouns', ['casa']);
  await B.flush();
  const pageLang0 = B.d.documentElement.lang;
  B.d.getElementById('mic-btn').click(); await B.flush();
  ok(last().lang === 'it-IT' && B.d.documentElement.lang === 'it-IT', 'while listening the page itself is Italian too (the fallback for a recogniser that skips its own language)');
  say(['Young John', 'young jon']);
  ok(B.d.documentElement.lang === pageLang0 && !B.ev('answered')
     && /came back in English/.test(B.d.getElementById('speak-hint').textContent) && /In Chrome, add Italian under Settings → Languages/.test(B.d.getElementById('speak-hint').textContent),
     'a reply in English ("Young John" for il giorno) says so, with the fix for this browser (Chrome: Settings → Languages) — and the page language is put back');
  await again(last());
  say(['la cassa']);
  ok(/Heard “la cassa” — say it again/.test(B.d.getElementById('speak-hint').textContent), 'an Italian mishearing still just asks to say it again');

  // ---- Safari gets Safari's fix ----
  recs = [];
  B = boot({ 'flipcards-subject': 'nouns' }, w => { withMic(w); Object.defineProperty(w.navigator, 'userAgent', { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15' }); });
  B.ev("selectedNouns = new Set(['casa']); updateReadout();"); B.d.getElementById('start-btn').click();
  B.flush = () => new Promise(r => B.w.setTimeout(r, 5));
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  say(['Young John']);
  ok(/In Safari, add Italian under System Settings → Keyboard → Dictation → Languages/.test(B.d.getElementById('speak-hint').textContent), "…and in Safari, Safari's fix (System Settings → Keyboard → Dictation)");

  // ---- Italian on the device, where the browser has it ----
  const onDevice = (status, installs) => w => {
    withMic(w);
    w.SpeechRecognition.available = async opts => { w.askedFor = opts; return status; };
    w.SpeechRecognition.install = opts => { w.installed = opts; return installs; };
  };
  const fresh = setup => {
    recs = [];
    const X = boot({ 'flipcards-subject': 'nouns' }, setup);
    X.ev("selectedNouns = new Set(['casa', 'pane']); updateReadout();"); X.d.getElementById('start-btn').click();
    X.flush = () => new Promise(r => X.w.setTimeout(r, 5));
    return X;
  };
  B = fresh(onDevice('available'));
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  ok(JSON.stringify(B.w.askedFor) === JSON.stringify({ langs: ['it-IT'], processLocally: true }) && last().processLocally === true && last().lang === 'it-IT',
     'where the browser has Italian on the device, it listens in Italian there (no room for an English pack)');
  let finishInstall;
  B = fresh(onDevice('downloadable', new Promise(r => { finishInstall = r; })));
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  ok(JSON.stringify(B.w.installed) === JSON.stringify({ langs: ['it-IT'], processLocally: true }) && last().processLocally === false && last().lang === 'it-IT',
     'where Italian can be downloaded: the download starts, and meanwhile it listens online, in Italian');
  finishInstall(true); await B.flush();
  const online = last();
  say(['qualcosa']);
  await again(online);
  ok(last().processLocally === true, 'once downloaded, it listens on the device');
  B = fresh(onDevice('available'));
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  const refused = last();
  refused.onerror({ error: 'language-not-supported' });
  ok(recs.length === 2 && last() !== refused && last().processLocally === false && last().started && B.d.getElementById('mic-btn').classList.contains('listening')
     && !/Couldn't/.test(B.d.getElementById('speak-hint').textContent), 'on-device refused: straight back to listening online, with nothing said');

  // ---- ⇧ Enter: say it without leaving the keyboard ----
  B = round('nouns', ['casa']);
  await B.flush();
  const shiftEnter = () => B.d.getElementById('answer').dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
  shiftEnter(); await B.flush();
  ok(recs.length === 1 && last().started && B.d.getElementById('mic-btn').classList.contains('listening') && !B.ev('answered'), '⇧ Enter starts listening (and checks nothing)');
  shiftEnter(); await B.flush();
  ok(last().aborted && !B.d.getElementById('mic-btn').classList.contains('listening'), '⇧ Enter again stops');
  B.d.getElementById('answer').dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  ok(recs.length === 1 && B.d.getElementById('answer').placeholder === 'type your answer first…', 'plain Enter is still Enter: on an empty box it asks for an answer');

  // ---- Errors ----
  B = round('nouns', ['casa', 'pane']);
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  const silent = last();
  silent.onerror({ error: 'no-speech' });
  ok(B.d.getElementById('mic-btn').getAttribute('aria-pressed') === 'true' && await again(silent), 'silence: the microphone stays on, and listens again');
  B.d.getElementById('mic-btn').click(); B.d.getElementById('mic-btn').click(); await B.flush();   // off, and on by a press
  last().onerror({ error: 'not-allowed' });
  await B.flush();
  ok(/microphone is blocked/.test(B.d.getElementById('speak-hint').textContent) && B.d.getElementById('mic-btn').hidden, 'a blocked microphone: says so, and the button goes for the session');

  // ---- Directions, shadowing, and listening stopped when it should be ----
  B = round('nouns', ['casa'], 'it-en');
  await B.flush();
  ok(B.d.getElementById('mic-btn').hidden, 'Italian → English: the answer is English, so no Parla');
  B = round('mipiace', ['mi-manca-l-italia'], 'listen');   // a sentence section (Scrittura was removed in Dec 2026)
  await B.flush();
  ok(!B.d.getElementById('mic-btn').hidden, 'Listen: hear it, then say it back — shadowing');
  B.d.getElementById('mic-btn').click(); await B.flush();
  say(["mi manca l'italia"]);
  ok(B.d.getElementById('feedback').classList.contains('correct'), '…a whole sentence, no capital or full stop needed');
  B = round('nouns', ['casa', 'pane']);
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  const r1 = last();
  B.d.getElementById('mic-btn').click(); await B.flush();
  ok(r1.aborted && !B.d.getElementById('mic-btn').classList.contains('listening') && B.d.getElementById('speak-hint').textContent === '', 'pressed again while listening: it stops');
  B.d.getElementById('mic-btn').click(); await B.flush();
  const r2 = last();
  ok(r2 !== r1, 'and pressed once more, it starts again');
  B.d.getElementById('answer').value = 'xyz'; B.d.getElementById('skip-btn').click();
  B.d.getElementById('answer').value = B.ev('deck[0].italian'); B.d.getElementById('submit').click();
  ok(r2.aborted, 'a new card stops any listening');
  B = round('prepositions', ['parlo-del-libro']);
  await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  const r3 = last();
  B.d.getElementById('chart-btn').click();
  ok(r3.aborted, 'so does opening the chart');
  await quiet();
  ok(last() === r3, '…and it waits while the chart is open');
  B.ev('closeChart()');
  ok(await again(r3), '…then listens again once it closes');

  // ---- On until it's pressed again (Dec 23 2026) ----
  B = round('nouns', ['casa', 'pane', 'libro']);
  await B.flush();
  const btn = () => B.d.getElementById('mic-btn'), box = () => B.d.getElementById('answer'), next = () => B.d.getElementById('submit').click();
  const type = t => { box().value = t; box().dispatchEvent(new B.w.Event('input', { bubbles: true })); };
  await quiet();
  ok(recs.length === 0, 'never pressed: it never listens');
  btn().click(); await B.flush();
  let r = last();
  r.onend();   // the browser ends a listening by itself (Chrome, after a silence)
  ok(btn().classList.contains('on') && btn().getAttribute('aria-pressed') === 'true' && await again(r), "a listening the browser ends by itself: the button stays lit and it's followed by another");
  r = last();
  btn().click();
  await quiet();
  ok(r.aborted && last() === r && !btn().classList.contains('on') && btn().getAttribute('aria-pressed') === 'false', 'pressed again: off, and it stays off');
  box().value = B.ev('deck[0].italian'); next(); next();   // right, then the next card
  await quiet();
  ok(B.ev('index') === 1 && last() === r, '…on the next card too');

  btn().click(); await B.flush();
  type('il p');
  say(['qualcosa'], false);
  const before = box().value;
  r = last();
  say(['qualcosa']);
  ok(before === 'il p' && box().value === 'il p' && !B.ev('answered') && await again(r), 'what you type is never written over by what it hears, on the way or at the end');
  r = last();
  say([B.ev('deck[1].italian')]);
  ok(B.ev('answered') && B.d.getElementById('feedback').classList.contains('correct'), '…though the right answer said still counts');
  await quiet();
  ok(last() === r, 'the answer out, it rests: nothing to say');
  next();
  ok(await again(r), 'and picks up on the next card');

  // Not while you're elsewhere
  const other = B.d.createElement('input'); other.type = 'text'; B.d.body.append(other); other.focus();
  r = last();
  say(['qualcosa']);
  await quiet();
  ok(box().value === '' && r.aborted && last() === r && B.d.activeElement === other, 'typing somewhere else (an association): what it hears is left alone, and the cursor stays put');
  other.remove(); box().focus();
  ok(await again(r), '…back at the answer, it listens again');
  let vis = 'hidden';
  Object.defineProperty(B.d, 'visibilityState', { configurable: true, get: () => vis });
  r = last();
  B.d.dispatchEvent(new B.w.Event('visibilitychange'));
  await quiet();
  ok(r.aborted && last() === r, 'the page out of sight: the microphone rests');
  vis = 'visible';
  ok(await again(r), '…and comes back with the page');

  // The end of the round, and another
  say([B.ev('deck[2].italian')]); r = last(); next();
  await quiet();
  ok(B.d.querySelector('.container').dataset.view === 'complete' && last() === r, 'the round over: it rests');
  B.d.getElementById('play-again').click();
  ok(await again(r) && btn().classList.contains('on'), 'another round: still on');

  // A browser that won't start without a press; one that ends at once, every time
  last().onerror({ error: 'not-allowed' });
  ok(!btn().hidden && !btn().classList.contains('on') && /press it to go on/.test(B.d.getElementById('speak-hint').textContent), 'refused without a press: it turns off and says so, and the button is still there to press');
  btn().click(); await B.flush();
  const n = recs.length;
  for (let i = 0; i < 5; i++) { r = last(); r.onend(); if (i < 4) await again(r); }
  await quiet();
  ok(recs.length === n + 4 && !btn().classList.contains('on') && /Couldn't listen just now/.test(B.d.getElementById('speak-hint').textContent), 'ending as soon as it starts, five times running: it gives up and says so, never a loop');

  // A synonym said aloud (Dec 31 2026): an answer too; one with a card of its own, and it goes on listening for this card's
  B = round('nouns', ['regalo']); await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  say(['il tono', 'il dono']);
  ok(B.d.getElementById('feedback').classList.contains('correct') && /il dono is right too/.test(B.d.getElementById('feedback').textContent) && /Said aloud/.test(B.d.getElementById('feedback').textContent), 'il dono, said for the gift: right');
  B = round('nouns', ['faccia']); await B.flush();
  B.d.getElementById('mic-btn').click(); await B.flush();
  r = last(); say(['il viso']);
  ok(!B.ev('answered') && /^il viso is right too/.test(B.d.getElementById('also-hint').textContent) && B.d.getElementById('answer').value === '' && await again(r), 'il viso, said for the face: the card asks for its own word, and listens for it');
  say(['la mano']);
  await again(last());
  r = last(); B.d.getElementById('submit').click();   // checked by hand: a miss, and its retype
  await again(r);
  say(['il viso']);
  ok(B.ev('mustRetype') && B.d.getElementById('answer').value === 'il viso', 'said again after a miss, it isn\'t the word shown: nothing goes on');

  // Never its own voice
  recs = [];
  B = boot({ 'flipcards-subject': 'nouns' }, w => {
    withMic(w);
    Object.assign(w.speechSynthesis, { speaking: false, speak() { this.speaking = true; }, getVoices: () => [{ lang: 'it-IT', name: 'Alice', voiceURI: 'alice', localService: true }] });
  });
  B.ev("direction = 'listen'; selectedNouns = new Set(['casa', 'pane']); updateReadout();"); B.d.getElementById('start-btn').click();
  B.flush = () => new Promise(res => B.w.setTimeout(res, 5));
  await B.flush();
  btn().click(); await B.flush();
  r = last();
  B.d.getElementById('listen-btn').click();   // hear it again
  await quiet();
  ok(r.aborted && last() === r && B.w.speechSynthesis.speaking && btn().classList.contains('on') && !btn().classList.contains('listening'), 'the app speaks: the microphone waits, still on, so it never answers for you');
  B.w.speechSynthesis.speaking = false;
  ok(await again(r) && btn().classList.contains('listening'), '…and listens once it has finished');
  done();
})();
