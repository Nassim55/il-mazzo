// The Racconti read to you (Dec 22 2026): one recording a story, played from the heading or from any paragraph, the
// paragraph being read marked, held while a word's box is open. The sound itself is stood in for here.
const fs = require('fs'), path = require('path');
const { boot, ok, done } = require('./harness');

const spoken = [], handlers = {}, veiled = [];
const B = boot({ 'flipcards-subject': 'racconti' }, w => {
  const P = w.HTMLMediaElement.prototype, get = (k, f) => Object.defineProperty(P, k, { configurable: true, ...f });
  get('paused', { get() { return this.__on !== true; } });
  get('readyState', { get() { return this.__ready || 0; } });
  get('currentTime', { get() { return this.__t || 0; }, set(v) { if (!this.__ready) return; this.__t = v; } });   // a seek too soon is dropped, as some browsers do
  P.play = function () { w.__audio = this; if (!this.__on) { this.__on = true; this.dispatchEvent(new w.Event('play')); } return Promise.resolve(); };
  P.pause = function () { if (this.__on) { this.__on = false; this.dispatchEvent(new w.Event('pause')); } };
  P.load = function () { w.__freed = this; };
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  w.speechSynthesis = { getVoices: () => [{ lang: 'it-IT', name: 'Alice', voiceURI: 'a', localService: true }], speak: u => spoken.push(u.text), cancel() {}, addEventListener() {} };
  w.Range.prototype.getClientRects = function () { veiled.push(this.toString()); return [{ left: 30, right: 80, top: 500, width: 50, height: 25 }]; };   // jsdom lays nothing out
  w.MediaMetadata = function (m) { Object.assign(this, m); };
  Object.defineProperty(w.navigator, 'mediaSession', { configurable: true, value: { metadata: null, setActionHandler: (k, f) => { handlers[k] = f; } } });
});
const { d, w, ev } = B;
const $ = id => d.getElementById(id), strip = () => $('rc-tape'), hear = () => $('rc-hear'), audio = () => w.__audio;
const listen = i => d.querySelector(`.rc-listen[data-listen="${i}"]`), now = () => [...d.querySelectorAll('.rc-para.is-speaking')].map(p => +p.dataset.p).join();
const press = k => strip().querySelector(`[data-tape="${k}"]`).click();
const at = t => { audio().__t = t; audio().dispatchEvent(new w.Event('timeupdate')); };
const word = f => [...d.querySelectorAll('.rc-w')].find(x => x.dataset.f === f);

// a recording that puts each paragraph ten seconds after the last, and its words half a second apart; lista's scene break takes no time
ev(`for (const s of RACCONTI) { let t = -10; const marks = s.paragraphs.map((p, i) => (i && s.paragraphs[i - 1] === '---' ? t : (t += 10))); RACCONTI_AUDIO[s.id] = { v: 'abc', text: '', secs: t + 10, marks, words: s.paragraphs.map(p => (p === '---' ? [] : p.match(/\\S+/g).map((x, k) => (k ? 50 : 0)))) }; }`);
const brk = ev(`RACCONTI.find(s => s.id === 'lista').paragraphs.indexOf('---')`);

// ---- From the top ----
ev(`openRacconto('fontanella')`);
ok(/^Listen, 10 min$/.test(hear().textContent) && !!hear().closest('.rc-eyebrow') && strip().hidden, 'the line over the title offers it, with how long it is; no player till then');
hear().click();
ok(!audio().paused && /audio\/fontanella\.m4a\?v=abc$/.test(audio().src) && !strip().hidden, 'Listen plays the story’s own recording, and the player opens');
ok(now() === '0' && /Pause/.test(hear().textContent) && strip().querySelector('[data-tape="play"]').getAttribute('aria-label') === 'Pause' && listen(0).getAttribute('aria-label') === 'Pause',
   'the first paragraph is marked, and the buttons now pause');
audio().__ready = 4; audio().dispatchEvent(new w.Event('loadedmetadata'));
at(12);
ok(now() === '1' && $('rc-tape-t').textContent === '0:12' && $('rc-tape-at').value === '12', 'on to the second as it’s read; the time and the slider with it');
hear().click();
ok(audio().paused && now() === '1' && /^Carry on$/.test(hear().textContent), 'a pause keeps the place');
hear().click();
ok(!audio().paused && now() === '1' && audio().currentTime === 12, '…and it carries on from there, the paragraph still marked');

// ---- The word being said, the sheet and the cassette (Dec 23 2026) ----
const veil = () => [...d.querySelectorAll('.rc-veil')], root = () => d.querySelector('.rc-reader'), text = i => ev(`RACCONTI.find(s => s.id === 'fontanella').paragraphs[${i}]`);
const bare = x => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/'/g, '’'), wordsOf = i => text(i).split(/\s+/).map(bare);
at(10);
ok(veil().length === 1 && veil()[0].parentElement.dataset.p === '1' && veiled[veiled.length - 1] === wordsOf(1)[0] && veil()[0].getAttribute('aria-hidden') === 'true', `the veil is over the word being said (${wordsOf(1)[0]})`);
const said = [0, 1, 2, 3, 4, 5, 6, 7].map(k => { at(10 + k / 2); return veiled[veiled.length - 1]; });
ok(said.join(' ') === wordsOf(1).slice(0, 8).join(' '), `…and goes from word to word, without their commas and quote marks (${said.join(' ')})`);
const drawn = veiled.length; at(13.6); at(13.8);
ok(veiled.length === drawn && veil().length === 1, 'it stays, untouched, till the next word');
ok(d.querySelector('.rc-para[data-p="1"] .rc-p').textContent === text(1).replace(/'/g, '’'), 'the text itself is as it was');
ok(root().classList.contains('is-reading'), 'the other paragraphs step back while it’s read');
hear().click();
ok(!root().classList.contains('is-reading') && now() === '1' && veil().length === 1, 'paused, they come back, and your place is still marked');
hear().click();
const packs = () => [...d.querySelectorAll('.rc-cassette .rc-pack')].map(c => +c.getAttribute('r')), hubs = () => [...d.querySelectorAll('.rc-cassette .rc-hub')].map(g => g.getAttribute('transform')).join();
ok(packs().length === 2 && !!d.querySelector('.rc-tape .rc-cassette[aria-hidden="true"]'), 'a cassette stands in the player');
{ const f = ev('tapeFrame'), clock = 5000; ev('tapeReel').going = false; ev('tapeReel').last = 0;
  f(clock); const was = hubs(), full = packs(); f(clock + 50); f(clock + 100);
  ok(hubs() !== was && full[0] > full[1], 'its reels turn while it plays, the tape on the left one at first');
  const t = audio().__t; audio().__t = ev(`RACCONTI_AUDIO.fontanella.secs`) - 1; f(clock + 150);
  ok(packs()[1] > packs()[0], '…and on the right one by the end');
  audio().__t = t; ev('tapeTick()');
  hear().click(); for (let k = 0; k < 60; k++) f(clock + 200 + k * 100);
  const stopped = hubs(); f(clock + 9000);
  ok(hubs() === stopped, 'paused, they slow to a stop');
  hear().click(); }
at(12);

// ---- The page follows (Dec 22 2026) ---- (each paragraph here is 200px tall, one under the other, in a 1000px window)
let y = 0;
Object.defineProperty(w, 'innerHeight', { configurable: true, value: 1000 });
Object.defineProperty(w, 'scrollY', { configurable: true, get: () => y });
w.scrollTo = o => { if (o && typeof o === 'object') y = o.top; };
const rect = w.HTMLElement.prototype.getBoundingClientRect;
w.HTMLElement.prototype.getBoundingClientRect = function () {
  if (!this.classList.contains('rc-para')) return rect.call(this);
  const top = 400 + this.dataset.p * 200 - y; return { top, bottom: top + 200, left: 0, right: 600, width: 600, height: 200 };
};
const height = p => 400 + p * 200 - y, held = p => height(p) > 76 && height(p) < 300;   // where paragraph p is on the screen
at(22); const h2 = height(2); at(32); const h3 = height(3); at(42);
ok(now() === '4' && held(4) && h2 === h3 && h3 === height(4), `each new paragraph comes to the same height (${Math.round(h2)}px down)`);
y += 150; at(52);
ok(held(5), 'nudged, but the paragraph still on the screen: the page goes on following');
y = 6000; at(62);
ok(y === 6000 && now() === '6', 'scrolled away from it: the page is left where you are');
y = 400 + 6 * 200 - 500; at(72);
ok(held(7), 'scrolled back to it: followed again');
hear().click(); y = 0; hear().click();
ok(held(7), 'Carry on listening, at the top of the page, comes down to where it was');
at(82);
ok(held(8), '…and follows from there');
y = 0; press('next');
ok(now() === '9' && held(9), 'the player’s ⏭ brings its paragraph into view');
y = 0; press('prev'); ok(held(8), '⏮ too');
y = 9000; $('rc-tape-at').value = 203; $('rc-tape-at').dispatchEvent(new w.Event('input'));
ok(now() === '20' && held(20), 'and the slider');
const land = w.scrollTo; let asked = null;
y = 0; w.scrollTo = o => { asked = o.top; }; press('next'); y = asked / 2;   // the scroll there is still on its way
w.scrollTo = land; at(222);
ok(now() === '22' && held(22), 'a new paragraph while the page is still on its way: followed, not taken for scrolling away');
word('treno').click(); y = 0; d.body.click();
ok(y === 0 && !audio().paused, 'closing a word’s box goes on reading without moving the page');
listen(1).click();

// ---- About the story ----
listen(5).click();
ok(audio().currentTime === 50 && now() === '5' && !audio().paused, 'a paragraph’s ▶ reads from there');
listen(5).click();
ok(audio().paused, 'again pauses it');
listen(5).click(); at(54);
press('prev');
ok(audio().currentTime === 50, 'back: to the start of this paragraph…');
press('prev');
ok(audio().currentTime === 40 && now() === '4', '…and then the one before');
press('next');
ok(audio().currentTime === 50 && now() === '5', 'on a paragraph');
const slide = $('rc-tape-at'); slide.value = 103; slide.dispatchEvent(new w.Event('input'));
ok(audio().currentTime === 103 && now() === '10', 'the slider goes anywhere');

// ---- A word's box: the story waits ----
word('treno').click();
ok(!$('rc-pop').hidden && audio().paused && /Pause/.test(hear().textContent), 'a word’s box holds the reading');
d.body.click();
ok($('rc-pop').hidden && !audio().paused, 'and it goes on when the box closes');
hear().click();
word('treno').click(); d.body.click();
ok(audio().paused, 'paused before the box, it stays paused after');

// ---- The lock screen ----
ok(w.navigator.mediaSession.metadata.title === 'Il treno per Boarezzo' && ['play', 'pause', 'previoustrack', 'nexttrack'].every(k => typeof handlers[k] === 'function'), 'the lock screen has the story’s name and its buttons');
handlers.play(); const playing = !audio().paused; handlers.pause();
ok(playing && audio().paused, 'which work');

// ---- The end, and leaving ----
handlers.play(); audio().__on = false; audio().dispatchEvent(new w.Event('ended'));
ok(now() === '' && audio().currentTime === 0 && /^Listen, /.test(hear().textContent), 'at the end nothing’s marked, and Listen starts it over');
hear().click();
const first = audio();
press('close');
ok(veil().length === 0 && !root().classList.contains('is-reading'), '× takes the veil away, and the page is itself again');
ok(first.paused && w.__freed === first && strip().hidden && now() === '' && w.navigator.mediaSession.metadata === null && handlers.play === null, '× stops it, puts the player away and lets the lock screen go');
hear().click(); const second = audio();
d.querySelector('.rc-mode [data-mode="en"]').click();
ok(second.paused && !strip() && !hear(), 'writing it from the English stops it, and offers no listening: it would say the answers');
d.querySelector('.rc-mode [data-mode="it"]').click();
hear().click(); const third = audio();
$('rc-back').click();
ok(third.paused && w.navigator.mediaSession.metadata === null, 'leaving the story stops it');

// ---- A scene break is never the paragraph being read ----
ev(`openRacconto('lista')`);
listen(brk - 1).click();
ok(audio().currentTime === 0, 'a place asked for before the recording is loaded…');
audio().__ready = 4; audio().dispatchEvent(new w.Event('loadedmetadata'));
ok(audio().currentTime === (brk - 1) * 10, '…is kept, and gone to when it is');
press('next');
ok(now() === String(brk + 1), 'on, over a scene break, is the paragraph after it');
press('prev');
ok(now() === String(brk - 1), 'and back over it, the one before');

// ---- It won't load ----
audio().dispatchEvent(new w.Event('error'));
ok(/won’t load/.test($('rc-tape-msg').textContent) && !$('rc-tape-msg').hidden && /Listen|Carry on/.test(hear().textContent), 'a recording that won’t load says so');
listen(2).click();
ok(spoken.length === 1 && spoken[0] === ev(`RACCONTI.find(s => s.id === 'lista').paragraphs[2]`) && now() === '2', 'a paragraph’s ▶ then has the device’s voice, for that paragraph');
const failed = audio();
press('play');
ok(audio() !== failed && !audio().paused && $('rc-tape-msg').hidden, '▶ in the player tries the recording again');

// ---- A recording whose words aren't timed ----
$('rc-back').click();
ev(`delete RACCONTI_AUDIO.lista.words; openRacconto('lista')`);
hear().click(); audio().__ready = 4; at(12);
ok(now() === '1' && veil().length === 0, 'a recording whose words aren’t timed still marks the paragraph, with no veil');

// ---- A story with none ----
$('rc-back').click();
ev(`delete RACCONTI_AUDIO.lista; openRacconto('lista')`);
ok(!hear() && !strip() && listen(2).getAttribute('aria-label') === 'Listen to this paragraph', 'a story not recorded yet has no player');
listen(3).click();
ok(spoken.length === 2 && now() === '3', 'and the device’s voice, a paragraph at a time, as before');

// ---- Slow and Loop (Dec 23 2026) ---- the slow reading: every place in it twice as late
$('rc-back').click();
ev(`{ const a = RACCONTI_AUDIO.fontanella; a.slow = { v: 'lento', text: '', secs: a.secs * 2, marks: a.marks.map(m => m * 2), words: a.words.map(p => p.map(x => x * 2)) }; delete a.slow.slow; }`);
ev(`openRacconto('camera-sette')`);
ok(!strip().querySelector('[data-tape="slow"]') && !!strip().querySelector('[data-tape="loop"]'), 'a story with no slow reading has no Slow, only Loop');
$('rc-back').click(); ev(`openRacconto('fontanella')`);
const button = k => strip().querySelector(`[data-tape="${k}"]`), lit = k => button(k).getAttribute('aria-pressed') === 'true';
const ready = () => { w.__audio = ev('tape.a'); audio().__ready = 4; audio().dispatchEvent(new w.Event('loadedmetadata')); };
const whole = ev('RACCONTI_AUDIO.fontanella.secs'), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
hear().click(); ready(); at(51.2);
const normal = audio(), wordThen = veiled[veiled.length - 1];
ok(!lit('slow') && !lit('loop') && button('slow').getAttribute('aria-label') === 'Slow', 'both are off till you ask');
press('slow');
ok(audio() !== normal && normal.paused && !audio().paused && /audio\/fontanella-slow\.m4a\?v=lento$/.test(audio().src) && lit('slow'), 'Slow plays the slow recording in its place');
ready();
ok(audio().currentTime === 102 && now() === '5' && veiled[veiled.length - 1] === wordThen, `…from the start of the word being said (${wordThen})`);
ok($('rc-tape-of').textContent === clock(whole * 2) && +$('rc-tape-at').max === whole * 2 && $('rc-tape-at').value === '102', 'the time and the slider are the slow one’s');
press('play'); press('slow'); ready();
ok(audio().paused && audio().currentTime === 51 && now() === '5' && !lit('slow') && /^Carry on$/.test(hear().textContent), 'off again while it’s paused: the same word, and still paused');
press('slow'); press('close');
$('rc-back').click(); ev(`openRacconto('fontanella')`);
ok(lit('slow') && hear().textContent === `Listen, ${Math.round(whole * 2 / 60)} min`, 'it’s remembered for the next time, and Listen says how long that is');
ok(ev(`storageKeys().includes('mazzo-racconti-listen-v1') && !syncedKeys().has('mazzo-racconti-listen-v1')`), 'in backups, kept per device (not synced)');
word('treno').click(); d.body.click();
hear().click(); ready(); at(100); word('treno').click(); press('slow'); d.body.click(); ready();
ok(!audio().paused && now() === '5' && !lit('slow'), 'pressed while a word’s box holds it: it goes on in the other one');

const end = () => { audio().__on = false; audio().__t = whole; audio().dispatchEvent(new w.Event('pause')); audio().dispatchEvent(new w.Event('ended')); audio().dispatchEvent(new w.Event('timeupdate')); };
end();
ok(audio().paused && now() === '' && $('rc-tape-t').textContent === '0:00' && /^Listen, /.test(hear().textContent), 'Loop off: at the end it stops, nothing marked, though going back to the start says so too');
const until = async (f, ms = 4000) => { for (const t0 = Date.now(); !f() && Date.now() - t0 < ms;) await new Promise(z => setTimeout(z, 20)); return f(); };
(async () => {
  await new Promise(z => setTimeout(z, 100));   // the Back button's steps, from all the opening and closing above, arrive now
  if (!strip()) ev(`openRacconto('fontanella')`);
  if (strip().hidden) { hear().click(); ready(); end(); }
  press('loop');
  ok(lit('loop') && !audio().loop, 'Loop on');
  hear().click(); at(whole - 2); y = 400 + now() * 200 - 300; end();
  ok(audio().paused && now() === '' && /Pause/.test(hear().textContent) && y < 400, 'at the end the tape winds back, and the page goes up to the start');
  const back = +$('rc-tape-at').value, wound = await until(() => $('rc-tape-at').value > 0 && +$('rc-tape-at').value < whole * 0.8);
  ok(wound, `…the slider with it (${back}, then ${$('rc-tape-at').value})`);
  ok(await until(() => !audio().paused) && audio().currentTime === 0 && now() === '0', 'and the story starts again');
  at(whole - 2); end(); press('play');
  ok(audio().paused && now() === '' && /^Listen, /.test(hear().textContent), 'pause while it winds back stops it at the start');
  await new Promise(z => setTimeout(z, 1700));
  ok(audio().paused, '…for good');
  hear().click(); at(whole - 2); end(); press('next');
  ok(!audio().paused && now() === '1', '⏭ while it winds back: on from the start at once');
  at(whole - 2); end(); press('loop');
  ok(audio().paused && now() === '' && !lit('loop'), 'Loop off while it winds back: it stops');
  press('loop'); hear().click();
  Object.defineProperty(d, 'hidden', { configurable: true, get: () => true }); d.dispatchEvent(new w.Event('visibilitychange'));
  ok(audio().loop, 'the phone locked: the browser loops the recording itself');
  delete d.hidden; d.dispatchEvent(new w.Event('visibilitychange'));
  ok(!audio().loop, '…and the tape winds back again once you’re looking');

  // ---- Pulled down, on a phone ----
  const pointer = (type, clientY, on = strip()) => { const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientY }); e.pointerId = 1; on.dispatchEvent(e); };
  Object.defineProperty(w, 'innerWidth', { configurable: true, value: 390 });
  pointer('pointerdown', 700, button('play')); pointer('pointermove', 720); pointer('pointerup', 720); button('play').click();
  ok(!strip().hidden && !audio().paused && strip().style.transform === '', 'pulled a little, it goes back up, and the button under the finger isn’t pressed');
  pointer('pointerdown', 700, button('play')); pointer('pointerup', 700); button('play').click();
  ok(audio().paused, 'a press is still a press');
  pointer('pointerdown', 700, $('rc-tape-at')); pointer('pointermove', 780); pointer('pointerup', 780);
  ok(!strip().hidden, 'nor does the slider pull it');
  pointer('pointerdown', 700); pointer('pointermove', 760); pointer('pointerup', 760);
  ok(strip().hidden, 'pulled down, it’s put away');
  Object.defineProperty(w, 'innerWidth', { configurable: true, value: 1024 });
  hear().click(); pointer('pointerdown', 700); pointer('pointermove', 760); pointer('pointerup', 760);
  ok(!strip().hidden, 'but not on a laptop, which has its ×');
  press('close');

// ---- Offline worker, and the deploy ----
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
let answered = false; const on = {};
new Function('self', 'caches', 'fetch', sw)({ addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://x.io' } }, {}, () => {});
on.fetch({ request: { method: 'GET', mode: 'no-cors', url: 'https://x.io/il-mazzo/audio/lista.m4a?v=1' }, respondWith() { answered = true; } });
ok(!answered, 'the offline worker leaves recordings to the browser, which asks for them in pieces');
ok(fs.readFileSync(path.join(__dirname, '..', 'site-files.txt'), 'utf8').split('\n').includes('audio'), 'and they are published');
ok(B.errors.length === 0, 'no errors');
done();
})();
