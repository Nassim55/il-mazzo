// Checks native.js against a stand-in for Capacitor (Dec 2026): `node test-native.js` from native/.
// The haptics, and progress copied to the app's own files and put back when the web view's storage is emptied.
const { JSDOM, VirtualConsole } = require('../node_modules/jsdom');
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, 'native.js'), 'utf8');
let passed = 0, failed = 0;
const ok = (cond, name) => { if (cond) { passed++; console.log(`✓  ${name}`); } else { failed++; console.log(`✗  ${name}`); } };
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

function boot({ stored = {}, files = {}, readDelay = 0 } = {}) {
  const vc = new VirtualConsole(), events = { reloads: 0 };
  vc.on('jsdomError', e => { if (/navigation/.test(e.message)) events.reloads++; });
  const dom = new JSDOM('<!doctype html><body><div id="feedback" class="feedback"></div></body>', { url: 'https://localhost/'   /* jsdom keeps storage for http(s) only */, runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window, calls = [], disk = { ...files };
  for (const [k, v] of Object.entries(stored)) w.localStorage.setItem(k, v);
  const Filesystem = {
    readFile: async ({ path: p }) => { await tick(readDelay); if (!(p in disk)) throw new Error('File does not exist'); return { data: disk[p] }; },
    writeFile: async ({ path: p, data, directory }) => { calls.push(['write', p, directory]); disk[p] = data; return {}; },
  };
  w.fetch = async () => ({ ok: true });   // jsdom has no fetch
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Haptics: { impact: async o => calls.push(['impact', o.style]), notification: async o => calls.push(['notification', o.type]) },
      StatusBar: { setStyle: async () => {} },
      Filesystem,
    },
  };
  w.eval(code);
  return { w, calls, disk, events };
}
const hide = w => { Object.defineProperty(w.document, 'visibilityState', { configurable: true, value: 'hidden' }); w.document.dispatchEvent(new w.Event('visibilitychange')); };
const copyOf = (disk, slot) => JSON.parse(disk[`mazzo-progress-${slot}.json`]);

(async () => {
  {
    const { w, calls } = boot({ stored: { x: '1' } });
    w.navigator.vibrate(8); w.navigator.vibrate(35);
    w.document.getElementById('feedback').classList.add('correct');
    await tick();
    ok(JSON.stringify(calls.filter(c => c[0] !== 'write')) === JSON.stringify([['impact', 'LIGHT'], ['notification', 'ERROR'], ['notification', 'SUCCESS']]),
      'a key taps, a miss buzzes, a right answer gets the success pattern');
  }
  {
    const { w, calls, disk } = boot({ stored: { 'sostantivi-stats-v1': '{"cane":1}' } });
    w.localStorage.setItem('mazzo-audio-v1', 'on');
    hide(w); await tick();
    ok(calls.filter(c => c[0] === 'write').length === 1 && copyOf(disk, 'a').data['sostantivi-stats-v1'] === '{"cane":1}' && copyOf(disk, 'a').data['mazzo-audio-v1'] === 'on',
      'putting the app away copies every key into the app\'s Library');
    ok(calls.find(c => c[0] === 'write')[2] === 'LIBRARY', 'the copy lives in Library (kept with backups, never shown in Files)');
    w.localStorage.removeItem('mazzo-audio-v1'); await w.__mazzoNative.save();
    ok(disk['mazzo-progress-b.json'] && !('mazzo-audio-v1' in copyOf(disk, 'b').data) && copyOf(disk, 'a').data['mazzo-audio-v1'] === 'on', 'the next copy goes to the other file, so one is always whole');
    await w.__mazzoNative.save();
    ok(calls.filter(c => c[0] === 'write').length === 2, 'nothing changed, nothing written');
    w.sessionStorage.setItem('s', '1'); await w.__mazzoNative.save();
    ok(calls.filter(c => c[0] === 'write').length === 2, 'sessionStorage is not progress');
  }
  {
    const old = JSON.stringify({ v: 1, at: 100, data: { 'sostantivi-stats-v1': 'old' } });
    const fresh = JSON.stringify({ v: 1, at: 200, data: { 'sostantivi-stats-v1': 'new', 'aggettivi-stats-v1': 'a' } });
    const { w, events } = boot({ files: { 'mazzo-progress-a.json': fresh, 'mazzo-progress-b.json': old } });
    await tick(5);
    ok(w.localStorage.getItem('sostantivi-stats-v1') === 'new' && w.localStorage.getItem('aggettivi-stats-v1') === 'a' && events.reloads === 1,
      'an emptied web view gets the newer copy back, then reloads');
  }
  {
    const good = JSON.stringify({ v: 1, at: 100, data: { k: 'good' } });
    const { w, events } = boot({ files: { 'mazzo-progress-a.json': good, 'mazzo-progress-b.json': '{"v":1,"at":300,"data":{"k":"cu' } });
    await tick(5);
    ok(w.localStorage.getItem('k') === 'good' && events.reloads === 1, 'a copy cut short is passed over for the whole one');
  }
  {
    const copy = JSON.stringify({ v: 1, at: 100, data: { k: 'kept' } });
    const { w, calls, disk, events } = boot({ files: { 'mazzo-progress-a.json': copy }, readDelay: 20 });
    w.localStorage.setItem('k', 'fresh-start default');   // the app booting on an empty store, before the check is back
    hide(w); await w.__mazzoNative.save();
    ok(calls.filter(c => c[0] === 'write').length === 0 && copyOf(disk, 'a').data.k === 'kept', 'while the check runs, the empty app never overwrites the copy');
    await tick(40);
    ok(w.localStorage.getItem('k') === 'kept' && events.reloads === 1, '…and then the copy is put back');
  }
  {
    const { w, disk, events } = boot();
    await tick(5);
    w.localStorage.setItem('k', 'first');
    await w.__mazzoNative.save();
    ok(events.reloads === 0 && copyOf(disk, 'a').data.k === 'first', 'a first install has nothing to put back, and starts copying');
  }
  {
    const { w } = boot({ stored: { x: '1' } });
    await w.__mazzoNative.save();   // the first copy, taken at start-up
    const setTimeoutReal = w.setTimeout; let delay = 0;
    w.setTimeout = (fn, ms) => { delay = ms; return setTimeoutReal(fn, 0); };
    w.localStorage.setItem('y', '2');
    ok(delay === 10000, 'changes are copied within ten seconds');
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
