// The installable app (Nov 2026): a manifest, home-screen icons, and a service worker that keeps
// Il Mazzo working offline — never caching the sync server or Google sign-in.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, ok, done } = require('./harness');
const root = path.join(__dirname, '..');
const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
ok(man.name === 'Memento Vocabula' && man.short_name === 'Memento' && man.display === 'standalone' && man.start_url === './' && man.scope === './' && man.background_color === '#f3ead8', 'the manifest: Memento Vocabula (Memento under its icon), full-screen, at its own address, in its cream');
const png = f => { const b = fs.readFileSync(path.join(root, f)); return b.slice(1, 4).toString() === 'PNG' ? `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` : null; };
ok(man.icons.every(i => png(i.src) === i.sizes) && man.icons.some(i => i.purpose === 'maskable'), `its icons are there, the sizes it says (${man.icons.map(i => i.sizes).join(', ')}), one maskable for Android`);
ok(png('icons/apple-touch-icon.png') === '180x180', 'and the iPhone’s home-screen icon');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
new vm.Script(sw);   // throws on a syntax error
const shell = JSON.parse(sw.match(/const SHELL = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
ok(shell.every(f => f === './' || fs.existsSync(path.join(root, f))) && /workers\.dev/.test(sw) && /accounts\.google\.com/.test(sw),
   'the service worker parses; everything it caches exists; syncing and sign-in always go to the network');
// The worker run for real, its caches shared with the other sites on nassim55.github.io (Dec 2026, the security review)
const offline = (async () => {
  const stores = new Map(), on = {}, net = { up: true };
  const fakeRes = (body, status = 200) => ({ body, status, ok: status < 300, type: 'basic', clone() { return this; } });
  const keyOf = k => new URL(typeof k === 'string' ? k : k.url, 'https://nassim55.github.io/il-mazzo/').href;
  const open = n => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n); return { addAll: async l => l.forEach(f => m.set(keyOf(f), fakeRes(`shell ${f}`))), put: async (k, r) => { m.set(keyOf(k), r); }, match: async k => m.get(keyOf(k)) }; };
  const caches = { open: async n => open(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n), match: async k => { for (const m of stores.values()) if (m.has(keyOf(k))) return m.get(keyOf(k)); } };
  const self = { location: new URL('https://nassim55.github.io/il-mazzo/sw.js'), addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(sw, { self, caches, URL, Promise, Response: { error: () => fakeRes('error', 0) }, fetch: async r => { if (!net.up) throw new Error('offline'); return fakeRes(`net ${new URL(typeof r === 'string' ? r : r.url).pathname}`); } });
  const life = async t => { let p; on[t]({ waitUntil: x => { p = x; } }); await p; };
  const get = async (p, mode = 'no-cors') => { let out; on.fetch({ request: { url: `https://nassim55.github.io${p}`, method: 'GET', mode }, respondWith: x => { out = x; } }); const r = await out; await new Promise(z => setTimeout(z, 0)); return r && r.body; };
  for (const n of ['strasbourg-v3', 'bo-bai-v1', 'mazzo-speech-v1', 'il-mazzo-v5']) await open(n).put('/il-mazzo/planted.js', fakeRes(`from ${n}`));
  await life('install'); await life('activate');
  const mine = [...stores.keys()].filter(k => k.startsWith('il-mazzo-'));
  ok(mine.length === 1 && mine[0] !== 'il-mazzo-v5' && ['strasbourg-v3', 'bo-bai-v1', 'mazzo-speech-v1'].every(k => stores.has(k)), 'a new version deletes its own old cache, never another site’s, nor the recordings');
  ok(await get('/il-mazzo/planted.js') === 'net /il-mazzo/planted.js', 'a file another site cached under this address is never served');
  await get('/il-mazzo/', 'navigate'); await get('/il-mazzo/app.css', 'navigate'); await get('/il-mazzo/nowhere', 'navigate');
  net.up = false;
  ok(await get('/il-mazzo/', 'navigate') === 'net /il-mazzo/' && await get('/il-mazzo/index.html', 'navigate') === 'net /il-mazzo/', 'offline the page opens — still the page, after a link has opened app.css as one');
  ok(await get('/il-mazzo/nowhere', 'navigate') === 'net /il-mazzo/' && await get('/il-mazzo/app.js?v=1') === 'shell ./app.js', '…at any address under it, with its files');
})();
const B = boot({ 'flipcards-subject': 'nouns' });
ok(B.d.querySelector('link[rel="manifest"]').getAttribute('href') === 'manifest.webmanifest' && B.d.querySelector('meta[name="theme-color"]').content === '#f3ead8'
   && B.d.querySelector('link[rel="apple-touch-icon"]').getAttribute('href') === 'icons/apple-touch-icon.png', 'the page links its manifest, colour and icon');
ok(B.errors.length === 0, 'opened from a file: no service worker, and no errors');
offline.then(done, e => { console.error(e); process.exit(1); });
