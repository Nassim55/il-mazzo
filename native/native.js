// Memento Vocabula in the iPhone app (trial, Dec 2026). Loaded before data.js, in the app only (build-www.js adds it):
// the website never sees this file. On the web it does nothing.
//  - Haptics: the app already asks for a buzz through navigator.vibrate (8 ms a key, 35 ms a miss), which an
//    iPhone's browser lacks. Here it becomes the Taptic Engine: a light tap per key, the error pattern for a
//    miss; a right answer gets the success pattern.
//  - No sign-in or sync yet (Google refuses sign-in inside an app's web view; that needs its native SDK):
//    the sync server's calls fail as if offline, so the app works from this phone's own copy.
//  - Progress is also copied into a file of the app's own, and put back if iOS ever empties the web view's storage.
(() => {
  const C = window.Capacitor;
  if (!C || typeof C.isNativePlatform !== 'function' || !C.isNativePlatform()) return;
  document.documentElement.classList.add('native-app');
  const plugin = name => (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null);
  const haptics = plugin('Haptics'), statusBar = plugin('StatusBar');
  const quiet = p => { if (p && p.catch) p.catch(() => {}); };

  try { quiet(statusBar && statusBar.setStyle({ style: 'LIGHT' })); } catch (e) { /* the default */ }   // dark text: the page is paper

  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value(ms) {
      if (!haptics) return false;
      const n = Array.isArray(ms) ? ms[0] : Number(ms);
      try { quiet(n > 15 ? haptics.notification({ type: 'ERROR' }) : haptics.impact({ style: 'LIGHT' })); } catch (e) { return false; }
      return true;
    },
  });

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = String((input && input.url) || input);
    if (url.startsWith('https://il-mazzo-sync.')) return Promise.reject(new TypeError('offline: no sync in the trial app'));
    return realFetch(input, init);
  };

  // A right answer: the success pattern (the card's back says so with .feedback.correct)
  new MutationObserver(list => {
    for (const m of list) {
      const el = m.target;
      if (el.id === 'feedback' && el.classList.contains('correct') && !(m.oldValue || '').includes('correct')) {
        try { quiet(haptics && haptics.notification({ type: 'SUCCESS' })); } catch (e) { /* none */ }
      }
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  // Progress kept twice. The app saves into the web view's localStorage, which iOS may clear (low storage, a web
  // view reset). So every change is copied, within ten seconds and whenever the app is put away, into a file in
  // the app's own Library (kept with the phone's backups); if the app opens to an empty localStorage and a copy
  // exists, the copy is put back and the page reloads. Two files taken in turn, so a write cut short (the app
  // killed mid-write) always leaves the other whole; the newer good one wins. Nothing is copied until that first
  // check is done, so the empty first moments of a wiped app can never overwrite a good copy.
  const files = plugin('Filesystem');
  if (!files) return;
  const SLOTS = ['mazzo-progress-a.json', 'mazzo-progress-b.json'], DIR = 'LIBRARY';
  const proto = Storage.prototype, realSet = proto.setItem, realClear = proto.clear;
  let ready = false, dirty = false, timer = 0, slot = 0, writing = Promise.resolve();
  const save = () => {
    clearTimeout(timer); timer = 0;
    if (!ready || !dirty) return writing;
    dirty = false;
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); data[k] = localStorage.getItem(k); }
    const text = JSON.stringify({ v: 1, at: Date.now(), data }), path = SLOTS[slot];
    slot = 1 - slot;
    writing = writing.then(() => files.writeFile({ path, data: text, directory: DIR, encoding: 'utf8', recursive: true }))
      .catch(() => { dirty = true; });   // tried again with the next change, or when the app is put away
    return writing;
  };
  const touched = () => { dirty = true; if (ready && !timer) timer = setTimeout(save, 10000); };
  for (const name of ['setItem', 'removeItem', 'clear']) {
    const real = proto[name];
    proto[name] = function (...args) { const r = real.apply(this, args); if (this === window.localStorage) touched(); return r; };
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  window.addEventListener('pagehide', save);

  const readSlot = async path => {
    try {
      const s = JSON.parse((await files.readFile({ path, directory: DIR, encoding: 'utf8' })).data);
      return s && s.v === 1 && s.data && typeof s.data === 'object' ? s : null;
    } catch (e) { return null; }   // none yet, or cut short
  };
  window.__mazzoNative = { save, readSlot, SLOTS };   // for checking it by hand in the Simulator
  const start = () => { ready = true; if (dirty) touched(); };
  if (localStorage.length) { dirty = true; start(); return; }   // the usual case: progress is where it should be
  Promise.all(SLOTS.map(readSlot)).then(([a, b]) => {
    const best = [a, b].filter(Boolean).sort((x, y) => y.at - x.at)[0];
    if (best) slot = best === a ? 1 : 0;   // the next write spares the copy just found
    if (best && Object.keys(best.data).length) {
      realClear.call(localStorage);
      for (const [k, v] of Object.entries(best.data)) { try { realSet.call(localStorage, k, v); } catch (e) { /* full: keep what fits */ } }
      location.reload();
      return;
    }
    start();
  });
})();
