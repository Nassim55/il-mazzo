// Read aloud, recorded (Dec 31 2026): every card's Italian has a recording (audio/cards/), but only Hands-free played it; a
// round, Scenes and the phone's word search used the device's own voice. Now they play the recording, fetched as the card is
// dealt so it starts as you answer, and the device's voice says what can't be had. Stand-ins: the site's files, the player, the voice.
const { boot, ok, done } = require('./harness');

const frame = id => { const f = Buffer.alloc(96, 0); f.set([0xFF, 0xF3, 0x44, 0xC4], 0); f.fill(id, 13); return f; };   // MPEG-2 Layer III, 24 ms
const ALICE = [{ name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true }];
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 4000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await wait(5); return !!f(); };

// The page, with the site's recordings behind net: files (asked for), slow (ms a file takes), status (404: not there), online
function open({ voices = ALICE, tap = true, setup = null } = {}) {
  const net = { files: [], slow: 0, status: 200, online: true }, B = boot({ 'flipcards-subject': 'nouns' }, w => {
    w.fetch = async url => {
      if (!/^audio\/cards\//.test(url)) return new Response('{}', { status: 503 });
      net.files.push(url);
      if (net.slow) await wait(net.slow);
      if (!net.online) throw new TypeError('Failed to fetch');
      return net.status === 200 ? new Response(Buffer.concat(Array(5).fill(frame(9)))) : new Response('', { status: net.status });
    };
    w.Response = Response;
    w.__blobs = new Map(); let n = 0;
    w.URL.createObjectURL = b => { const u = `blob:mazzo/${++n}`; w.__blobs.set(u, b.size); return u; };
    w.URL.revokeObjectURL = u => { w.__blobs.delete(u); };
    w.__heard = [];   // in order: [silence], [recording], or the device's words
    const P = w.HTMLMediaElement.prototype;
    P.play = function () {
      if (!net.tap) return Promise.reject(Object.assign(new Error('no tap'), { name: 'NotAllowedError' }));
      const line = w.__blobs.get(this.src) === 480;
      w.__heard.push(line ? '[recording]' : '[silence]'); w.__player = this;
      Promise.resolve().then(() => this.dispatchEvent(new w.Event('playing')));
      return Promise.resolve();
    };
    P.pause = function () { w.__pauses = (w.__pauses || 0) + 1; };
    P.load = function () {};
    w.SpeechSynthesisUtterance = function (text) { this.text = text; };
    w.speechSynthesis = { speaking: false, getVoices: () => voices, cancel() {}, speak(u) { if (u.volume !== 0) w.__heard.push(u.text); }, addEventListener() {} };
    if (setup) setup(w, net);
  });
  net.tap = tap;
  const { d, ev } = B;
  Object.assign(B, { net,
    line: text => `audio/cards/${ev("cardClips('it', audioPrefs.rate)")}/${ev(`cardClipFile(${JSON.stringify(text)})`)}`,
    start(subj, keys, before = '') { ev(`showSetup(); applySubject(${JSON.stringify(subj)}); clearHand(); ${before} selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`); d.getElementById('start-btn').click(); },
    answer(v) { d.getElementById('answer').value = v; d.getElementById('submit').click(); },
    right() { B.answer(ev('deck[index].italian')); },
    next() { d.getElementById('submit').click(); },
    heard: () => B.w.__heard.splice(0).join(' '),
    ends() { B.w.__player.dispatchEvent(new B.w.Event('ended')); },
    here: () => until(() => ev('!sayComing.size')) });
  return B;
}

(async () => {
  // ---- A round ----
  let B = open();
  B.start('nouns', ['pane', 'casa', 'libro', 'acqua']);
  const said = B.ev('deck.map(c => sayText(c))');
  await B.here();
  ok(B.net.files.join() === said.slice(0, 3).map(B.line).join(), 'the first card dealt: its recording is fetched, and the next two\'s, and nothing else');
  ok(B.heard() === '[silence]', 'the tap on Start plays a moment of silence, so a line may play later with no tap of its own; nothing is said before you answer');
  B.right();
  ok(B.heard() === '[recording]' && B.ev('!!saying'), 'answered: the recording, not the device\'s voice');
  B.ends();
  ok(!B.ev('saying'), 'and it ends');
  B.d.getElementById('speak-btn').click();
  ok(B.heard() === '[recording]', 'the speaker plays it again');
  B.next();
  await B.here();
  ok(B.net.files.length === 4 && B.net.files[3] === B.line(said[3]), 'the next card: only the line still missing is fetched');
  B.answer('la zzz');
  ok(B.heard() === '[recording]', 'a wrong answer reads the right one');
  ok(B.ev('speechMem.size') === 4 && [...B.w.__blobs.values()].filter(n => n === 480).length === 1, 'the page keeps the lines it has, one at a time made ready to play');

  // ---- Every section's own words ----
  B.start('presente', ['parlare'], "verbMode = 'conjugations';");
  await B.here();
  B.ev("index = deck.findIndex(c => c.person === 'lui'); render();"); await B.here();
  ok(B.net.files.includes(B.line('lui parla')), 'a verb\'s form with its pronoun: lui parla');
  B.ev(`showSetup(); applySubject('nouns'); reviewMode = true; deck = [{ ...NOUN_ITEMS.filter(n => n.noun === 'sole').flatMap(cardsForItem)[0], subject: 'nouns' }]; applySubject('presente');
    deck.push({ ...cardsForItem(SUBJECTS.presente.items.find(n => n.noun === 'cantare'))[0], subject: 'presente' }); applySubject('nouns'); index = 0; clipsAhead();`);
  await B.here();
  ok(B.net.files.slice(-2).join() === [B.line('il sole'), B.line('io canto')].join(), 'in a round across sections, a verb still to come has its pronoun while a noun is on the card');

  // ---- What can't be had: the device's voice ----
  B = open(); B.net.status = 404;
  B.start('nouns', ['pane', 'casa']); await B.here(); B.heard();
  const first = B.ev('sayText(deck[0])');
  B.right();
  ok(B.heard() === first && B.ev('sayLost.size') === 2, 'not on the site: the device\'s voice, at once');
  B.net.status = 200; B.next(); await B.here(); B.right();
  ok(B.heard() === '[recording]', 'and it\'s asked for again when its card comes: there now, so the recording');

  B = open(); B.net.online = false; B.ev('SPASSO.waitMs = 1');
  B.start('nouns', ['pane']); await B.here(); B.heard(); B.right();
  ok(B.heard() === 'il pane', 'offline and never heard: the device\'s voice');

  B = open(); B.net.slow = 60;
  B.start('nouns', ['pane']); await wait(5); B.heard(); B.right();
  ok(B.ev('!!saying') && B.heard() === '', 'answered before its recording has come: it waits a moment…');
  await until(() => B.w.__heard.length);
  ok(B.heard() === '[recording]' && B.net.files.length === 1, '…then plays it, fetched once');

  B = open(); B.net.slow = 150; B.ev('SPASSO.waits = 0');
  const late = B.w.setTimeout; B.w.setTimeout = (f, ms, ...a) => late(f, ms === 2000 ? 20 : ms, ...a);   // the two seconds it's given, in 20 ms
  B.start('nouns', ['pane', 'casa']); await wait(5); B.heard(); const slow = B.ev('sayText(deck[0])'); B.right();
  await until(() => B.w.__heard.length);
  await B.here(); await wait(20);
  ok(B.heard() === slow, 'too slow: the device\'s voice says it, and the recording, when it comes, stays quiet');

  B = open(); B.net.slow = 60;
  B.start('nouns', ['pane', 'casa', 'libro']); await wait(5); B.heard(); B.right(); B.next();
  await B.here(); await wait(20);
  ok(B.heard() === '' && !B.ev('saying'), 'on to the next card before it came: the last card\'s word isn\'t said over it');

  B = open({ tap: false });
  B.start('nouns', ['pane']); await B.here(); B.right(); await until(() => B.w.__heard.length);
  ok(B.heard() === 'il pane', 'a browser that won\'t play it: the device\'s voice');

  // ---- Settings, and a device with no Italian voice ----
  B = open(); B.ev('audioPrefs.auto = false');
  B.start('nouns', ['pane']); B.right(); await wait(10);
  ok(!B.net.files.length && B.heard() === '', 'Read answers aloud off: nothing said, nothing fetched');
  B.d.getElementById('speak-btn').click(); await until(() => B.w.__heard.includes('[recording]'));
  ok(B.heard() === '[silence] [recording]' && B.net.files.length === 1, 'but the speaker still plays it');

  B = open({ voices: [] });
  ok(/Read answers aloud/.test(B.ev("settingsHTML('data-do')")), 'with no Italian voice on the device there\'s still something to read aloud, and its switch');
  B.start('nouns', ['pane']); await B.here(); B.heard(); B.right();
  ok(B.heard() === '[recording]' && !!B.d.getElementById('speak-btn'), 'the recording plays, with the speaker to hear it again');

  // ---- Where else a card's word is said ----
  B = open();
  B.start('nouns', ['pane', 'casa'], "direction = 'it-en';"); await B.here(); B.heard();
  ok(!B.d.getElementById('card-speak').hidden, 'Italian → English: a speaker on the card');
  B.d.getElementById('card-speak').click();
  ok(B.heard() === '[recording]', '…plays the recording');
  B.start('nouns', ['pane'], "direction = 'listen';"); await until(() => B.w.__heard.includes('[recording]') || B.w.__heard.includes('il pane'));
  ok(/\[recording\]$/.test(B.heard()), 'by ear: the recording');
  B.ev("showSetup(); direction = 'en-it'"); await until(() => B.ev('routeBack === null'));   // the round's step back lands first: late, on a busy machine, it closed the scene
  B.ev("openScene('cucina')"); await wait(5);
  const thing = B.ev('scenePlay.s.things.find(t => t.noun === "sedia") ? "sedia" : scenePlay.s.things[0].noun');
  B.ev(`scenePick(${JSON.stringify(thing)})`); await B.here(); B.heard();
  ok(B.net.files.includes(B.line(B.ev(`sceneIt(scenePlay.things.get(${JSON.stringify(thing)}))`))), 'Scenes: the word of the thing you pick is fetched');
  B.d.getElementById('sc-answer').value = B.ev(`sceneIt(scenePlay.things.get(${JSON.stringify(thing)}))`); B.ev('sceneSubmit()');
  ok(B.heard() === '[recording]', '…and played when you name it');

  // A story's word: its recording, then the sentence it came from, which has none
  B = open(); B.start('nouns', ['pane']); await B.here(); B.heard();
  B.ev("speakCard({ italian: 'il pane', subject: 'racconti', example: ['Il pane è buono.', 'The bread is good.'] })");
  ok(B.heard() === '[recording]', 'a story\'s word: the recording…');
  B.ends();
  ok(B.heard() === 'Il pane è buono.', '…then its sentence, in the device\'s voice');

  // ---- Never over itself, or into the microphone ----
  B.ev("say('il pane')"); const pauses = B.w.__pauses || 0;
  ok(B.ev('appSpeaking()') === true, 'while it plays, the app is speaking: the microphone waits');
  B.ev('hush()');
  ok(B.w.__pauses === pauses + 1 && !B.ev('appSpeaking()'), 'stopped: it isn\'t');
  B.ev("say('il pane')"); B.start('nouns', ['casa']); B.ev('startPassive()');
  ok(!B.ev('saying'), 'Hands-free starts: the round\'s line stops');
  ok(B.errors.length === 0 && B.warns.length === 0, `no errors${B.errors.length ? `: ${B.errors[0]}` : ''}`);
  done();
})();
