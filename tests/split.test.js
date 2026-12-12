// The page in four files (Dec 2026): index.html (the markup), app.css, data.js (the word data, notes,
// origins and stories) and app.js (the code). data.js runs first, so it must stand alone: plain data,
// no functions, no name from app.js. The service worker treats the three like the page: the network
// first, so a release arrives at once, and the last copy when offline. Since Dec 12 2026 a fifth, scenes.js:
// Le scene's pictures, built by tools/scenes/build.js — plain data too, after data.js and before app.js.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, ok, done } = require('./harness');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), data = read('data.js'), app = read('app.js'), scenes = read('scenes.js');

// ---- index.html is the markup ----
ok(!/<style[\s>]/.test(html) && !/<script>/.test(html) && html.length < 20000, `index.html is the markup only (${html.length >> 10} KB): no <style>, no inline <script>`);
const order = [...html.matchAll(/(?:href|src)="(app\.css|data\.js|scenes\.js|app\.js)\?v=/g)].map(m => m[1]).join(' → ');
ok(order === 'app.css → data.js → scenes.js → app.js', `it loads the stylesheet, then data.js, scenes.js, then app.js (${order})`);

// ---- data.js: data only ----
const names = [...data.matchAll(/^  const ([A-Za-z_$][\w$]*) = /gm)].map(m => m[1]);
const stray = data.split('\n').filter(l => /^  [^\s}\])\/]/.test(l) && !/^  const [A-Za-z_$][\w$]* = /.test(l));
ok(names.length > 30 && stray.length === 0, `data.js is ${names.length} declarations and nothing else${stray.length ? ` — not: ${stray[0].slice(0, 60)}` : ''}`);
const ctx = {};
let values = null;
try { values = vm.runInNewContext(`${data}\n;({ ${names.join(', ')} })`, ctx); } catch (e) { ok(false, `data.js runs on its own: ${e.message}`); }
ok(values && Object.keys(ctx).length === 0, 'data.js runs on its own, before any of app.js (no name from it), and leaves no var or function behind');
const hasFn = (v, seen = new Set()) => typeof v === 'function' || (!!v && typeof v === 'object' && !seen.has(v) && (seen.add(v), Object.values(v).some(x => hasFn(x, seen))));
const fns = values ? names.filter(n => hasFn(values[n])) : names;
ok(fns.length === 0, `nothing in data.js is code${fns.length ? ` — functions in ${fns.join(', ')}` : ''}`);
const unused = names.filter(n => !new RegExp(`\\b${n.replace(/\$/g, '\\$')}\\b`).test(app));
ok(unused.length === 0, `app.js uses every block of data${unused.length ? ` — not: ${unused.join(', ')}` : ''}`);
const redeclared = names.filter(n => new RegExp(`^  (?:const|let|var|function) ${n.replace(/\$/g, '\\$')}\\b`, 'm').test(app));
ok(redeclared.length === 0, 'and declares none of them again');
// ---- scenes.js: data only, and only Le scene's ----
const sNames = [...scenes.matchAll(/^  const ([A-Za-z_$][\w$]*) = /gm)].map(m => m[1]);
const sCtx = {};
let sValues = null;
try { sValues = vm.runInNewContext(`${scenes}\n;({ ${sNames.join(', ')} })`, sCtx); } catch (e) { ok(false, `scenes.js runs on its own: ${e.message}`); }
ok(sNames.join() === 'SCENES' && sValues && Object.keys(sCtx).length === 0 && !hasFn(sValues.SCENES) && !names.includes('SCENES') && !new RegExp('^  (?:const|let|var|function) SCENES\\b', 'm').test(app),
   'scenes.js is one block of plain data, SCENES, that runs on its own and is declared nowhere else');
const B = boot({ 'flipcards-subject': 'nouns' });
ok(B.errors.length === 0 && B.warns.length === 0 && B.ev('NOUN_ITEMS.length') > 1000 && B.ev('typeof showSetup') === 'function', 'the page runs with both: the data and the code share one scope');

// ---- the service worker ----
const sw = read('sw.js');
const BASE = 'https://example.github.io/il-mazzo/';
const run = () => {
  const store = new Map(), on = {}, net = { online: true, asked: [] };
  const key = k => new URL(typeof k === 'string' ? k : k.url, BASE).href;
  const cache = { addAll: async list => { for (const f of list) store.set(key(f), { body: `shell ${f}` }); }, put: async (k, res) => store.set(key(k), res), match: async k => store.get(key(k)) };
  const env = {
    URL, Promise, console,
    self: { location: new URL('sw.js', BASE), addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true, match: async k => store.get(key(k)) },
    fetch: async req => { net.asked.push(req.url); if (!net.online) throw new TypeError('offline'); const body = `net ${req.url}`; return { ok: true, body, clone() { return { body }; } }; }
  };
  vm.runInNewContext(sw, env);
  const get = async (url, mode = 'no-cors') => {
    let answered = null;
    on.fetch({ request: { url: new URL(url, BASE).href, method: 'GET', mode }, respondWith(p) { answered = p; } });
    const res = answered ? await answered : null;
    await new Promise(r => setTimeout(r, 0));   // the copy is cached after the answer
    return res;
  };
  return { store, on, net, get, key };
};
(async () => {
  const S = run();
  await new Promise(r => S.on.install({ waitUntil: p => p.then(r) }));
  ok(['app.css', 'data.js', 'scenes.js', 'app.js', 'index.html'].every(f => S.store.has(S.key(f))), 'installing caches the page with its stylesheet and its scripts');
  const res = await S.get('app.js?v=2026-12-08T10:00Z');
  ok(res && res.body === `net ${BASE}app.js?v=2026-12-08T10:00Z` && S.store.get(S.key('app.js')).body === res.body,
     'online, a script comes from the network and replaces the cached copy, kept once under its own name (not one per release)');
  S.net.online = false;
  const off = await S.get('app.js?v=2026-12-08T11:00Z');
  const page = await S.get('./', 'navigate');
  ok(off && off.body === res.body && page && page.body === 'shell ./index.html', 'offline, the last copies serve: the page and its scripts');
  ok(await S.get('version.json') === null && await S.get('https://il-mazzo-sync.il-mazzo.workers.dev/v1/sync') === null, 'version.json and the sync server are left to the network');
  done();
})();
