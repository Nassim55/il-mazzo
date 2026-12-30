const { boot, ok, done } = require('./harness');
// A stand-in speech engine: a voice list, and a record of everything "spoken"
function fakeSpeech(voices) {
  return w => {
    w.__spoken = [];
    w.SpeechSynthesisUtterance = function (text) { this.text = text; };
    w.speechSynthesis = { getVoices: () => voices, cancel() {}, speak(u) { w.__spoken.push({ text: u.text, voice: u.voice && u.voice.name, rate: u.rate, lang: u.lang }); }, addEventListener() {} };
  };
}
const VOICES = [
  { name: 'Samantha', lang: 'en-US', voiceURI: 'sam', localService: true },
  { name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true },
  { name: 'Federica (Enhanced)', lang: 'it-IT', voiceURI: 'federica-enh', localService: true }
];
let { w, d, ev, key, errors, warns } = boot({}, fakeSpeech(VOICES));
const spoken = () => w.__spoken.map(s => s.text);
const last = () => w.__spoken[w.__spoken.length - 1];
ok(warns.length === 0 && errors.length === 0, 'loads cleanly with speech available');
ok(ev('chosenVoice().name') === 'Federica (Enhanced)', 'picks the best Italian voice (Enhanced over standard, never the English one)');
const opts = [...d.querySelectorAll('#audio-voice option')].map(o => o.textContent);
ok(JSON.stringify(opts) === JSON.stringify(['Alice', 'Federica (Enhanced)']) && d.getElementById('audio-auto').checked, `voice settings list only Italian voices (${opts.join(', ')}); read-aloud on by default`);
d.getElementById('audio-test').click();
ok(last().text === 'Ciao! Questa è la mia voce.' && last().voice === 'Federica (Enhanced)' && last().lang === 'it-IT', '▶ test speaks in the chosen Italian voice');
// ---- Nouns, EN→IT: no 🔊 on the card before answering (it would give the answer away) ----
ev("selectedNouns = new Set(['pane', 'zaino']); updateReadout();");
d.getElementById('start-btn').click();
ev("index = deck.findIndex(c => c.noun === 'pane'); render();");
ok(d.getElementById('card-speak').hidden && w.__spoken.length === 1, 'EN→IT: no 🔊 on the card, nothing spoken before you answer');
d.getElementById('answer').value = 'il pane'; d.getElementById('submit').click();
ok(last().text === 'il pane' && !!d.getElementById('speak-btn'), 'after answering: "il pane" is read aloud, with a 🔊 to replay');
const n = w.__spoken.length; d.getElementById('speak-btn').click();
ok(w.__spoken.length === n + 1 && last().text === 'il pane', '🔊 replays it');
ok(d.querySelector('.feedback .fb-head > .speak-btn') && !d.querySelector('.feedback .fb-word .speak-btn') && d.querySelector('#speak-btn svg') && !/🔊/.test(d.getElementById('speak-btn').textContent),
   'the speaker is a seal on the rule under the answer, not beside it (Dec 2026), drawn as a line icon, not the emoji');
ev("index = deck.findIndex(c => c.noun === 'zaino'); render();");
d.getElementById('answer').value = 'il zaino'; d.getElementById('submit').click();
ok(last().text === 'lo zaino', 'a wrong answer reads the right one: "lo zaino"');
// ---- Read-aloud off: silent, but 🔊 still works ----
d.getElementById('change-btn').click();
d.getElementById('audio-auto').checked = false; d.getElementById('audio-auto').dispatchEvent(new w.Event('change'));
ok(JSON.parse(w.localStorage.getItem('mazzo-audio-v1')).auto === false, 'turning read-aloud off is remembered');
d.getElementById('start-btn').click();
const before = w.__spoken.length;
d.getElementById('answer').value = 'x'; d.getElementById('submit').click();
ok(w.__spoken.length === before && !!d.getElementById('speak-btn'), 'with read-aloud off nothing is spoken automatically, but 🔊 is there');
d.getElementById('change-btn').click();
d.getElementById('audio-auto').checked = true; d.getElementById('audio-auto').dispatchEvent(new w.Event('change'));
// ---- Speed and voice choice ----
const rate = d.getElementById('audio-rate'); rate.value = '0.7'; rate.dispatchEvent(new w.Event('change'));
ok(last().rate === 0.7 && ev('audioPrefs.rate') === 0.7, 'slow speed is used and remembered');
const vsel = d.getElementById('audio-voice'); vsel.value = 'alice'; vsel.dispatchEvent(new w.Event('change'));
ok(last().voice === 'Alice' && ev('chosenVoice().name') === 'Alice', 'choosing another Italian voice switches to it');
// ---- Verbs (Presente): conjugations are spoken with their pronoun ----
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ev('clearHand()');   // the hand is shared: just these
ev("selectedNouns = new Set(['capire']); updateReadout(); verbMode = 'conjugations';");
d.getElementById('start-btn').click();
ev("index = deck.findIndex(c => c.person === 'lui'); render();");
d.getElementById('answer').value = 'capisce'; d.getElementById('submit').click();
ok(last().text === 'lui capisce', 'verbs: "lui capisce" — the form with its pronoun');
// ---- IT→EN: a 🔊 on the card to hear the prompt ----
ev("setDirection(\'it-en\')");
ev("index = deck.findIndex(c => c.person === 'noi'); render();");
ok(!d.getElementById('card-speak').hidden, 'IT→EN: 🔊 on the card');
d.getElementById('card-speak').click();
ok(last().text === 'noi capiamo', 'it plays the Italian prompt before you answer');
// ---- Listening ----
ev("setDirection('listen')");   // Listen is set from the setup page now (the round has only EN → IT and IT → EN)
ok(ev('direction') === 'listen' && d.getElementById('round-tools') && !d.querySelector('#round-tools [data-dir]'), 'Listen still works in a round (chosen on the setup page; the round’s tools have no direction)');
const c0 = ev('deck[index]');
ok(last().text === `${c0.pronounLabel.split(' / ')[0]} ${c0.italian}` && !!d.getElementById('listen-btn') && !d.getElementById('prompt').textContent.includes(c0.italian), 'listening: the card speaks the Italian and shows no text');
ok(d.getElementById('pronoun-hint').textContent === 'type what you hear' && d.getElementById('verb-meta').style.display === 'none', 'no meaning or person shown — just "type what you hear"');
const k = w.__spoken.length; d.getElementById('listen-btn').click();
ok(w.__spoken.length === k + 1, '"ascolta di nuovo" plays it again');
d.getElementById('answer').value = c0.italian; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct') && d.querySelector('.fb-meaning').textContent === c0.english, `typing what you heard is marked right, and the meaning is shown (${c0.english})`);
ok(JSON.parse(w.localStorage.getItem('presente-forme-stats-listen-v1'))[`capire|${c0.person}`].seen === 1 && !w.localStorage.getItem('verbi-regolari-stats-listen'),
   'listening keeps its own progress (a conjugation, for its form: the forms\' own listening store, Dec 2026)');
key(d.body, 'Enter');
ok(w.__spoken.length >= k + 3, 'moving on speaks the next card');
d.getElementById('change-btn').click();
ok(ev('direction') === 'en-it' && !d.querySelector('#direction-toggle [data-direction="listen"]') && d.getElementById('spasso-btn'), 'back at the setup, the old Listen is gone: EN → IT, with Hands-free by Start');
// ---- Nouns & phrases in listening ----
d.querySelector('#subject-toggle [data-subject="expressions"]').click();
ev('clearHand()');
ev("selectedNouns = new Set(['mi-chiamo']); updateReadout();");
d.getElementById('start-btn').click();
ev("setDirection('listen')");
ok(last().text === 'Mi chiamo', 'phrases: "Mi chiamo…" is spoken without the ellipsis');
d.getElementById('answer').value = 'mi chiamo'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct'), 'and typing it is right');
ok(Object.keys(ev('buildBackup()').data).includes('mazzo-audio-v1'), 'voice settings are included in backups');
ok(errors.length === 0, `no runtime errors ${errors.join('; ')}`);
// ---- No Italian voice: helpful message, nothing breaks ----
const r = boot({}, fakeSpeech([{ name: 'Samantha', lang: 'en-US', voiceURI: 'sam' }]));
ok(/No Italian voice found/.test(r.d.getElementById('audio-row').textContent) && /ⓘ next to System voice/.test(r.d.getElementById('audio-row').textContent), 'no Italian voice: the settings row explains how to add one');
r.ev("selectedNouns = new Set(['pane']); updateReadout();"); r.d.getElementById('start-btn').click();
r.ev("setDirection('listen')");
ok(/no Italian voice found/.test(r.d.getElementById('pronoun-hint').textContent), 'listening without a voice says so on the card');
r.d.getElementById('answer').value = 'il pane'; r.d.getElementById('submit').click();
ok(!r.d.getElementById('speak-btn') && r.errors.length === 0, 'no 🔊 buttons and no errors without a voice');
// ---- No speech support at all ----
const z = boot();
ok(/isn't available in this browser/.test(z.d.getElementById('audio-row').textContent) && z.errors.length === 0, 'no speech support: one quiet line, no errors');
done();
